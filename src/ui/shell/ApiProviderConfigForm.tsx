import { useEffect, useState } from 'react';
import { resolveProviderCapability } from '../../engines/provider-runtime';
import { useProviderModelDiscovery } from './useProviderModelDiscovery';
import { useI18n } from '../../i18n/useI18n';
import { ApiProviderConnectionSection } from './ApiProviderConnectionSection';
import { getProviderMissingFields, isLegacyDevinAcpProvider } from './apiProviderDisplay';
import {
  ApiProviderCapabilitiesSection,
  ApiProviderImageUnderstandingSection,
  ApiProviderModelSection
} from './ApiProviderConfigEditableSections';
import {
  ApiProviderConfigFormProps,
  resolveApiProviderFormViewModel,
  resolveApiProviderModelPickerState,
  shouldOpenAdvancedSettings
} from './ApiProviderConfigShared';
import {
  ApiProviderDiagnosticsSection,
  ApiProviderSummarySection
} from './ApiProviderConfigStatusSections';

export function ApiProviderConfigForm({
  api,
  providers,
  modelPickerOpen,
  apiTesting,
  apiTestResult,
  onSetApiConfig,
  onToggleModelPicker,
  onRunApiTest
}: ApiProviderConfigFormProps) {
  const { t } = useI18n();
  const builtInProvider = resolveProviderCapability(api).route.isBuiltInTrial;
  const missingFields = getProviderMissingFields(api);
  const {
    matchedPreset,
    interfacePath
  } = resolveApiProviderFormViewModel(api);
  const [selectedPresetId, setSelectedPresetId] = useState(matchedPreset?.id ?? '');
  const [advancedOpen, setAdvancedOpen] = useState(() => shouldOpenAdvancedSettings(api, matchedPreset?.id));
  const modelDiscovery = useProviderModelDiscovery(api);
  const modelPicker = resolveApiProviderModelPickerState({
    api,
    open: modelPickerOpen,
    presetModels: builtInProvider ? [] : (matchedPreset?.models ?? []),
    discoveredModels: modelDiscovery.models,
    status: modelDiscovery.status
  });
  const retiredAcp = api.agentTransport === 'devin-acp' || isLegacyDevinAcpProvider(api);

  useEffect(() => {
    setSelectedPresetId(matchedPreset?.id ?? '');
    setAdvancedOpen(shouldOpenAdvancedSettings(api, matchedPreset?.id));
  }, [api.id]);

  useEffect(() => {
    if (!selectedPresetId) return;
    const nextPresetId = matchedPreset?.id ?? '';
    if (nextPresetId !== selectedPresetId) {
      setSelectedPresetId(nextPresetId);
    }
  }, [matchedPreset?.id, selectedPresetId]);

  useEffect(() => {
    if (shouldOpenAdvancedSettings(api, matchedPreset?.id)) {
      setAdvancedOpen(true);
    }
  }, [api.path, api.protocol, matchedPreset?.id]);

  function handleDiscoverModels() {
    if (!modelPickerOpen) onToggleModelPicker();
    void modelDiscovery.refresh();
  }

  function handleModelPickerAction() {
    if (modelPicker.action === 'discover') handleDiscoverModels();
    else onToggleModelPicker();
  }

  if (retiredAcp) {
    return (
      <div className="api-provider-setup-note" role="status">
        <strong>{api.name} · 已停用</strong>
        <p>Devin ACP 已移除。原连接与角色绑定仍保留，请为角色选择其他 API 线路。</p>
      </div>
    );
  }

  return (
    <div className="api-provider-console">
      {!builtInProvider ? (
        <div className="api-provider-setup-note" role="status">
          <strong>{missingFields.length
            ? t('apiProvider.setup.missing', { fields: missingFields.map(field => t(`apiProvider.setup.${field}`)).join(' / ') })
            : t('apiProvider.setup.complete')}</strong>
          <p>{t('apiProvider.setup.autosave')}</p>
        </div>
      ) : null}
      {!builtInProvider ? (
        <ApiProviderConnectionSection
          api={api}
          matchedPresetName={matchedPreset ? t('apiProvider.connection.presetAdopted', { name: matchedPreset.name }) : ''}
          selectedPresetId={selectedPresetId}
          advancedOpen={advancedOpen}
          interfacePath={interfacePath}
          onSetSelectedPresetId={setSelectedPresetId}
          onSetAdvancedOpen={setAdvancedOpen}
          onSetApiConfig={onSetApiConfig}
        />
      ) : null}

      <ApiProviderModelSection
        api={api}
        modelPickerOpen={modelPickerOpen}
        picker={modelPicker}
        modelDiscoveryStatus={modelDiscovery.status}
        modelDiscoveryError={modelDiscovery.error}
        onSetApiConfig={onSetApiConfig}
        onOpenModelPicker={handleModelPickerAction}
        onRefreshModels={handleDiscoverModels}
      />

      <details className="api-provider-more-settings">
        <summary>{t('apiProvider.setup.more')}</summary>
        <ApiProviderSummarySection
          apiTesting={apiTesting}
          apiTestResult={apiTestResult}
          onRunApiTest={onRunApiTest}
        />
        {!builtInProvider ? (
          <>
            <ApiProviderCapabilitiesSection api={api} onSetApiConfig={onSetApiConfig} />
            <ApiProviderImageUnderstandingSection
              api={api}
              providers={providers.filter((provider) => provider.agentTransport !== 'devin-acp' && !isLegacyDevinAcpProvider(provider))}
              onSetApiConfig={onSetApiConfig}
            />
          </>
        ) : null}
        <ApiProviderDiagnosticsSection />
      </details>
    </div>
  );
}
