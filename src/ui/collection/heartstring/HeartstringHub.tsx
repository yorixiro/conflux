import { useMemo, useState } from 'react';
import { usePersonaStore } from '../../../stores/personaStore';
import { ArchiveAlbumShelf } from '../album/ArchiveAlbumShelf';
import { RoomAutomationSettings } from '../../app-shell/RoomAutomationSettings';
import { buildMemoryStars, MEMORY_STAR_META } from './heartstringMemoryModel';
import { useMemoryGalaxy } from './MemoryGalaxyFullscreen';
import './heartstring.css';

const sections = [
  { id: 'diary', label: '日记' },
  { id: 'awakening', label: '自唤醒' },
  { id: 'letters', label: '信件' },
  { id: 'album', label: '收藏区' },
  { id: 'reading', label: '共读' },
  { id: 'memory', label: '记忆图谱' }
] as const;
type HeartstringSection = typeof sections[number]['id'];

export function HeartstringHub({ searchTerm }: { searchTerm: string }) {
  const { open: memoryOpen, enter: enterMemory } = useMemoryGalaxy();
  const [active, setActive] = useState<HeartstringSection>(memoryOpen ? 'memory' : 'album');
  const personas = usePersonaStore((state) => state.personas);
  const activeCollaboratorId = usePersonaStore((state) => state.activeCollaboratorId);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const persona = personas.find((item) => item.id === (chosenId ?? activeCollaboratorId)) ?? personas[0];
  const memories = useMemo(() => persona ? buildMemoryStars(persona).slice(1) : [], [persona]);
  const title = sections.find((section) => section.id === active)?.label;
  return (
    <div className="heartstring-hub">
      <header className="heartstring-header"><h2>心弦</h2></header>
      <nav className="heartstring-sections" aria-label="心弦内容" role="tablist">
        {sections.map((section) => (
          <button key={section.id} type="button" role="tab" id={`heartstring-tab-${section.id}`}
            aria-controls={`heartstring-panel-${section.id}`} aria-selected={active === section.id}
            className={active === section.id ? 'is-active' : ''} onClick={() => setActive(section.id)}>
            {section.label}
          </button>
        ))}
      </nav>
      <section className="heartstring-content" role="tabpanel" id={`heartstring-panel-${active}`} aria-labelledby={`heartstring-tab-${active}`}>
        {active === 'album' && <ArchiveAlbumShelf searchTerm={searchTerm} />}
        {(active === 'memory' || active === 'awakening') && (
          <div className="heartstring-simple-page">
            <header className="heartstring-simple-page__heading">
              <h3>{title}</h3>
              {active === 'memory' && <button type="button" className="heartstring-sky-entry" data-enter-memory onClick={enterMemory}>星海</button>}
            </header>
            {persona ? (
              <>
                <label className="heartstring-persona-choice">角色
                  <select value={persona.id} onChange={(event) => setChosenId(event.target.value)}>
                    {personas.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </label>
                {active === 'awakening' ? <RoomAutomationSettings key={persona.id} collaboratorId={persona.id} /> : (
                  <div className="heartstring-memory-list">
                    {memories.length === 0 && <p>还没有保存的记忆。</p>}
                    {memories.map((memory) => (
                      <details key={memory.id}>
                        <summary><span>{memory.title}</span><small>{MEMORY_STAR_META[memory.kind].label}</small></summary>
                        <p>{memory.content || '暂无正文。'}</p>
                        {!memory.bodyLoaded && <small>当前显示资料摘要。</small>}
                      </details>
                    ))}
                  </div>
                )}
              </>
            ) : <p>还没有角色。</p>}
          </div>
        )}
        {(active === 'diary' || active === 'letters' || active === 'reading') && (
          <div className="heartstring-simple-page heartstring-simple-page--empty">
            <h3>{title}</h3><p>功能待接入</p>
          </div>
        )}
      </section>
    </div>
  );
}
