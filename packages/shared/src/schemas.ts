import { z } from 'zod';

// ─── Tale ───────────────────────────────────────────────
export const CreateTaleSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(5000).default(''),
});

export const TaleSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  createdAt: z.string(),
});

// ─── Job ────────────────────────────────────────────────
export const JobStatusEnum = z.enum(['todo', 'in_progress', 'needs_review', 'done']);

export const CreateJobSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(5000).default(''),
  assigneeName: z.string().max(100).default(''),
});

export const UpdateJobSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  assigneeName: z.string().max(100).optional(),
  status: JobStatusEnum.optional(),
  planJson: z.string().optional(),
});

export const JobSchema = z.object({
  id: z.string(),
  taleId: z.string(),
  title: z.string(),
  description: z.string(),
  assigneeName: z.string(),
  status: JobStatusEnum,
  planJson: z.string().nullable(),
  createdAt: z.string(),
});

// ─── AgentRun ───────────────────────────────────────────
export const AgentRunStatusEnum = z.enum(['running', 'success', 'failed']);

export const AgentRunSchema = z.object({
  id: z.string(),
  jobId: z.string(),
  startedAt: z.string(),
  endedAt: z.string().nullable(),
  status: AgentRunStatusEnum,
  logs: z.string(),
  tokensEstimate: z.number(),
  prUrl: z.string().nullable(),
  diff: z.string().nullable(),
});

// ─── LLM ────────────────────────────────────────────────
export const LLMProviderEnum = z.enum(['openai', 'anthropic', 'azure']);

export const LLMTestRequestSchema = z.object({
  provider: LLMProviderEnum,
  azureEndpoint: z.string().optional(),
  azureDeployment: z.string().optional(),
  azureApiVersion: z.string().optional(),
});

export const LLMPlanRequestSchema = z.object({
  provider: LLMProviderEnum,
  jobId: z.string(),
  repoContext: z.string().max(40000).optional(),
  azureEndpoint: z.string().optional(),
  azureDeployment: z.string().optional(),
  azureApiVersion: z.string().optional(),
  planModel: z.string().optional(),
});

export const LLMExecuteRequestSchema = z.object({
  provider: LLMProviderEnum,
  jobId: z.string(),
  repoContext: z.string().max(40000).optional(),
  azureEndpoint: z.string().optional(),
  azureDeployment: z.string().optional(),
  azureApiVersion: z.string().optional(),
  executeModel: z.string().optional(),
});

// ─── GitHub ─────────────────────────────────────────────
export const GitHubTestRequestSchema = z.object({
  repoOwner: z.string().min(1),
  repoName: z.string().min(1),
});

export const AgentRunModeEnum = z.enum(['scaffold', 'full']);

export const AgentRunRequestSchema = z.object({
  provider: LLMProviderEnum,
  mode: AgentRunModeEnum.default('scaffold'),
  repoOwner: z.string().optional(),
  repoName: z.string().optional(),
  baseBranch: z.string().default('main'),
  azureEndpoint: z.string().optional(),
  azureDeployment: z.string().optional(),
  azureApiVersion: z.string().optional(),
  executeModel: z.string().optional(),
});

// ─── API Error ──────────────────────────────────────────
export const APIErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.any().optional(),
  }),
});

// ─── Quota ──────────────────────────────────────────────
export const QuotaSchema = z.object({
  date: z.string(),
  planCount: z.number(),
  agentCount: z.number(),
  planLimit: z.number(),
  agentLimit: z.number(),
});
