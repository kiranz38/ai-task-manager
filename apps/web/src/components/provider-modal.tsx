'use client';

import { useState, useEffect } from 'react';
import { useForgeStore } from '@/store';
import { api, ApiError } from '@/lib/api';

type Provider = 'openai' | 'anthropic' | 'azure';

interface ProviderSettings {
  provider: Provider;
  apiKey: string;
  azureEndpoint?: string;
  azureDeployment?: string;
  azureApiVersion?: string;
  planModel?: string;
  executeModel?: string;
}

export function ProviderModal() {
  const { providerModalOpen, setProviderModalOpen, addToast } = useForgeStore();
  const [provider, setProvider] = useState<Provider>('openai');
  const [apiKey, setApiKey] = useState('');
  const [azureEndpoint, setAzureEndpoint] = useState('');
  const [azureDeployment, setAzureDeployment] = useState('');
  const [azureApiVersion, setAzureApiVersion] = useState('2024-02-01');
  const [planModel, setPlanModel] = useState('');
  const [executeModel, setExecuteModel] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; error?: string } | null>(null);

  useEffect(() => {
    if (providerModalOpen) {
      const stored = localStorage.getItem('forge_provider');
      if (stored) {
        try {
          const s: ProviderSettings = JSON.parse(stored);
          setProvider(s.provider || 'openai');
          setApiKey(s.apiKey || '');
          setAzureEndpoint(s.azureEndpoint || '');
          setAzureDeployment(s.azureDeployment || '');
          setAzureApiVersion(s.azureApiVersion || '2024-02-01');
          setPlanModel(s.planModel || '');
          setExecuteModel(s.executeModel || '');
        } catch { /* ignore */ }
      }
      setTestResult(null);
    }
  }, [providerModalOpen]);

  // Auto-detect provider from key format
  const detectedProvider = apiKey.startsWith('sk-ant-') ? 'anthropic' : null;
  const providerMismatch = detectedProvider && detectedProvider !== provider;

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);

    // Use detected provider if there's a mismatch
    const effectiveProvider = detectedProvider || provider;
    if (providerMismatch) {
      setProvider(effectiveProvider as Provider);
    }

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (effectiveProvider === 'anthropic') {
        headers['x-api-key'] = apiKey;
      } else {
        headers['Authorization'] = `Bearer ${apiKey}`;
      }

      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3002/api'}/llm/test`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          provider: effectiveProvider,
          azureEndpoint: effectiveProvider === 'azure' ? azureEndpoint : undefined,
          azureDeployment: effectiveProvider === 'azure' ? azureDeployment : undefined,
          azureApiVersion: effectiveProvider === 'azure' ? azureApiVersion : undefined,
        }),
      });
      const data = await res.json();
      setTestResult({ ok: data.ok === true, error: data.error });
    } catch (e: unknown) {
      setTestResult({ ok: false, error: e instanceof Error ? e.message : 'Network error' });
    }
    setTesting(false);
  };

  const handleSave = () => {
    const settings: ProviderSettings = {
      provider,
      apiKey,
      ...(provider === 'azure' && {
        azureEndpoint,
        azureDeployment,
        azureApiVersion,
      }),
      ...(planModel && { planModel }),
      ...(executeModel && { executeModel }),
    };
    localStorage.setItem('forge_provider', JSON.stringify(settings));
    window.dispatchEvent(new Event('forge-settings-changed'));
    setProviderModalOpen(false);
    addToast('Provider settings saved.', 'success');
  };

  if (!providerModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white border border-forge-border rounded-lg w-full max-w-md mx-4 shadow-xl">
        <div className="p-4 border-b border-forge-border">
          <h2 className="text-base font-semibold text-forge-text">Provider Settings</h2>
        </div>

        <div className="p-4 space-y-3">
          <div className="bg-forge-warning/10 border border-forge-warning/20 rounded-md p-3 text-xs text-forge-warning">
            Your key is stored only in your browser. Forge never persists it.
          </div>

          {/* Provider select */}
          <div>
            <label className="text-xs font-medium text-forge-text-muted block mb-1">Provider</label>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as Provider)}
              className="select-field text-sm"
            >
              <option value="openai">OpenAI</option>
              <option value="anthropic">Anthropic</option>
              <option value="azure">Azure OpenAI</option>
            </select>
          </div>

          {/* API Key */}
          <div>
            <label className="text-xs font-medium text-forge-text-muted block mb-1">API Key</label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => {
                const key = e.target.value;
                setApiKey(key);
                if (key.startsWith('sk-ant-')) setProvider('anthropic');
              }}
              className="input-field text-sm"
              placeholder={provider === 'anthropic' ? 'sk-ant-...' : 'sk-...'}
            />
          </div>

          {/* Azure-specific fields */}
          {provider === 'azure' && (
            <>
              <div>
                <label className="text-xs font-medium text-forge-text-muted block mb-1">Azure Endpoint</label>
                <input
                  type="text"
                  value={azureEndpoint}
                  onChange={(e) => setAzureEndpoint(e.target.value)}
                  className="input-field text-sm"
                  placeholder="https://your-resource.openai.azure.com"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-forge-text-muted block mb-1">Deployment Name</label>
                <input
                  type="text"
                  value={azureDeployment}
                  onChange={(e) => setAzureDeployment(e.target.value)}
                  className="input-field text-sm"
                  placeholder="gpt-4o-mini"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-forge-text-muted block mb-1">API Version</label>
                <input
                  type="text"
                  value={azureApiVersion}
                  onChange={(e) => setAzureApiVersion(e.target.value)}
                  className="input-field text-sm"
                  placeholder="2024-02-01"
                />
              </div>
            </>
          )}

          {/* Model overrides */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-medium text-forge-text-muted block mb-1">Plan Model (optional)</label>
              <input
                type="text"
                value={planModel}
                onChange={(e) => setPlanModel(e.target.value)}
                className="input-field text-sm"
                placeholder="Default"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-forge-text-muted block mb-1">Execute Model (optional)</label>
              <input
                type="text"
                value={executeModel}
                onChange={(e) => setExecuteModel(e.target.value)}
                className="input-field text-sm"
                placeholder="Default"
              />
            </div>
          </div>

          {/* Test result */}
          {testResult !== null && (
            <div className={`text-xs p-2 rounded ${testResult.ok ? 'bg-forge-success/10 text-forge-success' : 'bg-forge-error/10 text-forge-error'}`}>
              {testResult.ok ? 'Key validated successfully.' : `Validation failed: ${testResult.error || 'Unknown error'}`}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-forge-border flex justify-between">
          <button
            onClick={handleTest}
            disabled={!apiKey || testing}
            className="btn-secondary text-xs"
          >
            {testing ? 'Testing...' : 'Test Key'}
          </button>
          <div className="flex gap-2">
            <button onClick={() => setProviderModalOpen(false)} className="btn-secondary text-xs">
              Cancel
            </button>
            <button onClick={handleSave} disabled={!apiKey} className="btn-primary text-xs">
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
