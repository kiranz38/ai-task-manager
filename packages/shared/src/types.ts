import { z } from 'zod';
import {
  TaleSchema,
  JobSchema,
  AgentRunSchema,
  QuotaSchema,
  CreateTaleSchema,
  CreateJobSchema,
  UpdateJobSchema,
  LLMTestRequestSchema,
  LLMPlanRequestSchema,
  LLMExecuteRequestSchema,
  GitHubTestRequestSchema,
  AgentRunRequestSchema,
  JobStatusEnum,
  LLMProviderEnum,
  AgentRunStatusEnum,
  AgentRunModeEnum,
} from './schemas';

export type Tale = z.infer<typeof TaleSchema>;
export type Job = z.infer<typeof JobSchema>;
export type AgentRun = z.infer<typeof AgentRunSchema>;
export type Quota = z.infer<typeof QuotaSchema>;

export type CreateTaleInput = z.infer<typeof CreateTaleSchema>;
export type CreateJobInput = z.infer<typeof CreateJobSchema>;
export type UpdateJobInput = z.infer<typeof UpdateJobSchema>;
export type LLMTestRequest = z.infer<typeof LLMTestRequestSchema>;
export type LLMPlanRequest = z.infer<typeof LLMPlanRequestSchema>;
export type LLMExecuteRequest = z.infer<typeof LLMExecuteRequestSchema>;
export type GitHubTestRequest = z.infer<typeof GitHubTestRequestSchema>;
export type AgentRunRequest = z.infer<typeof AgentRunRequestSchema>;

export type JobStatus = z.infer<typeof JobStatusEnum>;
export type LLMProvider = z.infer<typeof LLMProviderEnum>;
export type AgentRunStatus = z.infer<typeof AgentRunStatusEnum>;
export type AgentRunMode = z.infer<typeof AgentRunModeEnum>;

export interface PlanResult {
  steps: string[];
  filesLikely: string[];
  acceptanceCriteria: string[];
}

export interface ExecuteResult {
  summary: string;
  files: Array<{
    path: string;
    action: 'create' | 'modify' | 'delete';
    content: string;
  }>;
}
