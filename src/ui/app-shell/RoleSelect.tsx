import type { Persona } from '../../types/domain';

type RoleSelectProps = {
  personas: Pick<Persona, 'id' | 'name'>[];
  value: string | null;
  emptyLabel: string;
  allowEmpty?: boolean;
  onChange: (id: string | null) => void;
};

export function RoleSelect({ personas, value, emptyLabel, allowEmpty = false, onChange }: RoleSelectProps) {
  const selected = personas.some((persona) => persona.id === value) ? value ?? '' : '';
  return (
    <label className="conflux-role-select">
      <select id="conflux-page-role" aria-label="切换 AI" value={selected}
        onChange={(event) => onChange(event.target.value || null)}>
        <option value="" disabled={!allowEmpty}>{emptyLabel}</option>
        {personas.map((persona) => <option key={persona.id} value={persona.id}>{persona.name}</option>)}
      </select>
    </label>
  );
}
