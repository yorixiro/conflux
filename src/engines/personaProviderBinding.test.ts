import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PERSONAS,
  POLARIS_ASSISTANT_DEFAULT_MODEL,
  POLARIS_ASSISTANT_DEFAULT_PROVIDER_ID,
  POLARIS_ASSISTANT_PERSONA_ID
} from '../config/persona/personaBuilder';
import { POLARIS_PUBLIC_PROVIDER } from './freeProvider';
import { resolvePersonaProviderBinding } from './personaProviderBinding';
import type { Persona, ProviderProfile } from '../types/domain';

function createProvider(overrides: Partial<ProviderProfile> & Pick<ProviderProfile, 'id' | 'name' | 'model'>): ProviderProfile {
  return {
    id: overrides.id,
    name: overrides.name,
    protocol: overrides.protocol ?? 'openai-completions',
    ...(overrides.agentTransport === 'devin-acp' ? { agentTransport: 'devin-acp' as const } : {}),
    baseUrl: overrides.baseUrl ?? '/api',
    path: overrides.path ?? '/chat/completions',
    apiKey: overrides.apiKey ?? 'test-key',
    model: overrides.model,
    capabilities: overrides.capabilities ?? {
      streaming: true,
      images: false,
      thinking: false
    }
  };
}

function createPersona(advanced: Partial<Persona['advanced']>): Persona {
  return {
    id: 'persona-1',
    systemRole: null,
    name: 'Test',
    description: '',
    assistantAvatarAssetId: null,
    assistantAvatarIconId: null,
    assistantAvatarShape: 'rounded',
    assistantAvatarSize: 'medium',
    userAvatarAssetId: null,
    userAvatarIconId: null,
    userAvatarShape: 'circle',
    userAvatarSize: 'medium',
    userName: '',
    purpose: '',
    compiledPrompt: '',
    builderManaged: false,
    generatedPromptMode: 'vnext',
    messageTemplate: '{{ message }}',
    systemTimeContextEnabled: false,
    baseId: 'subject',
    relationship: 'partner',
    expression: 'natural',
    tags: {
      temperament: [],
      interaction: [],
      expression: [],
      thinking: [],
      action: []
    },
    initiative: 'balanced',
    memoryStyle: 'callback',
    silence: 'mirror',
    disagreement: 'honest',
    humor: 'none',
    attachment: 'presence',
    curiosity: 'respectful',
    selfDisclosure: 'selective',
    deepDefinition: {
      identityHint: '',
      missionHint: '',
      conflictPriority: '',
      conflictReason: '',
      avoidBecoming: '',
      correctiveAction: '',
      vulnerableFirst: '',
      vulnerableThen: '',
      hardBoundary: '',
      hardBoundaryAction: ''
    },
    memory: {
      inheritGlobal: true,
      crossConversationRecallEnabled: true,
      excludedGlobalIds: [],
      personalMemories: [],
      conversationSummaries: [],
      referenceDocs: []
    },
    mcp: {
      inheritGlobal: true,
      serverIds: []
    },
    advanced: {
      providerId: '',
      modelOverride: '',
      temperature: '',
      topP: '',
      maxTokens: '',
      thinkingBudget: '',
      contextMessageLimit: '',
      showThinking: true,
      streaming: true,
      customHeaders: '',
      customBody: '',
      regexRules: '',
      snippets: [],
      ...advanced
    },
    version: 1
  };
}

describe('resolvePersonaProviderBinding', () => {
  const globalApi = createProvider({ id: 'global', name: 'Global', model: 'global-model' });
  const kimiApi = createProvider({ id: 'kimi', name: 'Kimi', model: 'kimi-default' });

  it('uses the global provider only after the collaborator opts in to inheriting it', () => {
    const result = resolvePersonaProviderBinding({
      globalApi,
      providers: [globalApi, kimiApi],
      persona: createPersona({ providerRouteMode: 'inherit', modelOverride: 'global-override' })
    });

    expect(result.fixedProvider).toBeNull();
    expect(result.api.id).toBe('global');
    expect(result.api.model).toBe('global-override');
    expect(result.status).toBe('ready');
  });

  it('does not silently inherit DeepSeek for a new or historical unconfigured contact', () => {
    const result = resolvePersonaProviderBinding({
      globalApi,
      providers: [globalApi, kimiApi],
      persona: createPersona({ providerRouteMode: 'unconfigured' })
    });

    expect(result.status).toBe('unconfigured');
    expect(resolvePersonaProviderBinding({
      globalApi,
      providers: [globalApi, kimiApi],
      persona: createPersona({})
    }).status).toBe('unconfigured');
    expect(resolvePersonaProviderBinding({
      globalApi,
      providers: [globalApi, kimiApi],
      persona: createPersona({ providerRouteMode: 'inherit' })
    }).status).toBe('ready');
  });

  it('rejects a selected provider that has no model, including explicit global inheritance', () => {
    const blankProvider = createProvider({ id: 'blank', name: 'Blank', model: '' });
    const missingEndpoint = createProvider({ id: 'empty-endpoint', name: 'Empty endpoint', model: 'gpt-model', baseUrl: '' });
    const missingKey = createProvider({ id: 'empty-key', name: 'Empty key', model: 'gpt-model', apiKey: '' });
    expect(resolvePersonaProviderBinding({
      globalApi: blankProvider,
      providers: [blankProvider],
      persona: createPersona({ providerRouteMode: 'inherit' })
    }).status).toBe('unconfigured');
    expect(resolvePersonaProviderBinding({
      globalApi,
      providers: [globalApi, blankProvider],
      persona: createPersona({ providerId: 'blank', providerRouteMode: 'fixed' })
    }).status).toBe('unconfigured');
    expect(resolvePersonaProviderBinding({
      globalApi,
      providers: [globalApi, missingEndpoint],
      persona: createPersona({ providerId: 'empty-endpoint', providerRouteMode: 'fixed' })
    }).status).toBe('unconfigured');
    expect(resolvePersonaProviderBinding({
      globalApi,
      providers: [globalApi, missingKey],
      persona: createPersona({ providerId: 'empty-key', providerRouteMode: 'fixed' })
    }).status).toBe('unconfigured');
  });

  it('marks a retired ACP route unconfigured without silently borrowing another provider', () => {
    const acp = createProvider({
      id: 'devin', name: 'Devin ACP', model: '',
      agentTransport: 'devin-acp', baseUrl: '', apiKey: ''
    });
    expect(resolvePersonaProviderBinding({
      globalApi, providers: [globalApi, acp],
      persona: createPersona({ providerId: 'devin', providerRouteMode: 'fixed' })
    }).status).toBe('unconfigured');
    expect(resolvePersonaProviderBinding({
      globalApi: acp, providers: [acp],
      persona: createPersona({ providerRouteMode: 'inherit' })
    }).status).toBe('unconfigured');
  });

  it('preserves the retired ACP model label without allowing requests', () => {
    const acp = createProvider({
      id: 'devin', name: 'Devin ACP', model: 'selected-non-default-model',
      agentTransport: 'devin-acp', baseUrl: '', apiKey: ''
    });
    for (const advanced of [
      { providerId: 'devin', providerRouteMode: 'fixed' as const, modelOverride: 'old-swe-model' },
      { providerRouteMode: 'inherit' as const, modelOverride: 'old-swe-model' }
    ]) {
      const result = resolvePersonaProviderBinding({
        globalApi: acp,
        providers: [acp],
        persona: createPersona(advanced)
      });
      expect(result.status).toBe('unconfigured');
      expect(result.api.agentTransport).toBe('devin-acp');
      expect(result.modelId).toBe('selected-non-default-model');
      expect(result.api.model).toBe('selected-non-default-model');
      expect(result.modelOverride).toBe('old-swe-model');
    }
  });

  it('uses the collaborator provider and model together when both are pinned', () => {
    const result = resolvePersonaProviderBinding({
      globalApi,
      providers: [globalApi, kimiApi],
      persona: createPersona({ providerId: 'kimi', modelOverride: 'kimi-thinking' })
    });

    expect(result.fixedProvider?.id).toBe('kimi');
    expect(result.api.id).toBe('kimi');
    expect(result.api.model).toBe('kimi-thinking');
    expect(result.status).toBe('ready');
  });

  it('does not apply a dangling pinned model to the global provider', () => {
    const result = resolvePersonaProviderBinding({
      globalApi,
      providers: [globalApi],
      persona: createPersona({ providerId: 'missing', modelOverride: 'missing-model' })
    });

    expect(result.fixedProvider).toBeNull();
    expect(result.api.id).toBe('global');
    expect(result.api.model).toBe('global-model');
    expect(result.status).toBe('missing-provider');
  });

  it('pins Xiao Assistant to the built-in Polaris product guide model', () => {
    const assistant = DEFAULT_PERSONAS.find((persona) => persona.id === POLARIS_ASSISTANT_PERSONA_ID);
    expect(assistant).toBeDefined();

    const result = resolvePersonaProviderBinding({
      globalApi,
      providers: [POLARIS_PUBLIC_PROVIDER, globalApi],
      persona: assistant
    });

    expect(result.fixedProviderId).toBe(POLARIS_ASSISTANT_DEFAULT_PROVIDER_ID);
    expect(result.api.id).toBe(POLARIS_ASSISTANT_DEFAULT_PROVIDER_ID);
    expect(result.api.model).toBe(POLARIS_ASSISTANT_DEFAULT_MODEL);
  });
});
