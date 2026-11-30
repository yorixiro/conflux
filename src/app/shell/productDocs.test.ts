import { describe, expect, it } from 'vitest';
import {
  formatProductDocAsMarkdown,
  formatProductDocIndexAsMarkdown,
  getProductDoc,
  getProductDocs,
  readProductDocByTopic
} from './productDocs';

describe('productDocs', () => {
  it('keeps four localized documents and stable IDs', () => {
    for (const language of ['zh-CN', 'en-US'] as const) {
      expect(getProductDocs(language).map((doc) => doc.id)).toEqual([
        'user-guide', 'ai-guide', 'backup-migration', 'privacy'
      ]);
      expect(getProductDoc('ai-guide', language).sections).toHaveLength(11);
    }
    expect(getProductDoc('user-guide').title).toBe('Conflux 使用指南');
    expect(getProductDoc('user-guide', 'en-US').title).toBe('Conflux User Guide');
  });

  it('returns the index by default, the full text on request, and relevant sections by topic', () => {
    const doc = getProductDoc('ai-guide');
    const full = formatProductDocAsMarkdown(doc);
    const index = formatProductDocIndexAsMarkdown(doc);
    expect(index.length).toBeLessThan(full.length);
    expect(readProductDocByTopic(doc).detailText).toBe(index);
    expect(readProductDocByTopic(doc, '全文').detailText).toBe(full);
    expect(readProductDocByTopic(doc, '不存在的小章节').detailText).toBe(index);
    const persistence = readProductDocByTopic(doc, '持久化写法').detailText;
    expect(persistence).toContain('window.PolarisRoom');
    expect(persistence).toContain('loadState / saveState');
    expect(persistence).not.toContain('## 文档定位');
    expect(readProductDocByTopic(doc, '主题美化选区').detailText).toContain('主题 CSS 只能改头像外框');
    expect(full).not.toContain('chat-user-avatar-frame');
  });

  it('provides corresponding English topics without relying on Chinese fallback', () => {
    const doc = getProductDoc('ai-guide', 'en-US');
    const full = formatProductDocAsMarkdown(doc, 'en-US');
    expect(readProductDocByTopic(doc, 'full', 'en-US').detailText).toBe(full);
    expect(readProductDocByTopic(doc, 'preview state', 'en-US').detailText).toContain('saveState');
    expect(readProductDocByTopic(doc, 'theme beautification selectors', 'en-US').detailText).toContain('not uploaded image pixels');
    expect(full).not.toContain('## 文档定位');
  });

  it('retains backup replacement warnings and external-data disclosure', () => {
    expect(formatProductDocAsMarkdown(getProductDoc('backup-migration'))).toContain('替换当前数据');
    expect(formatProductDocAsMarkdown(getProductDoc('privacy'))).toContain('外部服务');
    expect(formatProductDocAsMarkdown(getProductDoc('backup-migration', 'en-US'), 'en-US')).toContain('replace data by domain');
    expect(formatProductDocAsMarkdown(getProductDoc('privacy', 'en-US'), 'en-US')).toContain('configured external services');
  });
});
