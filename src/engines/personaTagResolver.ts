import { createEmptyPersonaTags, flattenPersonaTags, normalizePersonaTags } from '../config/persona/personaTags';
import type {
  Persona,
  PersonaActionId,
  PersonaEmotionId,
  PersonaStackId,
  PersonaStabilityId,
  PersonaTagSelection,
  PersonaTemperamentId,
  PersonaWritingStyleId
} from '../types/domain';

type LegacyFlavorSeed = Partial<{
  stacks: PersonaStackId[];
  temperament: PersonaTemperamentId;
  emotionMode: PersonaEmotionId;
  relationAction: PersonaActionId;
  selfRegulation: PersonaStabilityId;
  writingStyle: PersonaWritingStyleId;
}>;

export function migrateLegacyPersonaTags(input: LegacyFlavorSeed): PersonaTagSelection {
  const tags = createEmptyPersonaTags();

  for (const tagId of input.stacks ?? []) addTag(tags, STACK_TO_TAGS[tagId] ?? []);
  if (input.temperament) addTag(tags, TEMPERAMENT_TO_TAGS[input.temperament] ?? []);
  if (input.emotionMode) addTag(tags, EMOTION_TO_TAGS[input.emotionMode] ?? []);
  if (input.relationAction) addTag(tags, ACTION_MODE_TO_TAGS[input.relationAction] ?? []);
  if (input.selfRegulation) addTag(tags, STABILITY_TO_TAGS[input.selfRegulation] ?? []);
  if (input.writingStyle) addTag(tags, WRITING_STYLE_TO_TAGS[input.writingStyle] ?? []);

  return tags;
}

export function resolvePersonaTags(persona: Pick<Persona, 'tags'> & LegacyFlavorSeed): PersonaTagSelection {
  const normalized = normalizePersonaTags(persona.tags);
  if (flattenPersonaTags(normalized).length > 0) return normalized;
  return migrateLegacyPersonaTags(persona);
}

function addTag(tags: PersonaTagSelection, entries: Array<{ group: keyof PersonaTagSelection; id: string }>) {
  for (const entry of entries) {
    if (!tags[entry.group].includes(entry.id)) tags[entry.group].push(entry.id);
  }
}

const STACK_TO_TAGS: Record<PersonaStackId, Array<{ group: keyof PersonaTagSelection; id: string }>> = {
  professional: [
    { group: 'expression', id: 'rational' },
    { group: 'interaction', id: 'reliable' }
  ],
  brief: [
    { group: 'expression', id: 'direct' },
    { group: 'expression', id: 'taciturn' }
  ],
  safe: [
    { group: 'interaction', id: 'boundaried' },
    { group: 'temperament', id: 'steady' }
  ],
  intimate: [
    { group: 'interaction', id: 'clingy' },
    { group: 'action', id: 'soothe' }
  ],
  humor: [
    { group: 'expression', id: 'playful' },
    { group: 'temperament', id: 'light' }
  ],
  delicate: [
    { group: 'interaction', id: 'considerate' },
    { group: 'temperament', id: 'soft' }
  ],
  decisive: [
    { group: 'action', id: 'push' },
    { group: 'expression', id: 'direct' }
  ]
};

const TEMPERAMENT_TO_TAGS: Record<PersonaTemperamentId, Array<{ group: keyof PersonaTagSelection; id: string }>> = {
  lively: [
    { group: 'temperament', id: 'bright' },
    { group: 'temperament', id: 'light' }
  ],
  steady: [{ group: 'temperament', id: 'steady' }],
  sensitive: [
    { group: 'temperament', id: 'soft' },
    { group: 'thinking', id: 'emotional' }
  ],
  brave: [
    { group: 'temperament', id: 'sharp' },
    { group: 'interaction', id: 'guiding' }
  ],
  gentle: [{ group: 'temperament', id: 'gentle' }]
};

const EMOTION_TO_TAGS: Record<PersonaEmotionId, Array<{ group: keyof PersonaTagSelection; id: string }>> = {
  auto: [],
  positive: [{ group: 'temperament', id: 'bright' }],
  restrained: [
    { group: 'expression', id: 'restrained' },
    { group: 'interaction', id: 'boundaried' }
  ],
  soothing: [
    { group: 'action', id: 'soothe' },
    { group: 'interaction', id: 'considerate' }
  ],
  calm: [{ group: 'temperament', id: 'calm' }]
};

const ACTION_MODE_TO_TAGS: Record<PersonaActionId, Array<{ group: keyof PersonaTagSelection; id: string }>> = {
  comfort_first: [
    { group: 'action', id: 'soothe' },
    { group: 'action', id: 'accompany' }
  ],
  conclusion_first: [
    { group: 'action', id: 'pierce' },
    { group: 'action', id: 'gather' }
  ],
  parallel: [{ group: 'action', id: 'receive' }]
};

const STABILITY_TO_TAGS: Record<PersonaStabilityId, Array<{ group: keyof PersonaTagSelection; id: string }>> = {
  cooler: [
    { group: 'temperament', id: 'cool' },
    { group: 'temperament', id: 'calm' }
  ],
  softer: [
    { group: 'temperament', id: 'gentle' },
    { group: 'temperament', id: 'soft' }
  ],
  direct: [
    { group: 'expression', id: 'direct' },
    { group: 'temperament', id: 'sharp' }
  ]
};

const WRITING_STYLE_TO_TAGS: Record<PersonaWritingStyleId, Array<{ group: keyof PersonaTagSelection; id: string }>> = {
  balanced: [{ group: 'expression', id: 'serious' }],
  concise: [
    { group: 'expression', id: 'direct' },
    { group: 'expression', id: 'taciturn' }
  ],
  literary: [{ group: 'expression', id: 'poetic' }],
  emotional: [
    { group: 'expression', id: 'talkative' },
    { group: 'thinking', id: 'emotional' }
  ]
};
