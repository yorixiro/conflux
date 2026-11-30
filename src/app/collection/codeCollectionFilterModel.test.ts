import { describe, expect, it } from 'vitest';
import {
  buildCodeCollaboratorOptions,
  buildCodeTagOptions,
  matchesRoomTagFilter,
  filterProjectsForRole,
  searchScopedProjects,
  UNCATEGORIZED_CODE_TAG_FILTER
} from './codeCollectionFilterModel';
import type { CodeCard, Persona } from '../../types/domain';

function makeCard(seed: Partial<CodeCard>): CodeCard {
  return {
    id: seed.id ?? 'card',
    title: seed.title ?? 'Card',
    language: seed.language ?? 'txt',
    code: seed.code ?? 'hello',
    tags: seed.tags ?? [],
    source: seed.source ?? 'manual',
    createdAt: seed.createdAt ?? 1,
    updatedAt: seed.updatedAt ?? 1,
    kind: seed.kind ?? 'card',
    ownerCollaboratorId: seed.ownerCollaboratorId
  };
}

describe('buildCodeTagOptions', () => {
  it('adds an uncategorized option when room-scoped cards miss every declared tag', () => {
    const options = buildCodeTagOptions(
      [
        makeCard({ id: 'a', tags: ['html'] }),
        makeCard({ id: 'b', tags: ['css'] })
      ],
      ['html', '纯文本']
    );

    expect(options).toEqual([
      { id: 'html', label: 'html', count: 1 },
      { id: '纯文本', label: '纯文本', count: 0 },
      { id: UNCATEGORIZED_CODE_TAG_FILTER, label: '未归类', count: 1 }
    ]);
  });
});

describe('buildCodeCollaboratorOptions', () => {
  it('groups cards by collaborator id', () => {
    const options = buildCodeCollaboratorOptions(
      [
        makeCard({ id: 'a', ownerCollaboratorId: 'lyra' }),
        makeCard({ id: 'b', ownerCollaboratorId: 'lyra' }),
        makeCard({ id: 'c', ownerCollaboratorId: 'aster' })
      ],
      [],
      [
        { id: 'lyra', name: 'Lyra' } as Persona,
        { id: 'aster', name: 'Aster' } as Persona
      ] as Persona[]
    );

    expect(options).toEqual([
      { id: 'lyra', label: 'Lyra', count: 2 },
      { id: 'aster', label: 'Aster', count: 1 }
    ]);
  });
});

describe('matchesRoomTagFilter', () => {
  it('treats the uncategorized filter as cards with no room-scoped tag hits', () => {
    expect(
      matchesRoomTagFilter(makeCard({ tags: ['css'] }), UNCATEGORIZED_CODE_TAG_FILTER, ['html', '纯文本'])
    ).toBe(true);
    expect(
      matchesRoomTagFilter(makeCard({ tags: ['html'] }), UNCATEGORIZED_CODE_TAG_FILTER, ['html', '纯文本'])
    ).toBe(false);
  });
});

describe('workspace search and role scope', () => {
  const projects = [
    { id: 'a', title: 'New project', ownerCollaboratorId: 'first' },
    { id: 'b', title: 'Aquarium', ownerCollaboratorId: 'first' },
    { id: 'c', title: 'Shared file', ownerCollaboratorId: 'second' },
    { id: 'd', title: 'Other project', ownerCollaboratorId: 'second' }
  ];
  const files = [{ projectId: 'c', filePath: 'fish.html' }];
  it('preserves the original project ownership and file scope', () => {
    expect(filterProjectsForRole(projects, files, 'first').map((p) => p.id)).toEqual(['a', 'b', 'c']);
    expect(filterProjectsForRole(projects, files, null)).toEqual(projects);
  });
  it('filters only the list by title or file path, without invalidating an active project', () => {
    const scope = filterProjectsForRole(projects, files, 'first');
    expect(searchScopedProjects(scope, files, ' FISH ').map((p) => p.id)).toEqual(['c']);
    expect(searchScopedProjects(scope, files, 'aquarium').map((p) => p.id)).toEqual(['b']);
    expect(searchScopedProjects(scope, files, 'missing')).toEqual([]);
    expect(scope.find((p) => p.id === 'a')).toEqual(projects[0]);
  });
});
