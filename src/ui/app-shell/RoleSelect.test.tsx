import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RoleSelect } from './RoleSelect';

const personas = [{ id: 'a', name: 'AI A' }, { id: 'b', name: 'AI B' }];

describe('shared role selector', () => {
  it('displays the selected role and lets a collection show all roles', () => {
    const html = renderToStaticMarkup(<RoleSelect personas={personas} value="b" emptyLabel="全部角色" allowEmpty onChange={() => {}} />);
    expect(html.match(/<select\b/g)).toHaveLength(1);
    expect(html).toContain('<option value="b" selected="">AI B</option>');
    expect(html).toContain('<option value="">全部角色</option>');
  });

  it('does not invent a role when a saved selection no longer exists', () => {
    const html = renderToStaticMarkup(<RoleSelect id="memory-role" personas={personas} value="missing" emptyLabel="选择 AI" onChange={() => {}} />);
    expect(html).toContain('id="memory-role"');
    expect(html).toMatch(/<option\b[^>]*value=""[^>]*selected=""[^>]*>选择 AI<\/option>/);
  });
});
