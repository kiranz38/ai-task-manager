'use client';

import { useState, useEffect } from 'react';
import { useForgeStore } from '@/store';

interface GitHubSettings {
  repoOwner: string;
  repoName: string;
  baseBranch: string;
  token: string;
}

export function GitHubModal() {
  const { githubModalOpen, setGithubModalOpen, addToast } = useForgeStore();
  const [repoOwner, setRepoOwner] = useState('');
  const [repoName, setRepoName] = useState('');
  const [baseBranch, setBaseBranch] = useState('main');
  const [token, setToken] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; error?: string } | null>(null);

  useEffect(() => {
    if (githubModalOpen) {
      const stored = localStorage.getItem('forge_github');
      if (stored) {
        try {
          const s: GitHubSettings = JSON.parse(stored);
          setRepoOwner(s.repoOwner || '');
          setRepoName(s.repoName || '');
          setBaseBranch(s.baseBranch || 'main');
          setToken(s.token || '');
        } catch { /* ignore */ }
      }
      setTestResult(null);
    }
  }, [githubModalOpen]);

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'}/github/test`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-github-token': token,
        },
        body: JSON.stringify({ repoOwner, repoName }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setTestResult({ ok: true });
      } else {
        setTestResult({ ok: false, error: data.error?.message || data.error || 'Connection failed' });
      }
    } catch (e) {
      setTestResult({ ok: false, error: 'Request failed' });
    }
    setTesting(false);
  };

  const handleSave = () => {
    const settings: GitHubSettings = { repoOwner, repoName, baseBranch, token };
    localStorage.setItem('forge_github', JSON.stringify(settings));
    window.dispatchEvent(new Event('forge-settings-changed'));
    setGithubModalOpen(false);
    addToast('GitHub settings saved.', 'success');
  };

  if (!githubModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-forge-panel border border-forge-border rounded-lg w-full max-w-md mx-4 shadow-2xl">
        <div className="p-4 border-b border-forge-border">
          <h2 className="text-base font-semibold text-forge-text">GitHub Settings</h2>
        </div>

        <div className="p-4 space-y-3">
          <div className="bg-forge-warning/10 border border-forge-warning/20 rounded-md p-3 text-xs text-forge-warning">
            Your GitHub token is stored only in your browser. Forge never persists it on the server.
          </div>

          <div>
            <label className="text-xs font-medium text-forge-text-muted block mb-1">Repository Owner</label>
            <input
              type="text"
              value={repoOwner}
              onChange={(e) => setRepoOwner(e.target.value)}
              className="input-field text-sm"
              placeholder="octocat"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-forge-text-muted block mb-1">Repository Name</label>
            <input
              type="text"
              value={repoName}
              onChange={(e) => setRepoName(e.target.value)}
              className="input-field text-sm"
              placeholder="my-project"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-forge-text-muted block mb-1">Base Branch</label>
            <input
              type="text"
              value={baseBranch}
              onChange={(e) => setBaseBranch(e.target.value)}
              className="input-field text-sm"
              placeholder="main"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-forge-text-muted block mb-1">GitHub Personal Access Token</label>
            <input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="input-field text-sm"
              placeholder="ghp_..."
            />
          </div>

          {testResult && (
            <div className={`text-xs p-2 rounded ${testResult.ok ? 'bg-forge-success/10 text-forge-success' : 'bg-forge-error/10 text-forge-error'}`}>
              {testResult.ok ? 'Connection successful.' : `Connection failed: ${testResult.error}`}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-forge-border flex justify-between">
          <button
            onClick={handleTest}
            disabled={!token || !repoOwner || !repoName || testing}
            className="btn-secondary text-xs"
          >
            {testing ? 'Testing...' : 'Test Connection'}
          </button>
          <div className="flex gap-2">
            <button onClick={() => setGithubModalOpen(false)} className="btn-secondary text-xs">
              Cancel
            </button>
            <button onClick={handleSave} className="btn-primary text-xs">
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
