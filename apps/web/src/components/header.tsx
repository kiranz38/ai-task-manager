'use client';

import { useQuery } from '@tanstack/react-query';
import { useForgeStore } from '@/store';
import { api } from '@/lib/api';
import { useEffect, useState } from 'react';
import type { Quota } from '@forge/shared';

export function Header() {
  const { setProviderModalOpen, setGithubModalOpen } = useForgeStore();
  const [providerConnected, setProviderConnected] = useState(false);
  const [repoName, setRepoName] = useState<string | null>(null);

  const { data: quota } = useQuery<Quota>({
    queryKey: ['quota'],
    queryFn: () => api('/quota'),
    refetchInterval: 30000,
  });

  useEffect(() => {
    const provider = localStorage.getItem('forge_provider');
    if (provider) {
      try {
        const p = JSON.parse(provider);
        setProviderConnected(!!p?.apiKey);
      } catch { /* ignore */ }
    }
    const github = localStorage.getItem('forge_github');
    if (github) {
      try {
        const g = JSON.parse(github);
        if (g?.repoOwner && g?.repoName) {
          setRepoName(`${g.repoOwner}/${g.repoName}`);
        }
      } catch { /* ignore */ }
    }
  }, []);

  // Listen for storage changes
  useEffect(() => {
    const handler = () => {
      const provider = localStorage.getItem('forge_provider');
      if (provider) {
        try {
          const p = JSON.parse(provider);
          setProviderConnected(!!p?.apiKey);
        } catch { /* ignore */ }
      } else {
        setProviderConnected(false);
      }
      const github = localStorage.getItem('forge_github');
      if (github) {
        try {
          const g = JSON.parse(github);
          setRepoName(g?.repoOwner && g?.repoName ? `${g.repoOwner}/${g.repoName}` : null);
        } catch { /* ignore */ }
      } else {
        setRepoName(null);
      }
    };
    window.addEventListener('forge-settings-changed', handler);
    return () => window.removeEventListener('forge-settings-changed', handler);
  }, []);

  return (
    <header className="h-14 flex items-center justify-between px-4 bg-forge-panel border-b border-forge-border shrink-0">
      {/* Left: Logo */}
      <div className="flex items-center gap-3">
        <div className="w-7 h-7 bg-forge-primary rounded flex items-center justify-center">
          <span className="text-white font-bold text-sm">F</span>
        </div>
        <span className="text-forge-text font-semibold text-lg tracking-tight">Forge</span>
      </div>

      {/* Center: Repo + Environment */}
      <div className="flex items-center gap-4">
        {repoName && (
          <span className="text-sm text-forge-text-muted font-mono">{repoName}</span>
        )}
        <span className="status-pill bg-forge-border text-forge-text-muted">Local</span>
      </div>

      {/* Right: Quota + Status + Buttons */}
      <div className="flex items-center gap-4">
        {/* Quota */}
        {quota && (
          <div className="flex items-center gap-3 text-xs text-forge-text-muted">
            <span>
              Plans: <span className="text-forge-text">{quota.planLimit - quota.planCount}</span>/{quota.planLimit}
            </span>
            <span>
              Runs: <span className="text-forge-text">{quota.agentLimit - quota.agentCount}</span>/{quota.agentLimit}
            </span>
          </div>
        )}

        {/* Provider status */}
        <div className="flex items-center gap-1.5">
          <div className={`w-2 h-2 rounded-full ${providerConnected ? 'bg-forge-success' : 'bg-forge-text-dim'}`} />
          <span className="text-xs text-forge-text-muted">
            {providerConnected ? 'Connected' : 'Not Connected'}
          </span>
        </div>

        {/* Buttons */}
        <button
          onClick={() => setProviderModalOpen(true)}
          className="btn-secondary text-xs py-1.5"
        >
          Provider Settings
        </button>
        <button
          onClick={() => setGithubModalOpen(true)}
          className="btn-secondary text-xs py-1.5"
        >
          GitHub Settings
        </button>
      </div>
    </header>
  );
}
