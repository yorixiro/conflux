import { createUid } from '../engines/id';
import { kvGet, kvKeysWithPrefix, kvSet, withExclusiveKvWriteGate } from '../infrastructure/persistence';

export type DiaryEntry = {
  id: string;
  title: string;
  body: string;
  createdAt: number;
  updatedAt: number;
};

const DIARY_PREFIX = 'conflux-diary-v1:';

export async function listDiaryEntries(): Promise<DiaryEntry[]> {
  const keys = await kvKeysWithPrefix(DIARY_PREFIX);
  const entries = await Promise.all(keys.map((key) => kvGet<DiaryEntry>(key)));
  return entries.filter((entry): entry is DiaryEntry => entry !== null)
    .sort((left, right) => right.createdAt - left.createdAt || right.id.localeCompare(left.id));
}

export async function saveDiaryEntry(draft: Pick<DiaryEntry, 'title' | 'body'> & { id?: string }): Promise<DiaryEntry> {
  const { body } = draft;
  if (!body.trim()) throw new Error('请先写下日记正文。');

  return await withExclusiveKvWriteGate(async (gateToken) => {
    const id = draft.id ?? createUid('diary');
    const key = DIARY_PREFIX + id;
    const previous = draft.id ? await kvGet<DiaryEntry>(key) : null;
    if (draft.id && !previous) throw new Error('找不到这篇日记。请重新打开日记页。');
    const now = Date.now();
    const entry = {
      id,
      title: draft.title.trim() || Array.from(body.trim()).slice(0, 12).join(''),
      body,
      createdAt: previous?.createdAt ?? now,
      updatedAt: previous ? Math.max(now, previous.updatedAt + 1) : now
    };
    await kvSet(key, entry, { gateToken });
    return entry;
  });
}
