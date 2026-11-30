import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('independent Heartstring layout', () => {
  it('does not mount the archive inside the legacy collection shelf rail', () => {
    const source = readFileSync(new URL('../../worlds/CollectionWorld.tsx', import.meta.url), 'utf8');
    expect(source).toContain('className="heartstring-page-scroll"');
    expect(source).not.toContain('collection-shelf-page--album');
    expect(source.match(/<HeartstringHub\b/g)).toHaveLength(1);
    expect(source).toContain('selectedRoleId={controller.collaboratorScopeId}');
    expect(source).toContain('roleSelect={roleSelect}');
  });
  it('registers the independent page in the scroll contract', () => {
    const css = readFileSync(new URL('../../../styles/scroll-contract.css', import.meta.url), 'utf8');
    expect(css).toContain('.heartstring-page-scroll,');
  });
});
