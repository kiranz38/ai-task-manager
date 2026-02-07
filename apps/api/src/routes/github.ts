import { Router } from 'express';
import { GitHubTestRequestSchema } from '@forge/shared';

export const githubRouter = Router();

// POST /api/github/test
githubRouter.post('/test', async (req, res) => {
  const parsed = GitHubTestRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.issues },
    });
    return;
  }

  const token = req._keys?.githubToken || '';
  if (!token) {
    res.status(401).json({ error: { code: 'MISSING_TOKEN', message: 'GitHub token is required.' } });
    return;
  }

  try {
    const response = await fetch(
      `https://api.github.com/repos/${parsed.data.repoOwner}/${parsed.data.repoName}`,
      {
        headers: {
          'Authorization': `token ${token}`,
          'Accept': 'application/vnd.github.v3+json',
          'User-Agent': 'Forge-MVP',
        },
      }
    );

    if (response.ok) {
      const repo = await response.json() as { full_name: string; permissions: Record<string, boolean> };
      res.json({
        ok: true,
        repoFullName: repo.full_name,
        permissions: repo.permissions,
      });
    } else {
      const err = await response.text();
      res.json({ ok: false, error: `GitHub API ${response.status}: ${err}` });
    }
  } catch (e: unknown) {
    res.json({ ok: false, error: e instanceof Error ? e.message : 'Request failed' });
  }
});
