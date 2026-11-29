import { describe, expect, it } from 'vitest';
import type { ChatMessage } from '../../../../types/domain';
import { buildProcessNodes } from './executionProcessModel';
const message: ChatMessage = { id:'reply', role:'assistant', content:'', timestamp:1,
  executionTrace:[{kind:'reasoning',id:'r',text:'first',at:1},
    {kind:'tool',id:'tool:0',slot:0,callId:'call',name:'searchMemory',argumentsText:'{}',received:true,at:2}],
  nativeToolCalls:[{id:'call',name:'searchMemory',argumentsText:'{}'}] };
const receipt: ChatMessage = {id:'receipt',role:'system',origin:'tool-runtime',content:'done',timestamp:3,
  toolInvocation:{id:'receipt',kind:'searchMemory',status:'executed',title:'搜索记忆',summary:'done',toolCallId:'call',originMessageId:'reply'}};
describe('execution process nodes',()=>{
  it('matches stream calls with persisted receipts without duplicating the tool',()=>{
    const nodes=buildProcessNodes(message,[receipt],true);
    expect(nodes).toHaveLength(2);
    expect(nodes[1]).toMatchObject({kind:'tool',receipt});
  });
  it('retains unmatched old receipts and respects the reasoning visibility setting',()=>{
    expect(buildProcessNodes(message,[{...receipt,id:'other',toolInvocation:{...receipt.toolInvocation!,toolCallId:'other'}}],false))
      .toHaveLength(2);
  });
  it('preserves a standalone historical tool receipt',()=>{
    expect(buildProcessNodes(undefined,[receipt],false)).toMatchObject([{kind:'tool',receipt}]);
  });
});
