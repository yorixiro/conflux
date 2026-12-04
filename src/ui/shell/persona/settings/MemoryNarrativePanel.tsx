import { useEffect, useRef, useState } from 'react';
import type { MemoryNarrativeRevision, Persona } from '../../../../types/domain';
import { pendingNarrativeSources, retainCurrentNarrativeRevisions } from '../../../../engines/memoryNarrative';
import { generateNarrativePreview } from '../../../../engines/memoryNarrativeRewrite';
import { usePersonaStore } from '../../../../stores/personaStore';
import { selectRuntimeApi, selectVisibleProviders, useRuntimeStore } from '../../../../stores/runtimeStore';
import { Icon } from '../../../Icon';

const kindLabels = {entry:'长期记忆',summary:'对话摘要',document:'资料摘要'};

export function MemoryNarrativePanel({persona}:{persona:Persona}) {
  const [preview,setPreview] = useState<MemoryNarrativeRevision[]>([]);
  const [progress,setProgress] = useState<{done:number,total:number}|null>(null);
  const [error,setError] = useState('');
  const [saving,setSaving] = useState(false);
  const controller = useRef<AbortController|null>(null);
  useEffect(() => () => { controller.current?.abort(); }, []);
  const sources = pendingNarrativeSources(persona.memory);
  const saved = retainCurrentNarrativeRevisions(persona.memory);

  const prepare = async () => {
    if (controller.current || !sources.length) return;
    const runtime = useRuntimeStore.getState();
    const settings = runtime.conversationSummaryModel;
    const global = selectRuntimeApi(runtime);
    const provider = selectVisibleProviders(runtime).find(p => p.id === settings.providerId) ?? global;
    const api = settings.modelOverride?.trim() ? {...provider,model:settings.modelOverride.trim()} : provider;
    if (!api.model?.trim()) {setError('请先配置摘要模型或全局模型。'); return;}
    if (!window.confirm('使用 '+api.model+' 整理 '+sources.length+' 条现有记忆与摘要？将把这些文字发送给当前配置的模型服务，可能产生 API 费用。原始聊天与资料正文不会改动。')) return;
    const abort = new AbortController();
    controller.current = abort;
    setError('');
    setPreview([]);
    setProgress({done:0,total:sources.length});
    try {
      const result = await generateNarrativePreview({persona,api,signal:abort.signal,onProgress:(done,total) => setProgress({done,total})});
      if (!abort.signal.aborted) setPreview(result);
    } catch(e) {
      if (!abort.signal.aborted) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (controller.current === abort) { controller.current = null; setProgress(null); }
    }
  };

  const apply = async () => {
    if (saving || !preview.length) return;
    const store = usePersonaStore.getState();
    const latest = store.personas.find(p => p.id === persona.id);
    if (!latest) return;
    const valid = retainCurrentNarrativeRevisions({...latest.memory,narrativeRevisions:preview});
    if (valid.length !== preview.length) { setError('部分原始记忆已变动，请重新生成预览。'); return; }
    setSaving(true);
    setError('');
    const old = latest.memory.narrativeRevisions ?? [];
    try {
      store.updateCollaborator(persona.id,{memory:{narrativeRevisions:retainCurrentNarrativeRevisions({...latest.memory,narrativeRevisions:[...valid,...old]})}});
      await usePersonaStore.getState().persistToDb();
      setPreview([]);
    } catch(e) {
      setError(e instanceof Error ? e.message : '保存失败，原始记录仍保留。');
    } finally {setSaving(false);}
  };

  return <section className="ps-field memory-settings-field">
    <div className="ps-field-head ps-field-head--meta-right">
      <span className="ps-field-label">记忆叙事</span>
      <span className="ps-field-hint">第一人称 · 已整理 {saved.length} 条</span>
    </div>
    <p className="ps-field-hint">新记忆采用“我、你、我们”的叙述视角。旧记忆可以生成叙事版本，保留原始记录；长期资料只整理已有摘要，正文与聊天原文不变。</p>
    <div className="memory-doc-import-row">
      <button type="button" className="memory-doc-import-btn" disabled={saving || (!progress && (!sources.length || preview.length > 0))} onClick={() => progress ? controller.current?.abort() : void prepare()}>
        <Icon name={progress ? 'pause' : 'sparkle'} size={14}/>
        <span>{progress ? '取消整理' : '整理旧记忆（'+sources.length+'）'}</span>
      </button>
      {progress ? <span className="ps-field-hint">{progress.done} / {progress.total}</span> : null}
      {preview.length ? <>
        <button type="button" className="memory-doc-import-btn" disabled={saving} onClick={() => void apply()}>{saving ? '保存中…' : '采用预览版本'}</button>
        <button type="button" className="memory-doc-import-btn" disabled={saving} onClick={() => setPreview([])}>取消预览</button>
      </> : null}
    </div>
    {error ? <p className="memory-doc-import-error" role="alert">{error}</p> : null}
    {(preview.length ? preview : saved).length ? <details open={preview.length > 0}>
      <summary>{preview.length ? '核对新旧内容 · '+preview.length+' 条' : '查看原始记录与叙事版本 · '+saved.length+' 条'}</summary>
      <div className="memory-summary-list">
        {(preview.length ? preview : saved).map((item,index) => <article className="memory-summary-card" key={item.kind+':'+index}>
          <span className="memory-summary-kind">{kindLabels[item.kind]}</span>
          <p className="memory-summary-content">{item.text}</p>
          <details><summary className="ps-field-hint">原始记录</summary><p className="memory-summary-content">{item.original}</p></details>
        </article>)}
      </div>
    </details> : null}
  </section>;
}
