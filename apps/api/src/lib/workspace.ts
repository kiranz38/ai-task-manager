import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import type { ExecuteResult } from '@forge/shared';

const FORGE_DIR = path.join(process.cwd(), '.forge', 'workspaces');
const MAX_FILE_SIZE = 200 * 1024; // 200KB
const MAX_FILES = 30;

export function getWorkspacePath(jobId: string): string {
  return path.join(FORGE_DIR, jobId);
}

export function ensureWorkspace(jobId: string): string {
  const wsPath = getWorkspacePath(jobId);
  fs.mkdirSync(wsPath, { recursive: true });
  return wsPath;
}

export function cloneRepo(
  repoOwner: string,
  repoName: string,
  githubToken: string,
  jobId: string,
  baseBranch: string
): string {
  const wsPath = ensureWorkspace(jobId);
  const repoUrl = `https://x-access-token:${githubToken}@github.com/${repoOwner}/${repoName}.git`;
  execSync(`git clone --depth 1 --branch ${baseBranch} ${repoUrl} .`, {
    cwd: wsPath,
    stdio: 'pipe',
    timeout: 60000,
  });
  return wsPath;
}

export function getFileTree(wsPath: string, maxLines = 2000): string {
  const lines: string[] = [];
  const ignored = new Set(['node_modules', '.git', 'dist', 'build', '.next', 'coverage', '__pycache__', '.forge']);

  function walk(dir: string, prefix: string) {
    if (lines.length >= maxLines) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (lines.length >= maxLines) return;
      if (ignored.has(entry.name)) continue;
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        lines.push(`${rel}/`);
        walk(path.join(dir, entry.name), rel);
      } else {
        lines.push(rel);
      }
    }
  }

  walk(wsPath, '');
  return lines.join('\n');
}

export function applyChanges(wsPath: string, result: ExecuteResult): { applied: number; errors: string[] } {
  const errors: string[] = [];
  let applied = 0;

  if (result.files.length > MAX_FILES) {
    errors.push(`Too many files (${result.files.length}). Max is ${MAX_FILES}.`);
    return { applied, errors };
  }

  for (const file of result.files) {
    // Path traversal protection
    const resolved = path.resolve(wsPath, file.path);
    if (!resolved.startsWith(path.resolve(wsPath))) {
      errors.push(`Path traversal rejected: ${file.path}`);
      continue;
    }

    try {
      if (file.action === 'delete') {
        if (fs.existsSync(resolved)) {
          fs.unlinkSync(resolved);
          applied++;
        }
      } else {
        // create or modify
        if (file.content.length > MAX_FILE_SIZE) {
          errors.push(`File too large (${file.path}): ${file.content.length} bytes. Max ${MAX_FILE_SIZE}.`);
          continue;
        }
        fs.mkdirSync(path.dirname(resolved), { recursive: true });
        fs.writeFileSync(resolved, file.content, 'utf-8');
        applied++;
      }
    } catch (e: unknown) {
      errors.push(`Failed to ${file.action} ${file.path}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return { applied, errors };
}

export function createBranchAndPR(
  wsPath: string,
  branchName: string,
  commitMessage: string,
  repoOwner: string,
  repoName: string,
  baseBranch: string,
  githubToken: string,
  prBody: string
): string {
  const opts = { cwd: wsPath, stdio: 'pipe' as const, timeout: 30000 };

  execSync(`git checkout -b ${branchName}`, opts);
  execSync('git add -A', opts);
  execSync(`git commit -m "${commitMessage}"`, opts);
  execSync(`git push origin ${branchName}`, opts);

  // Create PR via GitHub API
  const res = execSync(
    `curl -s -X POST -H "Authorization: token ${githubToken}" -H "Content-Type: application/json" ` +
    `-d "{\\"title\\":\\"${commitMessage}\\",\\"head\\":\\"${branchName}\\",\\"base\\":\\"${baseBranch}\\",\\"body\\":${JSON.stringify(JSON.stringify(prBody))}}" ` +
    `https://api.github.com/repos/${repoOwner}/${repoName}/pulls`,
    { ...opts, timeout: 15000 }
  ).toString();

  try {
    const pr = JSON.parse(res);
    return pr.html_url || '';
  } catch {
    return '';
  }
}

export function generateDiff(result: ExecuteResult): string {
  const lines: string[] = [];
  for (const file of result.files) {
    if (file.action === 'delete') {
      lines.push(`--- a/${file.path}`);
      lines.push('+++ /dev/null');
      lines.push('@@ -1 +0,0 @@');
      lines.push('-[file deleted]');
    } else if (file.action === 'create') {
      lines.push(`--- /dev/null`);
      lines.push(`+++ b/${file.path}`);
      lines.push(`@@ -0,0 +1,${file.content.split('\n').length} @@`);
      for (const l of file.content.split('\n')) {
        lines.push(`+${l}`);
      }
    } else {
      lines.push(`--- a/${file.path}`);
      lines.push(`+++ b/${file.path}`);
      lines.push(`@@ modified @@`);
      for (const l of file.content.split('\n')) {
        lines.push(`+${l}`);
      }
    }
    lines.push('');
  }
  return lines.join('\n');
}

export function cleanupWorkspace(jobId: string) {
  const wsPath = getWorkspacePath(jobId);
  try {
    fs.rmSync(wsPath, { recursive: true, force: true });
  } catch {
    // ignore
  }
}
