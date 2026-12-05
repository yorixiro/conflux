import type { ChatMessage } from '../../types/domain';
import { tokenizeMemoryRecallTerms } from '../memoryRecallTerms';
import { isNaturalMemorySourceMessage } from '../memoryNaturalSourceMessage';

const SHORT_SOCIAL = /^(?:你好|您好|早安|早上好|晚安|午安|晚上好|嗨|哈喽|哈哈+|嗯+|哦+|好[的吧呀]?|谢谢|收到|hi|hello|hey|thanks|ok|good morning|good night)[\s！!。.?？~～]*$/i;
const CONTINUE = /^(?:继续|继续聊|继续说|接着|接着聊|接着做|接上|接上次|继续昨天的|继续昨天没做完的)(?:[。！!？?\s]*)$/;
const GENERIC_TERMS = new Set(['之前','刚才','当时','以前','怎么','什么','为什么','是不是','记得','继续','接着','说过','聊过','感觉','事情','东西','问题','时候','第一次','第一句','remember','what','when','before','continue','previous']);

// Prospective preference/creative questions do not, by themselves, request a
// historical episode. Keep the current conversation and stable profile available.
const HISTORICAL_REFERENCE = /记得|还记|回忆|曾经|以前|之前|当时|上次|昨天|前天|上(?:个)?月|上周|去年|那次|那天|过去|(?:最早|第一次)|原话|记录|历史|刚才|刚刚|(?:20\d{2}年)|\d{1,2}月\d{1,2}[日号]|\b(?:remember|previously|yesterday|last (?:week|month|year|time)|used to)\b/i;
const OPEN_PREFERENCE = /(?:你|您)(?:现在|自己|更|最|比较|会|还|到底|究竟|其实|本人|平时|真正|是|想|希望|喜欢|愿意|要|想要|觉得|认为|想象|打算|怎么|如何|想做|想写|想选|想看|想听|想用|的|会不会|能不能|想不想|要不要|更想|想要的|更喜欢){0,8}(?:什么样|哪种|哪一款|哪类|什么颜色|什么风格|什么类型|什么样式|什么形式|怎么设计|怎么安排|怎么写|怎么做|怎么想)|(?:你|您)(?:最|更|比较)?(?:喜欢|想要|想|希望|愿意|要)(?:什么|哪[个种类]|怎样)|\b(?:what kind of .{1,100} (?:would|do) you (?:like|want|prefer)|what (?:would|do) you (?:like|want|prefer))\b/i;
export function isProspectivePreferenceQuestion(text: string) {
  return !HISTORICAL_REFERENCE.test(text) && OPEN_PREFERENCE.test(text);
}

export function isCrossWindowContinuation(text: string) { return CONTINUE.test(text.trim()); }

export function recallTerms(text: string) {
  return tokenizeMemoryRecallTerms(text).filter(term => !GENERIC_TERMS.has(term));
}

export function resolveAutomaticRecallQuery(messages: ChatMessage[]) {
  const natural = messages.filter(isNaturalMemorySourceMessage);
  const latest = [...natural].reverse().find(message => message.role === 'user');
  const text = latest?.content.trim() ?? '';
  if (!text || SHORT_SOCIAL.test(text) || isProspectivePreferenceQuestion(text)) return '';
  if (isCrossWindowContinuation(text)) {
    const previousMessages = natural.slice(0, natural.indexOf(latest!)).filter(message => message.role === 'user');
    const previous = previousMessages[previousMessages.length - 1];
    return previous && !SHORT_SOCIAL.test(previous.content.trim()) && !isProspectivePreferenceQuestion(previous.content) ? previous.content.trim() : '';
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
