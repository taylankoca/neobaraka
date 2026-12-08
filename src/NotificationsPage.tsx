import type { ComponentType, ReactNode } from 'react';
import {
  AtSign, BookOpen, Bell, BellOff, Eye, FolderInput, Heart, Image as ImageIcon, MessageCircle, Paperclip, Star, ThumbsDown, ThumbsUp, UserPlus,
} from 'lucide-react';
import { dayBucket, decodeText, formatDate, timeAgo, type NbNotification } from './api';

type IconType = ComponentType<{ size?: number; strokeWidth?: number }>;

type Kind = { icon: IconType; tone: string };

const KINDS: Record<string, Kind> = {
  vote: { icon: ThumbsUp, tone: 'blue' },
  fav: { icon: Star, tone: 'amber' },
  follow: { icon: UserPlus, tone: 'green' },
  mention: { icon: AtSign, tone: 'violet' },
  message: { icon: MessageCircle, tone: 'red' },
  photo_comment: { icon: ImageIcon, tone: 'pink' },
  photo_view: { icon: Eye, tone: 'gray' },
  attachment_comment: { icon: Paperclip, tone: 'pink' },
  neobook: { icon: BookOpen, tone: 'violet' },
  entry_moved: { icon: FolderInput, tone: 'amber' },
};

const BUCKETS = ['bugün', 'dün', 'bu hafta', 'daha eski'] as const;

function kindOf(n: NbNotification): Kind {
  if (n.type === 'vote' && /down/i.test(n.content || '')) return { icon: ThumbsDown, tone: 'gray' };
  return KINDS[n.type] || { icon: Heart, tone: 'gray' };
}

function describe(n: NbNotification): string {
  const raw = decodeText(n.content || '').trim().replace(/\.$/, '');
  switch (n.type) {
    case 'vote':
      return /down/i.test(raw) ? 'entry’ni beğenmedi' : 'entry’ni beğendi';
    case 'fav':
      return 'entry’ni favorilere ekledi';
    case 'follow':
      return 'seni takip etmeye başladı';
    case 'mention':
      return raw || 'senden bahsetti';
    case 'message':
      return raw || 'sana mesaj gönderdi';
    case 'neobook':
      return raw || 'neoprofile sayfana yorum yazdı';
    case 'entry_moved':
      return raw || 'entry’n başka başlığa taşındı';
    default:
      return raw || 'bir şey yaptı';
  }
}

export default function NotificationsPage({
  items,
  fresh,
  loading,
  onOpen,
  onUser,
  onEntry,
}: {
  items: NbNotification[];
  fresh: Set<number>;
  loading: boolean;
  onOpen: (n: NbNotification) => void;
  onUser: (username: string) => void;
  onEntry: (id: number) => void;
}) {
  const groups = BUCKETS
    .map((label) => ({ label, rows: items.filter((n) => dayBucket(n.date) === label) }))
    .filter((g) => g.rows.length > 0);
  const freshCount = items.filter((n) => fresh.has(n.id)).length;

  return (
    <div className="nb-page nb-notifs">
      <header className="nb-notifs-head">
        <span className="nb-notifs-mark" aria-hidden="true"><Bell size={18} strokeWidth={1.8} /></span>
        <div>
          <h1>bildirimler</h1>
          <p>
            {loading && items.length === 0
              ? 'yükleniyor…'
              : freshCount > 0
                ? `${freshCount} yeni bildirim`
                : items.length > 0
                  ? 'hepsi okundu'
                  : ''}
          </p>
        </div>
      </header>

      {!loading && items.length === 0 && (
        <div className="nb-notifs-empty">
          <BellOff size={28} strokeWidth={1.5} aria-hidden="true" />
          <p>henüz bildirim yok.</p>
          <span>biri entry’ni oylayınca, seni takip edince ya da sana yazınca burada görünür.</span>
        </div>
      )}

      {groups.map((group) => (
        <section key={group.label} className="nb-notifs-group" aria-label={group.label}>
          <h2>{group.label}</h2>
          <ul>
            {group.rows.map((n) => {
              const kind = kindOf(n);
              const Icon = kind.icon;
              const isFresh = fresh.has(n.id);
              const actor = n.user ? decodeText(n.user) : '';
              const body: ReactNode = (
                <>
                  {actor && (
                    <span
                      role="link"
                      tabIndex={0}
                      className="nb-notif-user"
                      onClick={(event) => { event.stopPropagation(); onUser(n.user!); }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          event.stopPropagation();
                          onUser(n.user!);
                        }
                      }}
                    >
                      @{actor}
                    </span>
                  )}{' '}
                  {describe(n)}
                  {n.entryId ? (
                    <>
                      {' '}
                      <span
                        role="link"
                        tabIndex={0}
                        className="nb-notif-entry"
                        onClick={(event) => { event.stopPropagation(); onEntry(n.entryId!); }}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            event.stopPropagation();
                            onEntry(n.entryId!);
                          }
                        }}
                      >
                        #{n.entryId}
                      </span>
                    </>
                  ) : null}
                </>
              );
              return (
                <li key={n.id}>
                  <div
                    role="button"
                    tabIndex={0}
                    className={`nb-notif ${isFresh ? 'is-fresh' : ''}`}
                    onClick={() => onOpen(n)}
                    onKeyDown={(event) => {
                      if (event.target !== event.currentTarget) return;
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onOpen(n);
                      }
                    }}
                  >
                    <span className="nb-notif-ico" data-tone={kind.tone} aria-hidden="true">
                      <Icon size={16} strokeWidth={1.9} />
                    </span>
                    <span className="nb-notif-body">
                      <span className="nb-notif-text">{body}</span>
                      <span className="nb-notif-time" title={formatDate(n.date)}>{timeAgo(n.date)}</span>
                    </span>
                    {isFresh && <span className="nb-notif-dot" aria-label="yeni" />}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
