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
    <header className="h-14 flex items-center justify-between px-5 bg-forge-header border-b border-forge-header-border shrink-0">
      {/* Left: Logo */}
      <div className="flex items-center gap-3">
        <div className="w-7 h-7 bg-forge-primary rounded flex items-center justify-center">
          <span className="text-white font-bold text-sm">F</span>
        </div>
        <span className="text-forge-header-text font-semibold text-lg tracking-tight">Forge</span>
      </div>

      {/* Center: Repo + Environment */}
      <div className="flex items-center gap-4">
        {repoName && (
          <span className="text-sm text-forge-header-muted font-mono">{repoName}</span>
        )}
        <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full bg-forge-header-border text-forge-header-muted">
          Local
        </span>
      </div>

      {/* Right: Quota + Status + Buttons */}
      <div className="flex items-center gap-4">
        {quota && (
          <div className="flex items-center gap-3 text-xs text-forge-header-muted">
            <span>
              Plans: <span className="text-forge-header-text">{quota.planLimit - quota.planCount}</span>/{quota.planLimit}
            </span>
            <span>
              Runs: <span className="text-forge-header-text">{quota.agentLimit - quota.agentCount}</span>/{quota.agentLimit}
            </span>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <div className={`w-2 h-2 rounded-full ${providerConnected ? 'bg-forge-success' : 'bg-forge-header-muted'}`} />
          <span className="text-xs text-forge-header-muted">
            {providerConnected ? 'Connected' : 'Not Connected'}
          </span>
        </div>

        <button
          onClick={() => setProviderModalOpen(true)}
          className="btn-secondary-header"
        >
          Provider Settings
        </button>
        <button
          onClick={() => setGithubModalOpen(true)}
          className="btn-secondary-header"
        >
          GitHub Settings
        </button>
      </div>
    </header>
  );
}
