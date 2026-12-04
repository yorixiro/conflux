import { describe, expect, it } from 'vitest';
import { createPersonaTemplate } from '../config/persona/personaBuilder';
import { narrativeText, retainCurrentNarrativeRevisions, pendingNarrativeSources, narrativeSummaries } from './memoryNarrative';
import { parseNarrativeBatch, groupNarrativeSources } from './memoryNarrativeRewrite';

describe('memory narrative revisions', () => {
  const original='用户喜欢玫瑰。';
  const revision={kind:'entry' as const,key:original,original,text:'你喜欢玫瑰。'};
  it('preserves original entries and loads a derived version after normalization',()=>{
    const p=createPersonaTemplate({id:'test',name:'Test',description:'',memory:{personalMemories:[original],narrativeRevisions:[revision]}});
    expect(p.memory.personalMemories).toEqual([original]);
    expect(narrativeText(p.memory.narrativeRevisions,'entry',original,original)).toBe(revision.text);
    expect(pendingNarrativeSources(p.memory)).toEqual([]);
  });
  it('does not resurrect edited or deleted records',()=>{
    expect(retainCurrentNarrativeRevisions({personalMemories:['新记录'],narrativeRevisions:[revision]})).toEqual([]);
  });
  it('requires one valid output for each original source',()=>{
    expect(parseNarrativeBatch('[{"index":0,"text":"你喜欢玫瑰。"}]',[revision])).toEqual([revision]);
    expect(()=>parseNarrativeBatch('[]',[revision])).toThrow();
    expect(()=>parseNarrativeBatch('[{"index":1,"text":"新内容"}]',[revision])).toThrow();
  });
  it('bounds batch size without dropping records',()=>{
    expect(groupNarrativeSources(Array.from({length:13},()=>revision)).map(batch=>batch.length)).toEqual([12,1]);
  });
  it('never promotes an unverified legacy summary into a source-grounded version',()=>{
    const p=createPersonaTemplate({id:'test',name:'Test',description:'',memory:{conversationSummaries:[{id:'s',title:'过去',content:original,kind:'recent_topic',generator:'small_model',sequence:1,sourceConversationIds:[],sourceMessageIds:[],sourceCharCount:0,generatedAt:1,updatedAt:1}],narrativeRevisions:[{...revision,kind:'summary',key:'s'}]}});
    expect(narrativeSummaries(p.memory)[0]).toMatchObject({content:revision.text,narrativePerspective:'first_person'});
    expect(narrativeSummaries(p.memory)[0].summaryFormatVersion).toBeUndefined();
  });
});
