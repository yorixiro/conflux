import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { imageMimeFromFileName, isImageFile, saveImageAssetCard } from '../../../app/collection/imageAssetImport';
import { resolveOwnerCollaboratorId } from '../../../engines/collectionOwnership';
import { canUseNativePhotoLibraryPicker, pickNativePhotoLibraryFiles } from '../../../native/imagePickerFiles';
import { useChatStore } from '../../../stores/chatStore';
import { useCollectionStore } from '../../../stores/collectionStore';
import { usePersonaStore } from '../../../stores/personaStore';
import { ImageAssetPreview } from '../images/ImageAssetPreview';
import type { ImageAssetCard } from '../../../types/domain';
import { Icon } from '../../Icon';
import { useAssetObjectUrl } from '../../useAssetObjectUrl';
import './archive-library.css';

type OwnerId = 'self' | string;

export function ArchiveAlbumShelf({ searchTerm: initialSearchTerm }: { searchTerm: string }) {
  const [searchTerm, setSearchTerm] = useState(initialSearchTerm);
  const [searchOpen, setSearchOpen] = useState(false);
  const personas = usePersonaStore((state) => state.personas);
  const conversations = useChatStore((state) => state.conversations);
  const imageCards = useCollectionStore((state) => state.imageCards);
  const createImageCardFromAsset = useCollectionStore((state) => state.createImageCardFromAsset);
  const updateImageCard = useCollectionStore((state) => state.updateImageCard);
  const [ownerId, setOwnerId] = useState<OwnerId>('self');
  const [previewCardId, setPreviewCardId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ error: boolean; text: string } | null>(null);
  const [visibleCount, setVisibleCount] = useState(48);
  const fileInput = useRef<HTMLInputElement | null>(null);

  const counts = useMemo(() => {
    const byOwner = new Map<string, number>();
    for (const card of imageCards) {
      const id = resolveOwnerCollaboratorId(card, conversations) ?? 'self';
      byOwner.set(id, (byOwner.get(id) ?? 0) + 1);
    }
    return byOwner;
  }, [imageCards, conversations]);
  const cards = useMemo(() => {
    const query = searchTerm.trim().toLocaleLowerCase();
    return imageCards
      .filter((card) => (resolveOwnerCollaboratorId(card, conversations) ?? 'self') === ownerId)
      .filter((card) => !query || [card.title, ...card.tags].some((part) => part.toLocaleLowerCase().includes(query)))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [imageCards, conversations, ownerId, searchTerm]);
  const activePreviewIndex = previewCardId ? cards.findIndex((card) => card.id === previewCardId) : -1;
  const ownerName = ownerId === 'self' ? '我的收藏' : (personas.find((persona) => persona.id === ownerId)?.name ?? '角色收藏');

  useEffect(() => {
    if (ownerId !== 'self' && !personas.some((persona) => persona.id === ownerId)) {
      setOwnerId('self');
      setPreviewCardId(null);
    }
  }, [ownerId, personas]);

  const switchOwner = (id: OwnerId) => {
    if (busy || id === ownerId) return;
    setOwnerId(id);
    setVisibleCount(48);
    setPreviewCardId(null);
    setStatus(null);
  };
  const importFiles = async (files: File[]) => {
    if (busy || !files.length) return;
    const imageFiles = files.filter(isImageFile);
    if (!imageFiles.length) {
      setStatus({ error: true, text: '请选择图片文件。' });
      return;
    }
    const destination = ownerId === 'self' ? undefined : ownerId;
    setBusy(true);
    setStatus(null);
    let saved = 0;
    try {
      for (const file of imageFiles) {
        const mimeType = file.type.startsWith('image/') ? file.type : imageMimeFromFileName(file.name);
        if (!mimeType) continue;
        const result = await saveImageAssetCard({
          blob: file,
          fileName: file.name,
          mimeType,
          source: 'manual',
          ownerCollaboratorId: destination,
          createImageCardFromAsset
        });
        if (result) saved += 1;
      }
      setStatus({ error: false, text: `已收入 ${ownerId === 'self' ? '我的' : ownerName}收藏区：${saved} 张。` });
    } catch (error) {
      setStatus({ error: true, text: `保存失败，已成功收入 ${saved} 张：${error instanceof Error ? error.message : '未知错误'}` });
    } finally {
      setBusy(false);
    }
  };
  const chooseFiles = async () => {
    if (busy) return;
    if (canUseNativePhotoLibraryPicker()) {
      try {
        await importFiles(await pickNativePhotoLibraryFiles());
      } catch (error) {
        setStatus({ error: true, text: error instanceof Error ? error.message : '未能打开相册。' });
      }
      return;
    }
    fileInput.current?.click();
  };
  const handleInput = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = '';
    void importFiles(files);
  };
  const handleDrop = (event: DragEvent<HTMLElement>) => {
    if (!event.dataTransfer.files.length) return;
    event.preventDefault();
    void importFiles(Array.from(event.dataTransfer.files));
  };

  return (
    <section className="archive-library" onDragOver={(event) => {
      if (event.dataTransfer.types.includes('Files')) event.preventDefault();
    }} onDrop={handleDrop}>
      <header className="archive-library__toolbar">
        <label className="archive-library__owner">
          <select aria-label="收藏归属" value={ownerId} disabled={busy} onChange={(event) => switchOwner(event.target.value)}>
            <option value="self">自己（{counts.get('self') ?? 0}）</option>
            {personas.map((persona) => (
              <option key={persona.id} value={persona.id}>{persona.name}（{counts.get(persona.id) ?? 0}）</option>
            ))}
          </select>
        </label>
        <span className="archive-library__count">{cards.length} 张照片</span>
        <button type="button" className="archive-library__action" aria-label="搜索照片" aria-expanded={searchOpen} onClick={() => { if (searchOpen) setSearchTerm(''); setSearchOpen(!searchOpen); }}>
          <Icon name="search" size={20} />
        </button>
        <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={handleInput} />
        <button type="button" className="archive-library__action" aria-label="导入照片" title="导入照片" disabled={busy} onClick={() => void chooseFiles()}>
          <Icon name="plus" size={20} />
        </button>
      </header>
      {searchOpen && <input className="archive-library__search" type="search" autoFocus placeholder="搜索收藏照片" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} />}
      {status && <p className="archive-library__status" role="status">{status.text}</p>}
      {cards.length ? (
        <div className="archive-library__grid">
          {cards.slice(0, visibleCount).map((card) => (
            <LibraryPhoto key={card.id} card={card} onOpen={() => setPreviewCardId(card.id)} />
          ))}
        </div>
      ) : (
        <p className="archive-library__empty">{searchTerm.trim() ? '没有找到匹配的照片。' : '还没有收藏照片。'}</p>
      )}
      {visibleCount < cards.length && (
        <button type="button" className="archive-library__more" onClick={() => setVisibleCount((count) => count + 48)}>查看更多</button>
      )}
      {activePreviewIndex >= 0 && (
        <ImageAssetPreview
          cards={cards}
          activeIndex={activePreviewIndex}
          onChangeCard={(next) => setPreviewCardId(cards[next]?.id ?? null)}
          onClose={() => setPreviewCardId(null)}
          onSharePublished={(cardId, patch) => updateImageCard(cardId, patch)}
        />
      )}
    </section>
  );
}

function LibraryPhoto({ card, onOpen }: { card: ImageAssetCard; onOpen: () => void }) {
  const url = useAssetObjectUrl(card.assetId, true);
  const label = card.title || '收藏照片';
  return (
    <button type="button" className="archive-library__photo" aria-label={label} onClick={onOpen}>
      {url ? <img src={url} alt={label} loading="lazy" decoding="async" /> : <span>照片</span>}
    </button>
  );
}
