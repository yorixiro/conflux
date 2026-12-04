import type { ChatMessage } from '../../types/domain';
import { tokenizeMemoryRecallTerms } from '../memoryRecallTerms';
import { isNaturalMemorySourceMessage } from '../memoryNaturalSourceMessage';

const SHORT_SOCIAL = /^(?:你好|您好|早安|早上好|晚安|午安|晚上好|嗨|哈喽|哈哈+|嗯+|哦+|好[的吧呀]?|谢谢|收到|hi|hello|hey|thanks|ok|good morning|good night)[\s！!。.?？~～]*$/i;
const CONTINUE = /^(?:继续|继续聊|继续说|接着|接着聊|接着做|接上|接上次|继续昨天的|继续昨天没做完的)(?:[。！!？?\s]*)$/;
const GENERIC_TERMS = new Set(['之前','刚才','当时','以前','怎么','什么','为什么','是不是','记得','继续','接着','说过','聊过','感觉','事情','东西','问题','时候','第一次','第一句','remember','what','when','before','continue','previous']);

export function isCrossWindowContinuation(text: string) { return CONTINUE.test(text.trim()); }

export function recallTerms(text: string) {
  return tokenizeMemoryRecallTerms(text).filter(term => !GENERIC_TERMS.has(term));
}

export function resolveAutomaticRecallQuery(messages: ChatMessage[]) {
  const natural = messages.filter(isNaturalMemorySourceMessage);
  const latest = [...natural].reverse().find(message => message.role === 'user');
  const text = latest?.content.trim() ?? '';
  if (!text || SHORT_SOCIAL.test(text)) return '';
  if (isCrossWindowContinuation(text)) {
    const previous = natural.slice(0, natural.indexOf(latest!)).filter(message => message.role === 'user').at(-1);
    return previous && !SHORT_SOCIAL.test(previous.content.trim()) ? previous.content.trim() : '';
  }
  return text;
}

// A lexical relevance gate shared by saved memories, summaries and local recall.
// Scores are not probabilities. Exact phrases and distinctive terms can qualify;
// generic question words alone do not.
export function memoryTopicScore(query: string, text: string) {
  const q = query.trim().normalize('NFKC').toLowerCase();
  const body = text.normalize('NFKC').toLowerCase();
  const terms = recallTerms(q);
  if (!terms.length || !body) return 0;
  if (q.length >= 2 && body.includes(q)) return 2;
  const bodyTerms = new Set(recallTerms(body));
  const matched = terms.filter(term => bodyTerms.has(term));
  if (!matched.length) return 0;
  const coverage = matched.length / terms.length;
  const distinctive = matched.some(term => /^[a-z0-9_.-]{3,}$/i.test(term) || term.length >= 3);
  if (!distinctive && matched.length < 2 && coverage < 0.5) return 0;
  return coverage + matched.length / Math.sqrt(terms.length * Math.max(bodyTerms.size, 1));
}
