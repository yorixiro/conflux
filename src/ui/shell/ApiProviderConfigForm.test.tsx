import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_PROVIDER } from '../../stores/runtimeStoreProviders';
import { ApiProviderConfigForm } from './ApiProviderConfigForm';
import { ApiProviderModelSection } from './ApiProviderConfigEditableSections';
import { resolveApiProviderModelPickerState } from './ApiProviderConfigShared';
import type { ProviderProfile } from '../../types/domain';

function renderProvider(api: ProviderProfile) {
  return renderToStaticMarkup(<ApiProviderConfigForm
    api={api} providers={[api]} modelPickerOpen apiTesting={false} apiTestResult={null}
    onSetApiConfig={vi.fn()} onToggleModelPicker={vi.fn()} onRunApiTest={vi.fn()}
  />);
}

describe('shared provider settings', () => {
  it('shows retired ACP profiles without altering their saved values', () => {
    const api = {
      ...DEFAULT_PROVIDER, id: 'agent', name: 'My local agent', agentTransport: 'devin-acp' as const,
      model: 'saved-agent-model', baseUrl: '', apiKey: ''
    };
    const html = renderProvider(api);
    expect(html).toContain('已停用');
    expect(html).toContain('My local agent');
    expect(html).not.toContain('provider-model-list');
    expect(api.model).toBe('saved-agent-model');
  });

  it('preserves ordinary provider connection fields and saved values', () => {
    const html = renderProvider({
      ...DEFAULT_PROVIDER, id: 'http', name: 'My HTTP API',
      baseUrl: 'https://api.example.com/v1', apiKey: 'test-only-key', model: 'saved-http-model'
    });
    expect(html).toContain('value="My HTTP API"');
    expect(html).toContain('value="https://api.example.com/v1"');
    expect(html).toContain('value="test-only-key"');
    expect(html).toContain('value="saved-http-model"');
    expect(html).not.toContain('重试连接');
  });

  it('leaves a legacy ACP connection unchanged and retired', () => {
    const api = { ...DEFAULT_PROVIDER, name: 'Devin ACP', baseUrl: '', apiKey: '', model: 'legacy-model' };
    const html = renderProvider(api);
    expect(html).toContain('已停用');
    expect(html).not.toContain('API Base URL');
    expect(api.model).toBe('legacy-model');
    expect(api.agentTransport).toBeUndefined();
  });
});

describe('model picker interaction state', () => {
  const api = { ...DEFAULT_PROVIDER, baseUrl: 'https://api.example.com/v1', apiKey: 'test-only' };
  const state = (patch: Partial<Parameters<typeof resolveApiProviderModelPickerState>[0]> = {}) =>
    resolveApiProviderModelPickerState({ api, open: false, presetModels: [], discoveredModels: [], status: 'idle', ...patch });

  it('requests models on first open but lets the user close while the request is pending', () => {
    expect(state().action).toBe('discover');
    const pending = state({ open: true, status: 'loading' });
    expect(pending.action).toBe('toggle');
    expect(pending.canRefresh).toBe(false);
    expect(state({ status: 'loading' }).action).toBe('disabled');
  });

  it.each(['idle', 'loading', 'error'] as const)('does not discover retired ACP models while %s', (status) => {
    expect(state({ api: { ...DEFAULT_PROVIDER, agentTransport: 'devin-acp' }, status }).action).toBe('disabled');
  });

  it('keeps cached model labels available during refresh', () => {
    const models = [{ id: 'saved-model', label: 'Saved model' }];
    const pending = state({ status: 'loading', discoveredModels: models });
    expect(pending.action).toBe('toggle');
    expect(pending.models).toEqual(models);
    expect(pending.canRefresh).toBe(false);
  });

  it('keeps preset choices usable after discovery fails or credentials are missing', () => {
    expect(state({ presetModels: ['preset-model'], status: 'error' }).action).toBe('toggle');
    expect(state({ api: { ...api, apiKey: '' }, presetModels: ['preset-model'] }).action).toBe('toggle');
  });

  it('renders a working close control and disables only duplicate refreshes while loading', () => {
    const http = { ...DEFAULT_PROVIDER, baseUrl: 'https://api.example.com/v1', apiKey: 'test-only' };
    const html = renderToStaticMarkup(<ApiProviderModelSection
      api={http} modelPickerOpen
      picker={state({ api: http, open: true, status: 'loading' })}
      modelDiscoveryStatus="loading" modelDiscoveryError={null}
      onSetApiConfig={vi.fn()} onOpenModelPicker={vi.fn()} onRefreshModels={vi.fn()}
    />);
    const toggle = html.match(/<button[^>]*class="provider-model-toggle"[^>]*>/)?.[0];
    expect(toggle).toContain('aria-label="收起模型列表"');
    expect(toggle).not.toContain('disabled');
    expect(html).toContain('disabled="">正在拉取…');
    expect(html).not.toContain('Devin 默认模型');
  });
});
