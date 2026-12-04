import type { MemoryNarrativeRevision, PersonaMemorySettings } from '../types/domain';

export const MEMORY_NARRATIVE_GUIDANCE = '以当前角色的第一人称记录回忆：“我”是角色，“你”是交谈对象，“我们”指双方。用自然的短段落保留具体事实、时间、经历、偏好与约定；区分实际发生的事和当时的说法，不把一时的情绪或旧回复写成永久行为规则。';

type MemorySource = Partial<Pick<PersonaMemorySettings, 'personalMemories' | 'conversationSummaries' | 'referenceDocs' | 'narrativeRevisions'>>;
export type NarrativeSource = Pick<MemoryNarrativeRevision, 'kind' | 'key' | 'original'>;

export function narrativeSources(memory: MemorySource): NarrativeSource[] {
  return [
    ...(memory.personalMemories ?? []).map(text => ({kind:'entry' as const,key:text,original:text})),
    ...(memory.conversationSummaries ?? []).filter(s => !s.archived).map(s => ({kind:'summary' as const,key:s.id,original:s.content})),
    ...(memory.referenceDocs ?? []).map(doc => ({kind:'document' as const,key:doc.id,original:doc.summary}))
  ].filter(source => source.original.trim());
}

function sourceKey(source: NarrativeSource) {
  return JSON.stringify([source.kind, source.key, source.original]);
}

// Derived versions never replace sources. Edits and deletions invalidate them.
export function retainCurrentNarrativeRevisions(memory: MemorySource): MemoryNarrativeRevision[] {
  const valid = new Set(narrativeSources(memory).map(sourceKey));
  const seen = new Set<string>();
  return (memory.narrativeRevisions ?? []).filter(revision => {
    const key = sourceKey(revision);
    if (!valid.has(key) || seen.has(key) || typeof revision.text !== 'string' || !revision.text.trim()) return false;
    seen.add(key);
    return true;
  });
}

export function narrativeText(revisions: MemoryNarrativeRevision[] | undefined, kind: NarrativeSource['kind'], key: string, original: string) {
  return revisions?.find(item => item.kind === kind && item.key === key && item.original === original)?.text || original;
}

export function narrativeSummaries(memory: PersonaMemorySettings) {
  return memory.conversationSummaries.filter(summary => !summary.archived).map(summary => {
    const content = narrativeText(memory.narrativeRevisions, 'summary', summary.id, summary.content);
    return content === summary.content ? summary : { ...summary, content, narrativePerspective: 'first_person' as const };
  });
}

export function narrativeDocuments(memory: PersonaMemorySettings) {
  return memory.referenceDocs.map(doc => ({ ...doc, summary: narrativeText(memory.narrativeRevisions, 'document', doc.id, doc.summary) }));
}

export function pendingNarrativeSources(memory: PersonaMemorySettings) {
  const known = new Set(retainCurrentNarrativeRevisions(memory).map(sourceKey));
  const firstPersonSummaries = new Set(memory.conversationSummaries.filter(s => s.summaryFormatVersion === 3 || s.narrativePerspective === 'first_person').map(s => s.id));
  return narrativeSources(memory).filter(source => !known.has(sourceKey(source)) && !(source.kind === 'summary' && firstPersonSummaries.has(source.key)));
}
