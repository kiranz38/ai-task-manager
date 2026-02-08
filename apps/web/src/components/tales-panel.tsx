'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForgeStore } from '@/store';
import { api } from '@/lib/api';
import type { Tale } from '@forge/shared';

interface TaleWithCount extends Tale {
  jobCount: number;
}

export function TalesPanel() {
  const queryClient = useQueryClient();
  const { selectedTaleId, selectTale, addToast } = useForgeStore();
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  const { data: tales, isLoading } = useQuery<TaleWithCount[]>({
    queryKey: ['tales'],
    queryFn: () => api('/tales'),
  });

  const createMutation = useMutation({
    mutationFn: (data: { title: string; description: string }) =>
      api<TaleWithCount>('/tales', { method: 'POST', body: data }),
    onSuccess: (tale) => {
      queryClient.invalidateQueries({ queryKey: ['tales'] });
      selectTale(tale.id);
      setTitle('');
      setDescription('');
      setShowForm(false);
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Failed to create tale.';
      addToast(msg, 'error');
    },
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    createMutation.mutate({ title: title.trim(), description: description.trim() });
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-forge-border">
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-xs font-semibold text-forge-text-muted uppercase tracking-wider">Tales</h2>
          <button
            onClick={() => setShowForm(!showForm)}
            className="text-xs text-forge-primary hover:text-forge-primary-hover font-medium"
          >
            {showForm ? 'Cancel' : 'Create Tale'}
          </button>
        </div>

        {showForm && (
          <form onSubmit={handleCreate} className="mt-2 space-y-2">
            <input
              type="text"
              placeholder="Tale title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input-field text-xs"
              autoFocus
            />
            <textarea
              placeholder="Description (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input-field text-xs resize-none"
              rows={2}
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
              <div key={i} className="skeleton h-16 rounded-md" />
            ))}
          </>
        )}

        {tales?.map((tale) => (
          <div
            key={tale.id}
            onClick={() => selectTale(tale.id)}
            className={`card ${selectedTaleId === tale.id ? 'card-selected' : ''}`}
          >
            <div className="flex items-start justify-between">
              <h3 className="text-sm font-medium text-forge-text truncate flex-1">{tale.title}</h3>
              <span className="ml-2 text-xs text-forge-text-dim bg-forge-panel-alt rounded-full px-1.5 py-0.5 shrink-0">
                {tale.jobCount}
              </span>
            </div>
            {tale.description && (
              <p className="text-xs text-forge-text-muted mt-1 line-clamp-2">{tale.description}</p>
            )}
          </div>
        ))}

        {tales && tales.length === 0 && !isLoading && (
          <div className="text-center py-8 text-sm text-forge-text-dim">
            No tales yet. Create one to get started.
          </div>
        )}
      </div>
    </div>
  );
}
