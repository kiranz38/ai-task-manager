import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { AgentRunRequestSchema } from '@forge/shared';
import type { ExecuteResult } from '@forge/shared';
import { getDb } from '../lib/db';
import { createAdapter } from '../lib/llm-adapter';
import { incrementAgent } from '../lib/quota';
import {
  ensureWorkspace,
  cloneRepo,
  getFileTree,
  applyChanges,
  createBranchAndPR,
  generateDiff,
  cleanupWorkspace,
} from '../lib/workspace';

export const agentRouter = Router();

function extractJson(raw: string): ExecuteResult {
  // Try direct parse first
  try {
    return JSON.parse(raw);
  } catch { /* continue */ }

  // Strip markdown code fences
  const fenced = raw.replace(/```(?:json)?\s*/g, '').replace(/```/g, '').trim();
  try {
    return JSON.parse(fenced);
  } catch { /* continue */ }

  // Find the first { ... } block that looks like our JSON
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try {
      return JSON.parse(raw.slice(start, end + 1));
    } catch { /* continue */ }
  }

  throw new Error('No valid JSON object found in LLM response');
}

function extractKey(req: Express.Request & { headers: Record<string, string | string[] | undefined> }, provider: string): string {
  if (provider === 'anthropic') {
    return (req.headers['x-api-key'] as string) || '';
  }
  const auth = (req.headers['authorization'] as string) || '';
  return auth.replace('Bearer ', '');
}

// POST /api/jobs/:id/run
agentRouter.post('/jobs/:id/run', async (req, res) => {
  const parsed = AgentRunRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.issues },
    });
    return;
  }

  const apiKey = extractKey(req as any, parsed.data.provider);
  if (!apiKey) {
    res.status(401).json({ error: { code: 'MISSING_KEY', message: 'API key is required.' } });
    return;
  }

  // Check quota
  if (!incrementAgent()) {
    res.status(429).json({ error: { code: 'QUOTA_EXCEEDED', message: 'Daily agent quota exceeded.' } });
    return;
  }

  const db = getDb();
  const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id) as {
    id: string; title: string; description: string; planJson: string | null;
  } | undefined;

  if (!job) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Job not found.' } });
    return;
  }

  // Create agent run record
  const runId = uuid();
  const startedAt = new Date().toISOString();
  db.prepare(
    'INSERT INTO agent_runs (id, jobId, startedAt, status, logs) VALUES (?, ?, ?, ?, ?)'
  ).run(runId, job.id, startedAt, 'running', '');

  const logs: string[] = [];
  const githubToken = req._keys?.githubToken || '';
  const hasGitHub = !!(githubToken && parsed.data.repoOwner && parsed.data.repoName);
  const isDryRun = !hasGitHub;

  try {
    logs.push(`[${new Date().toISOString()}] Agent run started (${isDryRun ? 'dry-run' : 'live'} mode)`);

    // Step 1: Setup workspace
    let repoContext = '';
    if (hasGitHub) {
      logs.push('Cloning repository...');
      try {
        const wsPath = cloneRepo(
          parsed.data.repoOwner!,
          parsed.data.repoName!,
          githubToken,
          job.id,
          parsed.data.baseBranch
        );
        repoContext = getFileTree(wsPath);
        logs.push(`Repository cloned. File tree: ${repoContext.split('\n').length} entries.`);
      } catch (e: unknown) {
        logs.push(`Clone failed: ${e instanceof Error ? e.message : 'unknown error'}. Falling back to dry-run.`);
      }
    } else {
      logs.push('No GitHub token. Running in dry-run mode.');
      ensureWorkspace(job.id);
    }

    // Step 2: Execute LLM
    const mode = parsed.data.mode || 'scaffold';
    logs.push(`Calling LLM for code generation (${mode} mode)...`);

    const planContext = job.planJson ? `\nExisting Plan:\n${job.planJson}\n` : '';

    const scaffoldInstructions = `You are a senior software engineer creating a MINIMAL scaffold/POC.

IMPORTANT: Generate the smallest possible working scaffold. This is a starting point for developers, NOT a complete implementation.
- Create skeleton files with TODO comments for complex logic
- Define key interfaces, types, and function signatures with stub implementations
- Include brief inline comments explaining what needs to be fleshed out
- Use placeholder/mock data instead of full implementations
- Keep each file under 50 lines where possible
- Maximum 5-8 files total
- Focus on project structure, entry points, and key abstractions
- Do NOT write full CSS files, complete HTML pages, or detailed implementations

Job Title: ${job.title}
Job Description: ${job.description}
${planContext}
${repoContext ? `Repository file tree:\n${repoContext.slice(0, 40000)}\n` : ''}

Return ONLY a JSON object with this exact structure (no markdown, no code fences):
{
  "summary": "Brief summary of scaffold created",
  "files": [
    {
      "path": "path/to/file",
      "action": "create",
      "content": "file content here"
    }
  ]
}

action must be one of: "create", "modify", "delete".
Keep it concise. This scaffold will be extended by developers using their own AI tools.`;

    const fullInstructions = `You are a senior software engineer implementing changes.

Job Title: ${job.title}
Job Description: ${job.description}
${planContext}
${repoContext ? `Repository file tree:\n${repoContext.slice(0, 40000)}\n` : ''}

Return ONLY a JSON object with this exact structure (no markdown, no code fences):
{
  "summary": "Brief summary of changes made",
  "files": [
    {
      "path": "path/to/file",
      "action": "create",
      "content": "full file content here"
    }
  ]
}

action must be one of: "create", "modify", "delete".
Maximum 30 files.`;

    const prompt = mode === 'scaffold' ? scaffoldInstructions : fullInstructions;

    const adapter = createAdapter({
      provider: parsed.data.provider,
      apiKey,
      azureEndpoint: parsed.data.azureEndpoint,
      azureDeployment: parsed.data.azureDeployment,
      azureApiVersion: parsed.data.azureApiVersion,
      executeModel: parsed.data.executeModel,
    });

    const raw = await adapter.execute(prompt, mode);
    const tokensEstimate = Math.ceil(prompt.length / 4) + Math.ceil(raw.length / 4);
    logs.push(`LLM response received. Estimated tokens: ${tokensEstimate}`);

    // Step 3: Parse result
    let result: ExecuteResult;
    try {
      result = extractJson(raw);
    } catch (parseErr: unknown) {
      logs.push(`Failed to parse LLM output as JSON: ${parseErr instanceof Error ? parseErr.message : 'unknown'}`);
      logs.push(`Raw output (first 1000 chars): ${raw.slice(0, 1000)}`);
      db.prepare(
        'UPDATE agent_runs SET status = ?, endedAt = ?, logs = ?, tokensEstimate = ? WHERE id = ?'
      ).run('failed', new Date().toISOString(), logs.join('\n'), tokensEstimate, runId);
      res.status(200).json({
        run: db.prepare('SELECT * FROM agent_runs WHERE id = ?').get(runId),
      });
      return;
    }

    logs.push(`Parsed: ${result.files.length} file(s) to change. Summary: ${result.summary}`);

    // Step 4: Apply changes and create PR (or generate diff)
    let prUrl: string | null = null;
    let diff: string | null = null;

    if (hasGitHub) {
      const { ensureWorkspace: _, ...ws } = await import('../lib/workspace');
      const wsPath = `${process.cwd()}/.forge/workspaces/${job.id}`;
      const { applied, errors } = applyChanges(wsPath, result);
      logs.push(`Applied ${applied} file(s). Errors: ${errors.length > 0 ? errors.join('; ') : 'none'}`);

      if (applied > 0) {
        const branchName = `forge/job-${job.id.slice(0, 8)}-${Date.now()}`;
        const commitMsg = `Forge: ${job.title}`;
        try {
          prUrl = createBranchAndPR(
            wsPath,
            branchName,
            commitMsg,
            parsed.data.repoOwner!,
            parsed.data.repoName!,
            parsed.data.baseBranch,
            githubToken,
            `## Forge Agent Run\n\n**Job:** ${job.title}\n**Summary:** ${result.summary}\n\n**Files changed:** ${result.files.length}\n\n### Plan\n${job.planJson || 'No plan generated.'}`
          );
          logs.push(`PR created: ${prUrl}`);
        } catch (e: unknown) {
          logs.push(`PR creation failed: ${e instanceof Error ? e.message : 'unknown'}`);
        }
      }
    } else {
      diff = generateDiff(result);
      logs.push(`Dry-run diff generated (${diff.split('\n').length} lines).`);
    }

    // Step 5: Update run record
    db.prepare(
      'UPDATE agent_runs SET status = ?, endedAt = ?, logs = ?, tokensEstimate = ?, prUrl = ?, diff = ? WHERE id = ?'
    ).run('success', new Date().toISOString(), logs.join('\n'), tokensEstimate, prUrl, diff, runId);

    // Update job status
    db.prepare('UPDATE jobs SET status = ? WHERE id = ?').run('needs_review', job.id);

    const run = db.prepare('SELECT * FROM agent_runs WHERE id = ?').get(runId);
    res.json({ run });

  } catch (e: unknown) {
    logs.push(`Fatal error: ${e instanceof Error ? e.message : 'unknown'}`);
    db.prepare(
      'UPDATE agent_runs SET status = ?, endedAt = ?, logs = ? WHERE id = ?'
    ).run('failed', new Date().toISOString(), logs.join('\n'), runId);

    const run = db.prepare('SELECT * FROM agent_runs WHERE id = ?').get(runId);
    res.status(200).json({ run });
  } finally {
    cleanupWorkspace(job!.id);
  }
});

// GET /api/jobs/:id/runs
agentRouter.get('/jobs/:id/runs', (req, res) => {
  const db = getDb();
  const runs = db.prepare(
    'SELECT * FROM agent_runs WHERE jobId = ? ORDER BY startedAt DESC'
  ).all(req.params.id);
  res.json(runs);
});
