'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForgeStore } from '@/store';
import { api } from '@/lib/api';
import type { Job, JobStatus } from '@forge/shared';

const STATUS_STYLES: Record<JobStatus, string> = {
  todo: 'bg-forge-border text-forge-text-muted',
  in_progress: 'bg-forge-primary/20 text-forge-primary',
  needs_review: 'bg-forge-warning/20 text-forge-warning',
  done: 'bg-forge-success/20 text-forge-success',
};

const STATUS_LABELS: Record<JobStatus, string> = {
  todo: 'Todo',
  in_progress: 'In Progress',
  needs_review: 'Needs Review',
  done: 'Done',
};

function getInitials(name: string): string {
  if (!name) return '?';
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

export function JobsPanel() {
  const queryClient = useQueryClient();
  const { selectedTaleId, selectedJobId, selectJob, addToast } = useForgeStore();
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeName, setAssigneeName] = useState('');

  const { data: jobs, isLoading } = useQuery<Job[]>({
    queryKey: ['jobs', selectedTaleId],
    queryFn: () => api(`/tales/${selectedTaleId}/jobs`),
    enabled: !!selectedTaleId,
  });

  const createMutation = useMutation({
    mutationFn: (data: { title: string; description: string; assigneeName: string }) =>
      api<Job>(`/tales/${selectedTaleId}/jobs`, { method: 'POST', body: data }),
    onSuccess: (job) => {
      queryClient.invalidateQueries({ queryKey: ['jobs', selectedTaleId] });
      queryClient.invalidateQueries({ queryKey: ['tales'] });
      selectJob(job.id);
      setTitle('');
      setDescription('');
      setAssigneeName('');
      setShowForm(false);
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Failed to create job.';
      addToast(msg, 'error');
    },
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    createMutation.mutate({
      title: title.trim(),
      description: description.trim(),
      assigneeName: assigneeName.trim(),
    });
  };

  if (!selectedTaleId) {
    return (
      <div className="flex items-center justify-center h-full text-sm text-forge-text-dim">
        Select a tale to view jobs
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-forge-border">
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-xs font-semibold text-forge-text-muted uppercase tracking-wider">Jobs</h2>
          <button
            onClick={() => setShowForm(!showForm)}
            className="text-xs text-forge-primary hover:text-forge-primary-hover font-medium"
          >
            {showForm ? 'Cancel' : 'Create Job'}
          </button>
        </div>

        {showForm && (
          <form onSubmit={handleCreate} className="mt-2 space-y-2">
            <input
              type="text"
              placeholder="Job title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input-field text-xs"
              autoFocus
            />
            <textarea
              placeholder="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input-field text-xs resize-none"
              rows={2}
            />
            <input
              type="text"
              placeholder="Assignee name"
              value={assigneeName}
              onChange={(e) => setAssigneeName(e.target.value)}
              className="input-field text-xs"
            />
            <button
              type="submit"
              disabled={!title.trim() || createMutation.isPending}
              className="btn-primary w-full text-xs py-1.5"
            >
              {createMutation.isPending ? 'Creating...' : 'Create'}
            </button>
          </form>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {isLoading && (
          <>
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-14 rounded-md" />
            ))}
          </>
        )}

        {jobs?.map((job) => (
          <div
            key={job.id}
            onClick={() => selectJob(job.id)}
            className={`card ${selectedJobId === job.id ? 'card-selected' : ''}`}
          >
            <div className="flex items-center gap-2">
              {/* Assignee Avatar */}
              <div className="w-7 h-7 rounded-full bg-forge-panel-alt flex items-center justify-center shrink-0">
                <span className="text-[10px] font-medium text-forge-text-muted">
                  {getInitials(job.assigneeName)}
                </span>
              </div>

              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-medium text-forge-text truncate">{job.title}</h3>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className={`status-pill ${STATUS_STYLES[job.status as JobStatus]}`}>
                    {STATUS_LABELS[job.status as JobStatus]}
                  </span>
                  {job.assigneeName && (
                    <span className="text-xs text-forge-text-dim truncate">{job.assigneeName}</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}

        {jobs && jobs.length === 0 && !isLoading && (
          <div className="text-center py-8 text-sm text-forge-text-dim">
            No jobs yet. Create one to get started.
          </div>
        )}
      </div>
    </div>
  );
}
