import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('independent Heartstring layout', () => {
  it('does not mount the archive inside the legacy collection shelf rail', () => {
    const source = readFileSync(new URL('../../worlds/CollectionWorld.tsx', import.meta.url), 'utf8');
    expect(source).toContain('className="heartstring-page-scroll"');
    expect(source).not.toContain('collection-shelf-page--album');
    expect(source.match(/<HeartstringHub\b/g)).toHaveLength(1);
  });
  it('owns its navigation without the old shared section bar', () => {
    const source = readFileSync(new URL('./HeartstringHub.tsx', import.meta.url), 'utf8');
    const css = readFileSync(new URL('./heartstring.css', import.meta.url), 'utf8');
    expect(source).toContain('className="heartstring-navigation"');
    expect(source).not.toContain('conflux-section-bar');
    expect(css).not.toContain('.conflux-section-bar');
    expect(css.match(/\.heartstring-navigation\s*\{[^}]*\}/)?.[0]).not.toContain('border');
    expect(source).toContain('{roleSelect}');
  });
  it('registers the independent page in the scroll contract', () => {
    const css = readFileSync(new URL('../../../styles/scroll-contract.css', import.meta.url), 'utf8');
    expect(css).toContain('.heartstring-page-scroll,');
  });
});
