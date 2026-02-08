import { Router } from 'express';
import { LLMTestRequestSchema, LLMPlanRequestSchema, LLMExecuteRequestSchema } from '@forge/shared';
import { createAdapter } from '../lib/llm-adapter';
import { getDb } from '../lib/db';
import { incrementPlan, incrementAgent } from '../lib/quota';

export const llmRouter = Router();

function extractJson(raw: string): Record<string, unknown> {
  try { return JSON.parse(raw); } catch { /* continue */ }

  const fenced = raw.replace(/```(?:json)?\s*/g, '').replace(/```/g, '').trim();
  try { return JSON.parse(fenced); } catch { /* continue */ }

  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try { return JSON.parse(raw.slice(start, end + 1)); } catch { /* continue */ }
  }

  throw new Error('No valid JSON found in LLM response');
}

function extractKey(req: Express.Request & { headers: Record<string, string | string[] | undefined> }, provider: string): string {
  if (provider === 'anthropic') {
    return (req.headers['x-api-key'] as string) || '';
  }
  const auth = (req.headers['authorization'] as string) || '';
  return auth.replace('Bearer ', '');
}

// POST /api/llm/test
llmRouter.post('/test', async (req, res) => {
  const parsed = LLMTestRequestSchema.safeParse(req.body);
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

  try {
    const adapter = createAdapter({
      provider: parsed.data.provider,
      apiKey,
      azureEndpoint: parsed.data.azureEndpoint,
      azureDeployment: parsed.data.azureDeployment,
      azureApiVersion: parsed.data.azureApiVersion,
    });
    const result = await adapter.test();
    res.json(result);
  } catch (e: unknown) {
    res.json({ ok: false, error: e instanceof Error ? e.message : 'Unknown error' });
  }
});

// POST /api/llm/plan
llmRouter.post('/plan', async (req, res) => {
  const parsed = LLMPlanRequestSchema.safeParse(req.body);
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
  if (!incrementPlan()) {
    res.status(429).json({ error: { code: 'QUOTA_EXCEEDED', message: 'Daily plan quota exceeded.' } });
    return;
  }

  // Get job details
  const db = getDb();
  const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(parsed.data.jobId) as {
    id: string; title: string; description: string;
  } | undefined;
  if (!job) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Job not found.' } });
    return;
  }

  const prompt = `You are a senior software engineer creating a development plan.

Job Title: ${job.title}
Job Description: ${job.description}

${parsed.data.repoContext ? `Repository file tree:\n${parsed.data.repoContext.slice(0, 40000)}\n` : ''}

Return ONLY a JSON object with this exact structure (no markdown, no code fences):
{
  "steps": ["step 1 description", "step 2 description", ...],
  "filesLikely": ["path/to/file1", "path/to/file2", ...],
  "acceptanceCriteria": ["criteria 1", "criteria 2", ...]
}`;

  try {
    const adapter = createAdapter({
      provider: parsed.data.provider,
      apiKey,
      azureEndpoint: parsed.data.azureEndpoint,
      azureDeployment: parsed.data.azureDeployment,
      azureApiVersion: parsed.data.azureApiVersion,
      planModel: parsed.data.planModel,
    });

    const raw = await adapter.plan(prompt);
    const tokensEstimate = Math.ceil(prompt.length / 4) + Math.ceil(raw.length / 4);

    let plan;
    try {
      plan = extractJson(raw);
    } catch {
      plan = { steps: [raw], filesLikely: [], acceptanceCriteria: [] };
    }

    // Store plan in job
    const planJson = JSON.stringify(plan);
    db.prepare('UPDATE jobs SET planJson = ? WHERE id = ?').run(planJson, job.id);

    res.json({ plan, tokensEstimate });
  } catch (e: unknown) {
    res.status(500).json({
      error: { code: 'LLM_ERROR', message: e instanceof Error ? e.message : 'LLM request failed.' },
    });
  }
});

// POST /api/llm/execute
llmRouter.post('/execute', async (req, res) => {
  const parsed = LLMExecuteRequestSchema.safeParse(req.body);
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

  if (!incrementAgent()) {
    res.status(429).json({ error: { code: 'QUOTA_EXCEEDED', message: 'Daily agent quota exceeded.' } });
    return;
  }

  const db = getDb();
  const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(parsed.data.jobId) as {
    id: string; title: string; description: string; planJson: string | null;
  } | undefined;
  if (!job) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Job not found.' } });
    return;
  }

  const planContext = job.planJson ? `\nExisting Plan:\n${job.planJson}\n` : '';

  const prompt = `You are a senior software engineer implementing changes.

Job Title: ${job.title}
Job Description: ${job.description}
${planContext}
${parsed.data.repoContext ? `Repository file tree:\n${parsed.data.repoContext.slice(0, 40000)}\n` : ''}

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

action must be one of: "create", "modify", "delete"
For "delete" action, content can be empty string.
Maximum 30 files. Each file max 200KB.`;

  try {
    const adapter = createAdapter({
      provider: parsed.data.provider,
      apiKey,
      azureEndpoint: parsed.data.azureEndpoint,
      azureDeployment: parsed.data.azureDeployment,
      azureApiVersion: parsed.data.azureApiVersion,
      executeModel: parsed.data.executeModel,
    });

    const raw = await adapter.execute(prompt);
    const tokensEstimate = Math.ceil(prompt.length / 4) + Math.ceil(raw.length / 4);

    let result;
    try {
      result = extractJson(raw);
    } catch {
      res.status(500).json({
        error: { code: 'PARSE_ERROR', message: 'Failed to parse LLM output as JSON.', details: raw.slice(0, 500) },
      });
      return;
    }

    res.json({ result, tokensEstimate });
  } catch (e: unknown) {
    res.status(500).json({
      error: { code: 'LLM_ERROR', message: e instanceof Error ? e.message : 'LLM request failed.' },
    });
  }
});
