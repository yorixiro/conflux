import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('collection shelf layout ownership', () => {
  it('renders the active page directly in the stage without a legacy rail', () => {
    const source = readFileSync(new URL('../CollectionWorld.tsx', import.meta.url), 'utf8');
    const css = readFileSync(new URL('../../../styles/collection.css', import.meta.url), 'utf8');
    expect(source).not.toContain('collection-shelf-rail');
    expect(css).not.toContain('.collection-shelf-rail');
    expect(css).toMatch(/\.collection-shelf-page\s*\{[^}]*flex: 1 1 0/);
  });

  it('resets only its own workshop scroll owner', () => {
    const source = readFileSync(new URL('./CodeProjectCollectionShelfPages.tsx', import.meta.url), 'utf8');
    expect(source).toContain('pageRef.current');
    expect(source).not.toContain('document.querySelector');
    expect(source.match(/ref=\{pageRef\}/g)).toHaveLength(2);
  });
});
