import { useRef, useState } from 'react';
import { api, type NbAttachment } from './api';

export const MAX_ATTACHMENTS = 8;

export type PendingAttachment =
  | { localId: string; kind: 'image'; dataUrl: string; caption: string }
  | { localId: string; kind: 'link'; url: string; caption: string };

export async function fileToDataUrl(file: File): Promise<string> {
  if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
    throw new Error('JPEG, PNG veya WebP yükle');
  }
  if (file.size > 2.4 * 1024 * 1024) {
    throw new Error('dosya 2.5MB altında olmalı');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('okunamadı'));
    reader.readAsDataURL(file);
  });
}

export async function uploadPending(
  entryId: number,
  items: PendingAttachment[],
): Promise<NbAttachment[]> {
  const out: NbAttachment[] = [];
  for (const item of items) {
    if (item.kind === 'image') {
      out.push(await api.addAttachment(entryId, {
        kind: 'image',
        image: item.dataUrl,
        caption: item.caption.trim() || undefined,
      }));
    } else {
      out.push(await api.addAttachment(entryId, {
        kind: 'link',
        url: item.url.trim(),
        caption: item.caption.trim() || undefined,
      }));
    }
  }
  return out;
}

function newId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function hostLabel(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

type Props = {
  items: PendingAttachment[];
  onChange: (items: PendingAttachment[]) => void;
  existingCount?: number;
  onInsertRef?: (n: number) => void;
  onFlash?: (msg: string) => void;
};

export default function AttachmentComposer({
  items,
  onChange,
  existingCount = 0,
  onInsertRef,
  onFlash,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [linkUrl, setLinkUrl] = useState('');
  const [caption, setCaption] = useState('');
  const total = existingCount + items.length;
  const full = total >= MAX_ATTACHMENTS;

  const addImage = async (file: File) => {
    if (full) {
      onFlash?.(`en fazla ${MAX_ATTACHMENTS} ek`);
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      onChange([...items, { localId: newId(), kind: 'image', dataUrl, caption: caption.trim() }]);
      setCaption('');
    } catch (err: any) {
      onFlash?.(err.message || 'yüklenemedi');
    }
  };

  const addLink = () => {
    if (full) {
      onFlash?.(`en fazla ${MAX_ATTACHMENTS} ek`);
      return;
    }
    const url = linkUrl.trim();
    if (!/^https?:\/\//i.test(url) || url.length > 500) {
      onFlash?.('geçerli bir http(s) bağlantısı gir');
      return;
    }
    onChange([...items, { localId: newId(), kind: 'link', url, caption: caption.trim() }]);
    setLinkUrl('');
    setCaption('');
  };

  return (
    <div className="nb-att-compose">
      <p className="text-[11px] text-metu-gray mb-2">
        resim veya bağlantı alta eklenir. yazıda <code>(ek: 1)</code> ile ona zıpla — araç çubuğundaki ek veya “metne” ile koyulur.
      </p>
      <div className="flex flex-wrap items-center gap-3 text-[12px] text-metu-gray mb-2">
        <span>ekler {total}/{MAX_ATTACHMENTS}</span>
        <button
          type="button"
          disabled={full}
          className="hover:text-metu-red disabled:opacity-40"
          onClick={() => fileRef.current?.click()}
        >
          resim
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void addImage(file);
            e.target.value = '';
          }}
        />
      </div>
      <div className="flex flex-wrap gap-2 mb-2">
        <input
          value={linkUrl}
          onChange={(e) => setLinkUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addLink();
            }
          }}
          placeholder="https:// bağlantı ekle"
          className="nb-input flex-1 min-w-[12rem] py-1.5 text-[12px]"
        />
        <input
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (linkUrl.trim()) addLink();
            }
          }}
          placeholder="not (isteğe bağlı)"
          className="nb-input w-40 py-1.5 text-[12px]"
          maxLength={255}
        />
        <button type="button" disabled={full || !linkUrl.trim()} onClick={addLink} className="text-[12px] text-metu-red hover:underline disabled:opacity-40">
          bağla
        </button>
      </div>
      {items.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {items.map((item, i) => {
            const n = existingCount + i + 1;
            return (
              <li key={item.localId} className="nb-att-chip">
                {item.kind === 'image' ? (
                  <img src={item.dataUrl} alt="" className="nb-att-thumb" />
                ) : (
                  <span className="nb-att-linkbox">{hostLabel(item.url)}</span>
                )}
                <span className="nb-att-n">{n}</span>
                <div className="flex gap-2 mt-1 text-[11px]">
                  {onInsertRef && (
                    <button type="button" className="hover:text-metu-red" onClick={() => onInsertRef(n)}>
                      metne
                    </button>
                  )}
                  <button
                    type="button"
                    className="hover:text-metu-red"
                    onClick={() => onChange(items.filter((x) => x.localId !== item.localId))}
                  >
                    çıkar
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
