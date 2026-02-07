'use client';

import { create } from 'zustand';
import type { Tale, Job } from '@forge/shared';

interface ForgeState {
  selectedTaleId: string | null;
  selectedJobId: string | null;
  activeTab: 'plan' | 'runs' | 'pr';
  providerModalOpen: boolean;
  githubModalOpen: boolean;
  toasts: Array<{ id: string; message: string; type: 'success' | 'error' | 'warning' | 'info' }>;

  selectTale: (id: string | null) => void;
  selectJob: (id: string | null) => void;
  setActiveTab: (tab: 'plan' | 'runs' | 'pr') => void;
  setProviderModalOpen: (open: boolean) => void;
  setGithubModalOpen: (open: boolean) => void;
  addToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
  removeToast: (id: string) => void;
}

export const useForgeStore = create<ForgeState>((set) => ({
  selectedTaleId: null,
  selectedJobId: null,
  activeTab: 'plan',
  providerModalOpen: false,
  githubModalOpen: false,
  toasts: [],

  selectTale: (id) => set({ selectedTaleId: id, selectedJobId: null }),
  selectJob: (id) => set({ selectedJobId: id, activeTab: 'plan' }),
  setActiveTab: (tab) => set({ activeTab: tab }),
  setProviderModalOpen: (open) => set({ providerModalOpen: open }),
  setGithubModalOpen: (open) => set({ githubModalOpen: open }),
  addToast: (message, type) => {
    const id = Math.random().toString(36).slice(2);
    set((state) => ({ toasts: [...state.toasts, { id, message, type }] }));
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    }, 5000);
  },
  removeToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}));
