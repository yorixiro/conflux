import { useEffect, useRef, useState, type FormEvent } from 'react';
import { listDiaryEntries, saveDiaryEntry, type DiaryEntry } from '../../../stores/diaryPersistence';
import './heartstringDiary.css';

type DiaryDraft = Pick<DiaryEntry, 'title' | 'body'> & { id?: string };

const date = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' });
const dateTime = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' });

function DiaryReader({ entry, close, edit }: { entry: DiaryEntry; close: () => void; edit: () => void }) {
  const readerRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = readerRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog ref={readerRef} className="diary-reader" aria-labelledby="diary-reader-title" onClose={close}>
      <header className="book-hero-head">
        <h3 id="diary-reader-title">{entry.title}</h3>
        <button className="dbtn" type="button" onClick={() => readerRef.current?.close()}>关闭</button>
      </header>
      <p className="diary-reader-dates">
        <span>创建于 <time dateTime={new Date(entry.createdAt).toISOString()}>{dateTime.format(entry.createdAt)}</time></span>
        <span>更新于 <time dateTime={new Date(entry.updatedAt).toISOString()}>{dateTime.format(entry.updatedAt)}</time></span>
      </p>
      <p className="diary-reader-body">{entry.body}</p>
      <button className="dbtn gold" type="button" onClick={edit}>继续编辑</button>
    </dialog>
  );
}

function DiaryArchive({ entries, readError, retry, isEditing, open }: {
  entries: DiaryEntry[] | null; readError: boolean; retry: () => void; isEditing: boolean; open: (entry: DiaryEntry) => void;
}) {
  return (
    <section className="diary-timeline" aria-label="日记归档">
      <header className="arch-header-bar"><span>ARCHIVE // LOGS</span>{entries && <span>{entries.length} 篇</span>}</header>
      {readError ? (
        <p className="diary-message" role="alert">日记读取失败。{' '}
          <button className="dbtn" type="button" onClick={retry}>重试</button>
        </p>
      ) : entries === null ? (
        <p className="diary-message" role="status">正在读取日记…</p>
      ) : entries.length === 0 ? (
        <p className="diary-message">还没有日记。</p>
      ) : entries.map((entry) => (
        <button className="dt-item" type="button" key={entry.id} disabled={isEditing} onClick={() => open(entry)}>
          <time className="dt-rail" dateTime={new Date(entry.createdAt).toISOString()}>{date.format(entry.createdAt)}</time>
          <span className="dt-main">
            <strong className="dt-title-main">{entry.title}</strong>
            <span className="dt-snip">{entry.body}</span>
          </span>
        </button>
      ))}
    </section>
  );
}

export function HeartstringDiary() {
  const [entries, setEntries] = useState<DiaryEntry[] | null>(null);
  const [readError, setReadError] = useState(false);
  const [readAttempt, setReadAttempt] = useState(0);
  const [opened, setOpened] = useState<DiaryEntry | null>(null);
  const [draft, setDraft] = useState<DiaryDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [status, setStatus] = useState('');
  const titleRef = useRef<HTMLInputElement>(null);
  const isEditing = draft !== null;

  useEffect(() => {
    let current = true;
    void listDiaryEntries().then((items) => {
      if (current) setEntries(items);
    }).catch(() => {
      if (current) setReadError(true);
    });
    return () => { current = false; };
  }, [readAttempt]);

  useEffect(() => {
    if (isEditing) titleRef.current?.focus();
  }, [isEditing]);

  function edit(entry?: DiaryEntry) {
    setOpened(null);
    setSaveError('');
    setStatus('');
    setDraft(entry ? { id: entry.id, title: entry.title, body: entry.body } : { title: '', body: '' });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || saving) return;
    setSaving(true);
    setSaveError('');
    try {
      const entry = await saveDiaryEntry(draft);
      setEntries((items) => draft.id
        ? (items ?? []).map((item) => item.id === entry.id ? entry : item)
        : [entry, ...(items ?? [])]);
      setDraft(null);
      setStatus('日记已保存。');
    } catch (error) {
      setSaveError(error instanceof Error && error.message.startsWith('找不到这篇日记')
        ? error.message : '日记保存失败，正文已保留在编辑框，可以重试。');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="heartstring-simple-page heartstring-diary" aria-label="日记本">
      <header className="book-hero-head">
        <h3 className="diary-title">LOGBOOK</h3>
        <button className="dbtn gold" type="button" disabled={entries === null || isEditing} onClick={() => edit()}>＋ 写一篇</button>
      </header>
      {draft && (
        <form className="write-box" onSubmit={(event) => void save(event)} aria-label={draft.id ? '编辑日记' : '新建日记'}>
          <input className="w-input" ref={titleRef} aria-label="日记标题" placeholder="日记标题（如：第谷边缘的星轨）"
            value={draft.title} disabled={saving} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
          <textarea className="w-input" aria-label="日记正文" placeholder="在星河漫步的这一夜，写下今天的日记…"
            value={draft.body} disabled={saving} onChange={(event) => setDraft({ ...draft, body: event.target.value })} />
          <div className="write-bar">
            <span>{draft.body.replace(/\s/g, '').length} 字</span>
            <button className="dbtn" type="button" disabled={saving} onClick={() => setDraft(null)}>取消</button>
            <button className="dbtn gold" type="submit" disabled={saving || !draft.body.trim()}>{saving ? '保存中…' : '保存日记'}</button>
          </div>
          {saveError && <p className="diary-message" role="alert">{saveError}</p>}
        </form>
      )}
      {status && <p className="diary-message" role="status">{status}</p>}
      <DiaryArchive entries={entries} readError={readError} isEditing={isEditing} open={setOpened} retry={() => {
        setReadError(false);
        setReadAttempt((attempt) => attempt + 1);
      }} />
      {opened && <DiaryReader entry={opened} close={() => setOpened(null)} edit={() => edit(opened)} />}
    </section>
  );
}
