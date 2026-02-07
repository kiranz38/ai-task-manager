'use client';

import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForgeStore } from '@/store';
import { api, ApiError } from '@/lib/api';
import type { Job, AgentRun, JobStatus, Quota } from '@forge/shared';

const STATUS_OPTIONS: { value: JobStatus; label: string }[] = [
  { value: 'todo', label: 'Todo' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'needs_review', label: 'Needs Review' },
  { value: 'done', label: 'Done' },
];

export function WorkspacePanel() {
  const { selectedJobId, activeTab, setActiveTab, addToast } = useForgeStore();
  const queryClient = useQueryClient();

  const { data: job, isLoading } = useQuery<Job>({
    queryKey: ['job', selectedJobId],
    queryFn: () => api(`/jobs/${selectedJobId}`),
    enabled: !!selectedJobId,
  });

  if (!selectedJobId) {
    return (
      <div className="flex items-center justify-center h-full text-sm text-forge-text-dim">
        Select a job to view details
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <div className="skeleton h-8 w-1/2 rounded" />
        <div className="skeleton h-20 rounded" />
        <div className="skeleton h-40 rounded" />
      </div>
    );
  }

  if (!job) return null;

  return (
    <div className="flex flex-col h-full">
      {/* Job Header */}
      <JobHeader job={job} />

      {/* Tabs */}
      <div className="flex border-b border-forge-border px-4">
        <button
          className={`tab ${activeTab === 'plan' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('plan')}
        >
          Plan
        </button>
        <button
          className={`tab ${activeTab === 'runs' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('runs')}
        >
          Agent Runs
        </button>
        <button
          className={`tab ${activeTab === 'pr' ? 'tab-active' : ''}`}
          onClick={() => setActiveTab('pr')}
        >
          Pull Request
        </button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === 'plan' && <PlanTab job={job} />}
        {activeTab === 'runs' && <RunsTab job={job} />}
        {activeTab === 'pr' && <PRTab job={job} />}
      </div>
    </div>
  );
}

function JobHeader({ job }: { job: Job }) {
  const queryClient = useQueryClient();
  const { addToast } = useForgeStore();
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(job.title);
  const [description, setDescription] = useState(job.description);
  const [assigneeName, setAssigneeName] = useState(job.assigneeName);
  const [status, setStatus] = useState(job.status);

  useEffect(() => {
    setTitle(job.title);
    setDescription(job.description);
    setAssigneeName(job.assigneeName);
    setStatus(job.status as JobStatus);
  }, [job]);

  const updateMutation = useMutation({
    mutationFn: (data: Record<string, string>) =>
      api(`/jobs/${job.id}`, { method: 'PATCH', body: data }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['job', job.id] });
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      setEditing(false);
      addToast('Job updated.', 'success');
    },
    onError: () => {
      addToast('Failed to update job.', 'error');
    },
  });

  const handleSave = () => {
    updateMutation.mutate({ title, description, assigneeName, status });
  };

  return (
    <div className="p-4 border-b border-forge-border space-y-3">
      <div className="flex items-center justify-between">
        {editing ? (
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="input-field text-lg font-semibold"
          />
        ) : (
          <h2 className="text-lg font-semibold text-forge-text">{job.title}</h2>
        )}
        <div className="flex items-center gap-2">
          {editing ? (
            <>
              <button onClick={handleSave} className="btn-primary text-xs py-1.5" disabled={updateMutation.isPending}>
                Save
              </button>
              <button onClick={() => setEditing(false)} className="btn-secondary text-xs py-1.5">
                Cancel
              </button>
            </>
          ) : (
            <button onClick={() => setEditing(true)} className="btn-secondary text-xs py-1.5">
              Edit
            </button>
          )}
        </div>
      </div>

      {editing ? (
        <div className="space-y-2">
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="input-field text-sm resize-none"
            rows={3}
            placeholder="Description"
          />
          <div className="flex gap-2">
            <input
              value={assigneeName}
              onChange={(e) => setAssigneeName(e.target.value)}
              className="input-field text-sm flex-1"
              placeholder="Assignee"
            />
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as JobStatus)}
              className="select-field text-sm w-40"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
        </div>
      ) : (
        <>
          {job.description && (
            <p className="text-sm text-forge-text-muted">{job.description}</p>
          )}
          <div className="flex items-center gap-4 text-xs text-forge-text-dim">
            {job.assigneeName && <span>Assignee: {job.assigneeName}</span>}
            <span>Status: {STATUS_OPTIONS.find(o => o.value === job.status)?.label}</span>
          </div>
        </>
      )}
    </div>
  );
}

function PlanTab({ job }: { job: Job }) {
  const queryClient = useQueryClient();
  const { addToast } = useForgeStore();
  const [providerReady, setProviderReady] = useState(false);

  useEffect(() => {
    const p = localStorage.getItem('forge_provider');
    if (p) {
      try { setProviderReady(!!JSON.parse(p)?.apiKey); } catch { /* ignore */ }
    }
  }, []);

  const planMutation = useMutation({
    mutationFn: async () => {
      const settings = JSON.parse(localStorage.getItem('forge_provider') || '{}');
      return api('/llm/plan', {
        method: 'POST',
        body: {
          provider: settings.provider,
          jobId: job.id,
          azureEndpoint: settings.azureEndpoint,
          azureDeployment: settings.azureDeployment,
          azureApiVersion: settings.azureApiVersion,
          planModel: settings.planModel,
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['job', job.id] });
      queryClient.invalidateQueries({ queryKey: ['quota'] });
      addToast('Plan generated.', 'success');
    },
    onError: (err) => {
      if (err instanceof ApiError && err.code === 'QUOTA_EXCEEDED') {
        addToast('Daily plan quota exceeded.', 'warning');
      } else {
        addToast('Failed to generate plan.', 'error');
      }
    },
  });

  let plan = null;
  if (job.planJson) {
    try {
      plan = JSON.parse(job.planJson);
    } catch { /* ignore */ }
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-forge-text">Development Plan</h3>
        <button
          onClick={() => planMutation.mutate()}
          disabled={!providerReady || planMutation.isPending}
          className="btn-primary text-xs py-1.5"
        >
          {planMutation.isPending ? 'Generating...' : 'Generate Plan'}
        </button>
      </div>

      {plan ? (
        <div className="space-y-4">
          {plan.steps && plan.steps.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-forge-text-muted uppercase mb-2">Steps</h4>
              <ol className="list-decimal list-inside space-y-1">
                {plan.steps.map((step: string, i: number) => (
                  <li key={i} className="text-sm text-forge-text">{step}</li>
                ))}
              </ol>
            </div>
          )}

          {plan.filesLikely && plan.filesLikely.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-forge-text-muted uppercase mb-2">Files Likely Changed</h4>
              <ul className="space-y-0.5">
                {plan.filesLikely.map((f: string, i: number) => (
                  <li key={i} className="text-sm text-forge-text font-mono">{f}</li>
                ))}
              </ul>
            </div>
          )}

          {plan.acceptanceCriteria && plan.acceptanceCriteria.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-forge-text-muted uppercase mb-2">Acceptance Criteria</h4>
              <ul className="list-disc list-inside space-y-0.5">
                {plan.acceptanceCriteria.map((c: string, i: number) => (
                  <li key={i} className="text-sm text-forge-text">{c}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <div className="text-center py-8 text-sm text-forge-text-dim">
          No plan generated yet. Click "Generate Plan" to create one.
        </div>
      )}
    </div>
  );
}

function RunsTab({ job }: { job: Job }) {
  const queryClient = useQueryClient();
  const { addToast, setActiveTab } = useForgeStore();
  const [providerReady, setProviderReady] = useState(false);
  const [confirmRun, setConfirmRun] = useState(false);

  useEffect(() => {
    const p = localStorage.getItem('forge_provider');
    if (p) {
      try { setProviderReady(!!JSON.parse(p)?.apiKey); } catch { /* ignore */ }
    }
  }, []);

  const { data: runs, isLoading } = useQuery<AgentRun[]>({
    queryKey: ['runs', job.id],
    queryFn: () => api(`/jobs/${job.id}/runs`),
  });

  const runMutation = useMutation({
    mutationFn: async () => {
      const providerSettings = JSON.parse(localStorage.getItem('forge_provider') || '{}');
      const githubSettings = JSON.parse(localStorage.getItem('forge_github') || '{}');
      return api<{ run: AgentRun }>(`/jobs/${job.id}/run`, {
        method: 'POST',
        body: {
          provider: providerSettings.provider,
          repoOwner: githubSettings.repoOwner || undefined,
          repoName: githubSettings.repoName || undefined,
          baseBranch: githubSettings.baseBranch || 'main',
          azureEndpoint: providerSettings.azureEndpoint,
          azureDeployment: providerSettings.azureDeployment,
          azureApiVersion: providerSettings.azureApiVersion,
          executeModel: providerSettings.executeModel,
        },
      });
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['runs', job.id] });
      queryClient.invalidateQueries({ queryKey: ['job', job.id] });
      queryClient.invalidateQueries({ queryKey: ['quota'] });
      setConfirmRun(false);
      if (data.run.prUrl) {
        addToast('PR created successfully.', 'success');
        setActiveTab('pr');
      } else if (data.run.status === 'success') {
        addToast('Agent run completed (dry-run).', 'success');
        setActiveTab('pr');
      } else {
        addToast('Agent run failed. Check logs.', 'error');
      }
    },
    onError: (err) => {
      setConfirmRun(false);
      if (err instanceof ApiError && err.code === 'QUOTA_EXCEEDED') {
        addToast('Daily agent quota exceeded.', 'warning');
      } else {
        addToast('Agent run failed.', 'error');
      }
    },
  });

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-forge-text">Agent Runs</h3>
        {!confirmRun ? (
          <button
            onClick={() => setConfirmRun(true)}
            disabled={!providerReady || runMutation.isPending}
            className="btn-primary text-xs py-1.5"
          >
            Run Agent (Create PR)
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="text-xs text-forge-warning">Confirm run?</span>
            <button
              onClick={() => runMutation.mutate()}
              disabled={runMutation.isPending}
              className="btn-primary text-xs py-1.5"
            >
              {runMutation.isPending ? 'Running...' : 'Confirm'}
            </button>
            <button
              onClick={() => setConfirmRun(false)}
              className="btn-secondary text-xs py-1.5"
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      {isLoading && (
        <div className="space-y-2">
          {[1, 2].map((i) => (
            <div key={i} className="skeleton h-16 rounded" />
          ))}
        </div>
      )}

      {runs && runs.length === 0 && (
        <div className="text-center py-8 text-sm text-forge-text-dim">
          No agent runs yet.
        </div>
      )}

      {runs?.map((run) => (
        <RunCard key={run.id} run={run} />
      ))}
    </div>
  );
}

function RunCard({ run }: { run: AgentRun }) {
  const [expanded, setExpanded] = useState(false);

  const statusColor = {
    running: 'text-forge-primary',
    success: 'text-forge-success',
    failed: 'text-forge-error',
  }[run.status];

  return (
    <div className="border border-forge-border rounded-md">
      <div
        className="p-3 flex items-center justify-between cursor-pointer hover:bg-forge-panel-alt/50"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-3">
          <span className={`text-xs font-medium ${statusColor}`}>
            {run.status.toUpperCase()}
          </span>
          <span className="text-xs text-forge-text-muted">
            {new Date(run.startedAt).toLocaleString()}
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs text-forge-text-dim">
          <span>~{run.tokensEstimate} tokens</span>
          <span>{expanded ? 'Collapse' : 'Expand'}</span>
        </div>
      </div>

      {expanded && (
        <div className="border-t border-forge-border p-3">
          <pre className="text-xs text-forge-text-muted font-mono whitespace-pre-wrap bg-forge-bg rounded p-3 max-h-64 overflow-y-auto">
            {run.logs || 'No logs available.'}
          </pre>
        </div>
      )}
    </div>
  );
}

function PRTab({ job }: { job: Job }) {
  const { data: runs } = useQuery<AgentRun[]>({
    queryKey: ['runs', job.id],
    queryFn: () => api(`/jobs/${job.id}/runs`),
  });

  const latestRun = runs?.find(r => r.status === 'success');

  if (!latestRun) {
    return (
      <div className="p-4 text-center py-8 text-sm text-forge-text-dim">
        No successful runs yet. Run the agent to generate a PR or diff.
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      {latestRun.prUrl ? (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-forge-text">Pull Request Created</h3>
          <div className="border border-forge-border rounded-md p-4 space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-xs text-forge-text-muted">PR URL:</span>
              <a
                href={latestRun.prUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-forge-primary hover:underline font-mono"
              >
                {latestRun.prUrl}
              </a>
            </div>
            <div className="text-xs text-forge-text-dim">
              Created at {new Date(latestRun.endedAt || latestRun.startedAt).toLocaleString()}
            </div>
          </div>
        </div>
      ) : latestRun.diff ? (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-forge-text">Dry-Run Diff</h3>
          <p className="text-xs text-forge-text-muted">
            No GitHub token configured. Showing generated diff.
          </p>
          <pre className="text-xs font-mono whitespace-pre-wrap bg-forge-bg border border-forge-border rounded-md p-4 max-h-[500px] overflow-y-auto">
            {latestRun.diff}
          </pre>
        </div>
      ) : (
        <div className="text-center py-8 text-sm text-forge-text-dim">
          Run completed but no PR or diff was generated.
        </div>
      )}
    </div>
  );
}
