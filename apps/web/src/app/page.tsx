'use client';

import { Header } from '@/components/header';
import { TalesPanel } from '@/components/tales-panel';
import { JobsPanel } from '@/components/jobs-panel';
import { WorkspacePanel } from '@/components/workspace-panel';
import { ProviderModal } from '@/components/provider-modal';
import { GitHubModal } from '@/components/github-modal';
import { ToastContainer } from '@/components/toast';
import { DemoBanner } from '@/components/demo-banner';

export default function Home() {
  return (
    <div className="h-screen flex flex-col overflow-hidden">
      <Header />
      <DemoBanner />
      <div className="flex-1 flex overflow-hidden">
        {/* Left Column - Tales (20%) */}
        <div className="w-[20%] min-w-[240px] panel overflow-y-auto">
          <TalesPanel />
        </div>

        {/* Middle Column - Jobs (30%) */}
        <div className="w-[30%] min-w-[300px] panel overflow-y-auto">
          <JobsPanel />
        </div>

        {/* Right Column - Workspace (50%) */}
        <div className="flex-1 overflow-y-auto bg-forge-bg-subtle">
          <WorkspacePanel />
        </div>
      </div>

      {/* Modals */}
      <ProviderModal />
      <GitHubModal />
      <ToastContainer />
    </div>
  );
}
