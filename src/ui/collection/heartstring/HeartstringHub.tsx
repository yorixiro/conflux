import { useMemo, useState, type ReactNode } from 'react';
import { usePersonaStore } from '../../../stores/personaStore';
import { ArchiveAlbumShelf } from '../album/ArchiveAlbumShelf';
import { RoomAutomationSettings } from '../../app-shell/RoomAutomationSettings';
import { HeartstringDiary } from './HeartstringDiary';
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
const pendingSections: HeartstringSection[] = ['letters', 'reading'];

export function HeartstringHub({ selectedRoleId, roleSelect }: { selectedRoleId: string | null; roleSelect?: ReactNode }) {
  const { open: memoryOpen, enter: enterMemory } = useMemoryGalaxy();
  const [active, setActive] = useState<HeartstringSection>(memoryOpen ? 'memory' : 'album');
  const personas = usePersonaStore((state) => state.personas);
  const persona = personas.find((item) => item.id === selectedRoleId);
  const memories = useMemo(() => persona ? buildMemoryStars(persona).slice(1) : [], [persona]);
  return (
    <div className="heartstring-hub">
      <div className="conflux-section-bar">
      <nav className="heartstring-sections" aria-label="心弦内容" role="tablist">
        {sections.map((section) => (
          <button key={section.id} type="button" role="tab" id={`heartstring-tab-${section.id}`}
            aria-controls={`heartstring-panel-${section.id}`} aria-selected={active === section.id}
            className={active === section.id ? 'is-active' : ''} onClick={() => setActive(section.id)}>
            {section.label}
          </button>
        ))}
      </nav>
      {roleSelect}
      </div>
      <section className="heartstring-content" role="tabpanel" id={`heartstring-panel-${active}`} aria-labelledby={`heartstring-tab-${active}`}>
        {active === 'album' && <ArchiveAlbumShelf key={persona?.id ?? "self"} searchTerm="" selectedRoleId={persona?.id ?? null} />}
        {(active === 'memory' || active === 'awakening') && (
          <div className="heartstring-simple-page">
            {persona ? (
              <>
                {active === 'memory' && <header className="heartstring-simple-page__heading">
                  <button type="button" className="heartstring-sky-entry" data-enter-memory onClick={enterMemory}>星海</button>
                </header>}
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
            ) : <p>请在顶部选择一个 AI 角色。</p>}
          </div>
        )}
        {active === 'diary' && <HeartstringDiary />}
        {pendingSections.includes(active) && (
          <div className="heartstring-simple-page heartstring-simple-page--empty">
            <p>功能待接入</p>
          </div>
        )}
      </section>
    </div>
  );
}
