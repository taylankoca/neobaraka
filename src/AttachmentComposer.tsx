import { MutableRefObject, useEffect, useRef, useState } from 'react';
import { api, type NbAttachment } from './api';
import Modal from './Modal';

export const MAX_ATTACHMENTS = 8;
export const ATTACH_MAX_BYTES = 2.4 * 1024 * 1024;
export const ATTACH_ACCEPT = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
  'text/plain',
  'application/zip',
  'application/x-zip-compressed',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
].join(',');

const EXT_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  pdf: 'application/pdf',
  txt: 'text/plain',
  zip: 'application/zip',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

export type PendingAttachment =
  | { localId: string; kind: 'image'; dataUrl: string; caption: string; name: string }
  | { localId: string; kind: 'file'; dataUrl: string; caption: string; name: string; mime: string }
  | { localId: string; kind: 'link'; url: string; caption: string };

export async function fileToDataUrl(file: File): Promise<{ dataUrl: string; mime: string }> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const mime = (file.type || EXT_MIME[ext] || '').toLowerCase();
  const allowed = new Set(Object.values(EXT_MIME));
  if (!allowed.has(mime)) {
    throw new Error('JPEG, PNG, WebP, GIF, PDF, TXT, ZIP, Word veya Excel yükle');
  }
  if (file.size > ATTACH_MAX_BYTES) {
    throw new Error('dosya 2.5MB altında olmalı');
  }
  const raw = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('okunamadı'));
    reader.readAsDataURL(file);
  });
  const comma = raw.indexOf(',');
  const b64 = comma >= 0 ? raw.slice(comma + 1) : raw;
  return { dataUrl: `data:${mime};base64,${b64}`, mime };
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
    } else if (item.kind === 'file') {
      out.push(await api.addAttachment(entryId, {
        kind: 'file',
        file: item.dataUrl,
        name: item.name,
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

export function hostLabel(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function fileLabel(name?: string | null, mime?: string | null) {
  if (name) return name;
  if (mime?.includes('pdf')) return 'PDF';
  if (mime?.startsWith('image/')) return 'resim';
  return 'dosya';
}

type Props = {
  items: PendingAttachment[];
  onChange: (items: PendingAttachment[]) => void;
  existingCount?: number;
  onInsertRef?: (n: number) => void;
  onFlash?: (msg: string) => void;
  openRef?: MutableRefObject<(() => void) | null>;
};

export default function AttachmentComposer({
  items,
  onChange,
  existingCount = 0,
  onInsertRef,
  onFlash,
  openRef,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'file' | 'link'>('file');
  const [linkUrl, setLinkUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [dragging, setDragging] = useState(false);
  const total = existingCount + items.length;
  const full = total >= MAX_ATTACHMENTS;

  useEffect(() => {
    if (!openRef) return;
    openRef.current = () => {
      setTab('file');
      setOpen(true);
    };
    return () => {
      openRef.current = null;
    };
  }, [openRef]);

  const addFile = async (file: File) => {
    if (full) {
      onFlash?.(`en fazla ${MAX_ATTACHMENTS} ek`);
      return;
    }
    try {
      const { dataUrl, mime } = await fileToDataUrl(file);
      const next: PendingAttachment = mime.startsWith('image/')
        ? { localId: newId(), kind: 'image', dataUrl, caption: caption.trim(), name: file.name }
        : { localId: newId(), kind: 'file', dataUrl, caption: caption.trim(), name: file.name, mime };
      const nextItems = [...items, next];
      onChange(nextItems);
      setCaption('');
      onInsertRef?.(existingCount + nextItems.length);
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
    const nextItems = [...items, { localId: newId(), kind: 'link' as const, url, caption: caption.trim() }];
    onChange(nextItems);
    setLinkUrl('');
    setCaption('');
    onInsertRef?.(existingCount + nextItems.length);
  };

  if (!open) return null;

  return (
    <Modal title={`ekler  ${total}/${MAX_ATTACHMENTS}`} onClose={() => setOpen(false)}>
      <p className="nb-modal-lead">
        Dosya, görsel veya harici bağlantı ekle. Entry’de <code>(ek: 1)</code> olarak görünür.
      </p>
      <div className="nb-tabs">
        <button type="button" className={tab === 'file' ? 'is-on' : ''} onClick={() => setTab('file')}>
          dosya
        </button>
        <button type="button" className={tab === 'link' ? 'is-on' : ''} onClick={() => setTab('link')}>
          bağlantı
        </button>
      </div>

      {tab === 'file' ? (
        <div
          className={`nb-drop ${dragging ? 'is-on' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void addFile(file);
          }}
        >
          <p className="mb-2">dosyayı buraya bırak veya</p>
          <button
            type="button"
            disabled={full}
            className="nb-link disabled:opacity-40"
            onClick={() => fileRef.current?.click()}
          >
            bilgisayardan seç
          </button>
          <p className="text-[11px] text-metu-gray mt-2">JPEG, PNG, WebP, GIF, PDF, TXT, ZIP, Word, Excel · 2.5MB</p>
          <label className="nb-field mt-3">
            <span>not (isteğe bağlı)</span>
            <input
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="nb-input"
              maxLength={255}
              placeholder="kısa açıklama"
            />
          </label>
          <input
            ref={fileRef}
            type="file"
            accept={ATTACH_ACCEPT}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void addFile(file);
              e.target.value = '';
            }}
          />
        </div>
      ) : (
        <div>
          <label className="nb-field">
            <span>adres</span>
            <input
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addLink();
                }
              }}
              placeholder="https://…"
              className="nb-input"
            />
          </label>
          <label className="nb-field">
            <span>not (isteğe bağlı)</span>
            <input
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="kısa açıklama"
              className="nb-input"
              maxLength={255}
            />
          </label>
          <button
            type="button"
            disabled={full || !linkUrl.trim()}
            className="nb-btn w-full mt-1"
            onClick={addLink}
          >
            ekle
          </button>
        </div>
      )}

      {items.length > 0 && (
        <ul className="nb-att-pending">
          {items.map((item, i) => {
            const n = existingCount + i + 1;
            return (
              <li key={item.localId} className="nb-att-chip">
                {item.kind === 'image' ? (
                  <img src={item.dataUrl} alt="" className="nb-att-thumb" />
                ) : (
                  <span className="nb-att-linkbox">
                    {item.kind === 'link' ? hostLabel(item.url) : fileLabel(item.name, item.mime)}
                  </span>
                )}
                <span className="nb-att-n">ek {n}</span>
                <div className="flex gap-2 mt-1 text-[11px]">
                  {onInsertRef && (
                    <button type="button" className="hover:text-metu-red" onClick={() => onInsertRef(n)}>
                      metne koy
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

      <div className="nb-modal-actions">
        <button type="button" className="nb-btn w-full" onClick={() => setOpen(false)}>
          tamam
        </button>
      </div>
    </Modal>
  );
}
