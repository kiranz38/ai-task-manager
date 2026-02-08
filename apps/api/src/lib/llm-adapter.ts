import type { LLMProvider, AgentRunMode } from '@forge/shared';

export interface LLMAdapter {
  test(): Promise<{ ok: boolean; error?: string }>;
  plan(prompt: string): Promise<string>;
  execute(prompt: string, mode?: AgentRunMode): Promise<string>;
}

interface LLMConfig {
  provider: LLMProvider;
  apiKey: string;
  azureEndpoint?: string;
  azureDeployment?: string;
  azureApiVersion?: string;
  planModel?: string;
  executeModel?: string;
}

const DEFAULT_MODELS: Record<LLMProvider, { plan: string; execute: string }> = {
  openai: { plan: 'gpt-4o-mini', execute: 'gpt-4.1' },
  anthropic: { plan: 'claude-haiku-4-5-20251001', execute: 'claude-sonnet-4-5-20250929' },
  azure: { plan: 'gpt-4o-mini', execute: 'gpt-4.1' },
};

export function createAdapter(config: LLMConfig): LLMAdapter {
  const planModel = config.planModel || DEFAULT_MODELS[config.provider].plan;
  const executeModel = config.executeModel || DEFAULT_MODELS[config.provider].execute;

  if (config.provider === 'openai') {
    return createOpenAIAdapter(config.apiKey, planModel, executeModel);
  }
  if (config.provider === 'anthropic') {
    return createAnthropicAdapter(config.apiKey, planModel, executeModel);
  }
  if (config.provider === 'azure') {
    return createAzureAdapter(config);
  }
  throw new Error(`Unsupported provider: ${config.provider}`);
}

function createOpenAIAdapter(apiKey: string, planModel: string, executeModel: string): LLMAdapter {
  async function chat(model: string, prompt: string, maxTokens: number): Promise<string> {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
        max_tokens: maxTokens,
      }),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`OpenAI API error (${res.status}): ${err}`);
    }
    const data = await res.json() as { choices: Array<{ message: { content: string }; finish_reason: string }> };
    if (data.choices[0].finish_reason === 'length') {
      throw new Error('LLM response was truncated (hit token limit). Try a simpler task or reduce file count.');
    }
    return data.choices[0].message.content;
  }

  return {
    async test() {
      const res = await fetch('https://api.openai.com/v1/models', {
        headers: { 'Authorization': `Bearer ${apiKey}` },
      });
      if (res.ok) return { ok: true };
      const err = await res.text();
      return { ok: false, error: `OpenAI (${res.status}): ${err}` };
    },
    plan: (prompt) => chat(planModel, prompt, 4096),
    execute: (prompt, mode) => chat(executeModel, prompt, mode === 'full' ? 16384 : 4096),
  };
}

function createAnthropicAdapter(apiKey: string, planModel: string, executeModel: string): LLMAdapter {
  async function chat(model: string, prompt: string, maxTokens: number): Promise<string> {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Anthropic API error (${res.status}): ${err}`);
    }
    const data = await res.json() as { content: Array<{ text: string }>; stop_reason: string };
    if (data.stop_reason === 'max_tokens') {
      throw new Error('LLM response was truncated (hit token limit). Try a simpler task or reduce file count.');
    }
    return data.content[0].text;
  }

  return {
    async test() {
      try {
        const res = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify({
            model: planModel,
            max_tokens: 10,
            messages: [{ role: 'user', content: 'Hi' }],
          }),
        });
        if (res.ok) return { ok: true };
        const err = await res.text();
        return { ok: false, error: `Anthropic (${res.status}): ${err}` };
      } catch (e: unknown) {
        return { ok: false, error: e instanceof Error ? e.message : 'Network error' };
      }
    },
    plan: (prompt) => chat(planModel, prompt, 4096),
    execute: (prompt, mode) => chat(executeModel, prompt, mode === 'full' ? 16384 : 4096),
  };
}

function createAzureAdapter(config: LLMConfig): LLMAdapter {
  const endpoint = config.azureEndpoint || '';
  const apiVersion = config.azureApiVersion || '2024-02-01';

  async function chat(deployment: string, prompt: string, maxTokens: number): Promise<string> {
    const url = `${endpoint}/openai/deployments/${deployment}/chat/completions?api-version=${apiVersion}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': config.apiKey,
      },
      body: JSON.stringify({
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
        max_tokens: maxTokens,
      }),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Azure OpenAI error (${res.status}): ${err}`);
    }
    const data = await res.json() as { choices: Array<{ message: { content: string }; finish_reason: string }> };
    if (data.choices[0].finish_reason === 'length') {
      throw new Error('LLM response was truncated (hit token limit). Try a simpler task or reduce file count.');
    }
    return data.choices[0].message.content;
  }

  const deployment = config.azureDeployment || 'gpt-4o-mini';

  return {
    async test() {
      try {
        await chat(deployment, 'Say "ok"', 10);
        return { ok: true };
      } catch (e: unknown) {
        return { ok: false, error: e instanceof Error ? e.message : 'Unknown error' };
      }
    },
    plan: (prompt) => chat(deployment, prompt, 4096),
    execute: (prompt, mode) => chat(deployment, prompt, mode === 'full' ? 16384 : 4096),
  };
}
