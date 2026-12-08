import {
  FormEvent,
  KeyboardEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import './chatReactions.css';
import './neobook.css';
import Avatar from './Avatar';
import {
  api,
  decodeText,
  formatDate,
  type NbChannelLine,
  type NbMessage,
  type NbNick,
  type NbPerson,
  type NbReactionKey,
  type NbReactions,
} from './api';

type QueryTab = {
  username: string;
  lines: NbMessage[];
  hot: boolean;
};

type LogItem = {
  key: string;
  kind: 'line' | 'msg';
  id: number;
  nick: string;
  action: boolean;
  content: string;
  date: string;
  parentId: number | null;
  reactions: NbReactions;
};

type ReplyTarget = {
  kind: 'line' | 'msg';
  id: number;
  nick: string;
  snippet: string;
};

const COLORS = ['#1a3a8a', '#8a1a2b', '#0d6b32', '#6b4a00', '#5a1a6b', '#0d556b', '#8a3a00'];

const REACTIONS: { key: NbReactionKey; emoji: string; label: string }[] = [
  { key: 'like', emoji: '👍', label: 'beğen' },
  { key: 'dislike', emoji: '👎', label: 'beğenme' },
  { key: 'love', emoji: '❤️', label: 'sevdim' },
  { key: 'haha', emoji: '😂', label: 'güldüm' },
  { key: 'wow', emoji: '😮', label: 'şaşırdım' },
  { key: 'sad', emoji: '😢', label: 'üzüldüm' },
  { key: 'thanks', emoji: '🙏', label: 'sağ ol' },
  { key: 'fire', emoji: '🔥', label: 'ateş' },
];

const NO_REACTIONS: NbReactions = { counts: {}, mine: null };

function clock(value: string) {
  const full = formatDate(value);
  const parts = full.split('\u00a0');
  return parts[1] || full;
}

function nickColor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash + name.charCodeAt(i) * (i + 1)) % COLORS.length;
  }
  return COLORS[hash];
}

function ago(value: string | null) {
  if (!value) return 'henüz bir işlem yok';
  const full = formatDate(value);
  return full ? `son işlem ${full}` : 'henüz bir işlem yok';
}

function snippetOf(text: string) {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > 70 ? `${flat.slice(0, 69)}…` : flat;
}

function withMine(current: NbReactions, next: NbReactionKey | null, me: string): NbReactions {
  const counts = { ...current.counts };
  const users: Partial<Record<NbReactionKey, string[]>> = {};
  Object.entries(current.users || {}).forEach(([key, names]) => {
    users[key as NbReactionKey] = [...(names || [])];
  });
  if (current.mine) {
    const left = (counts[current.mine] || 0) - 1;
    if (left > 0) counts[current.mine] = left;
    else delete counts[current.mine];
    const rest = (users[current.mine] || []).filter((name) => name !== me);
    if (rest.length) users[current.mine] = rest;
    else delete users[current.mine];
  }
  if (next) {
    counts[next] = (counts[next] || 0) + 1;
    users[next] = [...(users[next] || []).filter((name) => name !== me), me];
  }
  return { counts, users, mine: next };
}

function whoReacted(reactions: NbReactions, r: { key: NbReactionKey; emoji: string; label: string }, me: string) {
  const total = reactions.counts[r.key] || 0;
  const mine = reactions.mine === r.key;
  const others = (reactions.users?.[r.key] || []).filter((name) => name !== me);
  const names = mine ? ['sen', ...others] : others;
  const extra = Math.max(0, total - names.length);
  if (!names.length) return `${r.emoji} ${r.label}`;
  return `${r.emoji} ${names.join(', ')}${extra > 0 ? ` +${extra}` : ''}`;
}

const CHAT_LINK_RE = /(^|[^a-zA-Z0-9._%+-])@([a-zA-Z0-9_]{3,30})\b|(^|[^a-zA-Z0-9_])#(\d{1,10})\b/gi;

function ChatText({ text }: { text: string }) {
  const re = new RegExp(CHAT_LINK_RE.source, CHAT_LINK_RE.flags);
  const out: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  let n = 0;
  while ((match = re.exec(text)) !== null) {
    const nick = match[2];
    const entry = match[4];
    const prefix = nick != null ? match[1] : match[3];
    const start = match.index + (prefix ? prefix.length : 0);
    if (start > last) out.push(text.slice(last, start));
    if (nick != null) {
      const name = nick.toLowerCase();
      out.push(
        <Link key={n} to={`/neoprofile/${encodeURIComponent(name)}`} className="nb-link">
          @{name}
        </Link>,
      );
    } else if (entry != null) {
      const id = parseInt(entry, 10);
      out.push(
        <Link key={n} to={`/girdi/${id}`} className="nb-link">
          #{id}
        </Link>,
      );
    }
    last = match.index + match[0].length;
    n += 1;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

function NickLink({ nick, brackets }: { nick: string; brackets?: boolean }) {
  const label = brackets ? `<${nick}>` : nick;
  if (!nick || nick === '?') {
    return <span style={{ color: nickColor(nick || '') }}>{label}</span>;
  }
  return (
    <Link
      to={`/neoprofile/${encodeURIComponent(nick)}`}
      className="nb-nick"
      style={{ color: nickColor(nick) }}
      title={`@${nick} profili`}
    >
      {label}
    </Link>
  );
}

function ChatLine({
  item,
  nested,
  me,
  onReply,
  onReact,
}: {
  item: LogItem;
  nested?: boolean;
  me: string;
  onReply: (item: LogItem) => void;
  onReact: (item: LogItem, key: NbReactionKey) => void;
}) {
  const [picker, setPicker] = useState(false);
  const chips = REACTIONS.filter((r) => (item.reactions.counts[r.key] || 0) > 0);

  useEffect(() => {
    if (!picker) return undefined;
    const close = () => setPicker(false);
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') setPicker(false);
    };
    const timer = window.setTimeout(() => document.addEventListener('click', close), 0);
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('click', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [picker]);

  return (
    <div className={`nb-chat-line ${nested ? 'is-reply' : ''}`} id={`chat-${item.key}`}>
      <p className="nb-mirc-line">
        <span className="nb-mirc-time">[{clock(item.date)}] </span>
        {item.action ? (
          <span className="nb-mirc-action">
            * <NickLink nick={item.nick} /> <ChatText text={item.content} />
          </span>
        ) : (
          <>
            <NickLink nick={item.nick} brackets />
            {' '}
            <ChatText text={item.content} />
          </>
        )}
      </p>
      {chips.length > 0 && (
        <div className="nb-line-foot">
          {chips.map((r) => {
            const tip = whoReacted(item.reactions, r, me);
            return (
              <button
                key={r.key}
                type="button"
                className={`nb-react-chip ${item.reactions.mine === r.key ? 'is-mine' : ''}`}
                data-tip={tip}
                aria-label={`${tip} (${item.reactions.counts[r.key]})`}
                aria-pressed={item.reactions.mine === r.key}
                onClick={() => onReact(item, r.key)}
              >
                <span aria-hidden="true">{r.emoji}</span>
                {' '}
                {item.reactions.counts[r.key]}
              </button>
            );
          })}
        </div>
      )}
      <div className="nb-line-actions">
        <button type="button" onClick={() => onReply(item)} title="bu mesaja yanıt ver">
          yanıtla
        </button>
        <button
          type="button"
          aria-label="tepki ver"
          aria-expanded={picker}
          title="tepki ver"
          onClick={() => setPicker((v) => !v)}
        >
          ☺
        </button>
        {picker && (
          <div className="nb-react-picker" role="menu">
            {REACTIONS.map((r) => (
              <button
                key={r.key}
                type="button"
                role="menuitem"
                title={r.label}
                aria-label={r.label}
                className={item.reactions.mine === r.key ? 'is-mine' : ''}
                onClick={() => {
                  setPicker(false);
                  onReact(item, r.key);
                }}
              >
                {r.emoji}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function groupThreads(items: LogItem[]) {
  const byId = new Map<number, LogItem>(items.map((item) => [item.id, item]));
  const roots: { root: LogItem; replies: LogItem[] }[] = [];
  const slot = new Map<number, { root: LogItem; replies: LogItem[] }>();

  items.forEach((item) => {
    let rootId: number | null = null;
    if (item.parentId) {
      const parent = byId.get(item.parentId);
      if (parent) {
        rootId = parent.parentId && byId.has(parent.parentId) ? parent.parentId : parent.id;
      }
    }
    if (rootId == null) {
      const group = { root: item, replies: [] as LogItem[] };
      slot.set(item.id, group);
      roots.push(group);
      return;
    }
    const group = slot.get(rootId);
    if (group) group.replies.push(item);
    else {
      const orphan = { root: item, replies: [] as LogItem[] };
      slot.set(item.id, orphan);
      roots.push(orphan);
    }
  });

  return roots;
}

export type ChatHandoff = { token: number; username: string; draft: string };

export default function NeoChat({
  me,
  handoff,
}: {
  me: string;
  handoff?: ChatHandoff | null;
}) {
  const [lines, setLines] = useState<NbChannelLine[]>([]);
  const [lineReacts, setLineReacts] = useState<Record<number, NbReactions>>({});
  const [nicks, setNicks] = useState<NbNick[]>([]);
  const [people, setPeople] = useState<NbPerson[]>([]);
  const [queries, setQueries] = useState<QueryTab[]>([]);
  const [active, setActive] = useState('#zurna');
  const [draft, setDraft] = useState('');
  const [note, setNote] = useState('');
  const [replyTo, setReplyTo] = useState<ReplyTarget | null>(null);
  const [caret, setCaret] = useState(0);
  const [mentionIndex, setMentionIndex] = useState(0);
  const [mentionOff, setMentionOff] = useState(false);
  const [sideQuery, setSideQuery] = useState('');
  const [sideIndex, setSideIndex] = useState(0);
  const [sideOpen, setSideOpen] = useState(false);
  const lastId = useRef(0);
  const oldestId = useRef(0);
  const handoffSeen = useRef(0);
  const activeRef = useRef(active);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const stick = useRef(true);
  const scrollTo = useRef('');
  activeRef.current = active;

  const rememberLines = (incoming: NbChannelLine[]) => {
    if (!incoming.length) return;
    setLines((prev) => {
      const seen = new Set(prev.map((line) => line.id));
      const next = prev.slice();
      incoming.forEach((line) => {
        if (!seen.has(line.id)) next.push(line);
      });
      return next;
    });
    const tail = incoming[incoming.length - 1];
    if (tail && tail.id > lastId.current) lastId.current = tail.id;
    const head = incoming[0];
    if (head && (oldestId.current === 0 || head.id < oldestId.current)) oldestId.current = head.id;
  };

  const mergeLineReacts = (incoming: Record<string, NbReactions> | undefined, since: number) => {
    if (!incoming) return;
    setLineReacts((prev) => {
      const next: Record<number, NbReactions> = {};
      Object.keys(prev).forEach((key) => {
        const id = Number(key);
        if (id < since) next[id] = prev[id];
      });
      Object.keys(incoming).forEach((key) => {
        next[Number(key)] = incoming[key];
      });
      return next;
    });
  };

  const openQuery = (username: string) => {
    const nick = username.replace(/^@/, '');
    if (!nick || nick === me) return;
    setActive(`@${nick}`);
    setReplyTo(null);
    setQueries((prev) => {
      if (prev.some((tab) => tab.username === nick)) {
        return prev.map((tab) => (tab.username === nick ? { ...tab, hot: false } : tab));
      }
      return [...prev, { username: nick, lines: [], hot: false }];
    });
    api.getConversation(nick)
      .then((res) => {
        setQueries((prev) => prev.map((tab) => (
          tab.username === nick ? { ...tab, lines: res.items || [], hot: false } : tab
        )));
      })
      .catch((err: Error) => setNote(err.message));
  };

  useEffect(() => {
    if (!handoff?.token || !handoff.username || handoffSeen.current === handoff.token) return;
    handoffSeen.current = handoff.token;
    openQuery(handoff.username);
    setDraft(handoff.draft || '');
  }, [handoff?.token]);

  useEffect(() => {
    let live = true;
    api.getNeobook()
      .then((res) => { if (live) setPeople(res.items || []); })
      .catch(() => undefined);
    return () => { live = false; };
  }, []);

  useEffect(() => {
    let stopped = false;
    const pull = () => {
      const after = lastId.current;
      const since = oldestId.current;
      api.getChannel(after, since)
        .then((res) => {
          if (stopped) return;
          const incoming = res.lines || [];
          rememberLines(incoming);
          const floor = since > 0 ? since : incoming.length ? incoming[0].id : 1;
          mergeLineReacts(res.reactions, floor);
          setNicks(res.nicks || []);
        })
        .catch(() => undefined);
      const current = activeRef.current;
      if (current.startsWith('@')) {
        const nick = current.slice(1);
        api.getConversation(nick)
          .then((res) => {
            if (stopped) return;
            setQueries((prev) => prev.map((tab) => (
              tab.username === nick ? { ...tab, lines: res.items || [], hot: false } : tab
            )));
          })
          .catch(() => undefined);
      }
      api.getMessages(true)
        .then((res) => {
          if (stopped) return;
          const items = res.items || [];
          const order = items.map((item) => item.username);
          setQueries((prev) => {
            const byName = new Map<string, QueryTab>(prev.map((tab) => [tab.username, tab]));
            items.forEach((item) => {
              const existing = byName.get(item.username);
              const hot = item.unreadCount > 0 && activeRef.current !== `@${item.username}`;
              if (!existing) {
                byName.set(item.username, { username: item.username, lines: [], hot });
                return;
              }
              if (existing.hot !== hot) byName.set(item.username, { ...existing, hot });
            });
            return Array.from(byName.values()).sort((a, b) => {
              const ia = order.indexOf(a.username);
              const ib = order.indexOf(b.username);
              if (ia === -1 && ib === -1) return 0;
              if (ia === -1) return 1;
              if (ib === -1) return -1;
              return ia - ib;
            });
          });
        })
        .catch(() => undefined);
    };
    pull();
    const timer = window.setInterval(pull, 4000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    const node = logRef.current;
    if (!node) return;
    if (scrollTo.current) {
      const target = document.getElementById(`chat-${scrollTo.current}`);
      if (target) {
        scrollTo.current = '';
        target.scrollIntoView({ block: 'nearest' });
        return;
      }
    }
    if (stick.current) node.scrollTop = node.scrollHeight;
  }, [lines, queries, active]);

  const sendChannel = async (content: string, kind: 'say' | 'action', parentId: number | null) => {
    const line = await api.postChannel(content, kind, parentId);
    scrollTo.current = `line:${line.id}`;
    rememberLines([line]);
  };

  const sendPrivate = async (username: string, content: string, parentId: number | null) => {
    const message = await api.sendMessage(username, content, parentId);
    scrollTo.current = `msg:${message.id}`;
    setQueries((prev) => prev.map((tab) => (
      tab.username === username ? { ...tab, lines: [...tab.lines, message], hot: false } : tab
    )));
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    const parentId = replyTo ? replyTo.id : null;
    setDraft('');
    setNote('');
    setReplyTo(null);
    setMentionOff(true);
    try {
      const msg = text.match(/^\/msg\s+(\S+)\s+([\s\S]+)$/i);
      if (msg) {
        openQuery(msg[1]);
        await sendPrivate(msg[1].replace(/^@/, ''), msg[2].trim(), null);
        return;
      }
      const query = text.match(/^\/query\s+(\S+)$/i);
      if (query) {
        openQuery(query[1]);
        return;
      }
      if (active === '#zurna') {
        const action = text.match(/^\/me\s+([\s\S]+)$/i);
        if (action) await sendChannel(action[1].trim(), 'action', parentId);
        else await sendChannel(text, 'say', parentId);
        return;
      }
      await sendPrivate(active.slice(1), text, parentId);
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'gönderilemedi');
    }
  };

  const startReply = (item: LogItem) => {
    setReplyTo({ kind: item.kind, id: item.id, nick: item.nick, snippet: snippetOf(item.content) });
    if (item.parentId && item.nick && item.nick !== me && !draft.includes(`@${item.nick}`)) {
      setDraft((prev) => `@${item.nick} ${prev}`);
    }
    window.setTimeout(() => inputRef.current?.focus(), 0);
  };

  const react = async (item: LogItem, key: NbReactionKey) => {
    const next = item.reactions.mine === key ? null : key;
    const before = item.reactions;
    const optimistic = withMine(before, next, me);
    const apply = (value: NbReactions) => {
      if (item.kind === 'line') {
        setLineReacts((prev) => ({ ...prev, [item.id]: value }));
      } else {
        setQueries((prev) => prev.map((tab) => ({
          ...tab,
          lines: tab.lines.map((m) => (m.id === item.id ? { ...m, reactions: value } : m)),
        })));
      }
    };
    apply(optimistic);
    try {
      const saved = await api.reactChat(item.kind, item.id, next);
      apply({ counts: saved.counts || {}, users: saved.users || {}, mine: saved.mine || null });
    } catch (err) {
      apply(before);
      setNote(err instanceof Error ? err.message : 'tepki verilemedi');
    }
  };

  const query = queries.find((tab) => `@${tab.username}` === active);
  const onlineCount = nicks.filter((nick) => nick.online).length;

  const items = useMemo<LogItem[]>(() => {
    if (active === '#zurna') {
      return lines.map((line) => ({
        key: `line:${line.id}`,
        kind: 'line' as const,
        id: line.id,
        nick: line.nick,
        action: line.kind === 'action',
        content: line.content,
        date: line.date,
        parentId: line.parentId || null,
        reactions: lineReacts[line.id] || NO_REACTIONS,
      }));
    }
    return (query?.lines || []).map((m) => ({
      key: `msg:${m.id}`,
      kind: 'msg' as const,
      id: m.id,
      nick: m.from || '?',
      action: false,
      content: m.content,
      date: m.date,
      parentId: m.parentId || null,
      reactions: m.reactions || NO_REACTIONS,
    }));
  }, [active, lines, lineReacts, query]);

  const threads = useMemo(() => groupThreads(items), [items]);

  const mention = useMemo(() => {
    if (mentionOff) return null;
    const before = draft.slice(0, caret);
    const hit = before.match(/(^|\s)@([a-zA-Z0-9_]*)$/);
    if (!hit) return null;
    const typed = hit[2].toLowerCase();
    const pool = nicks.filter((nick) => nick.username !== me);
    const starts = pool.filter((nick) => nick.username.toLowerCase().startsWith(typed));
    const inside = typed
      ? pool.filter((nick) => !nick.username.toLowerCase().startsWith(typed)
        && nick.username.toLowerCase().includes(typed))
      : [];
    const list = [...starts, ...inside].slice(0, 30);
    if (!list.length) return null;
    return { typed, start: before.length - hit[2].length - 1, list };
  }, [draft, caret, nicks, me, mentionOff]);

  const mentionActive = mention ? Math.min(mentionIndex, mention.list.length - 1) : 0;

  const pickMention = (nick: string) => {
    if (!mention) return;
    const after = draft.slice(caret);
    const head = draft.slice(0, mention.start);
    const insert = `@${nick} `;
    const next = `${head}${insert}${after.replace(/^\s/, '')}`;
    const pos = head.length + insert.length;
    setDraft(next);
    setCaret(pos);
    setMentionIndex(0);
    setMentionOff(false);
    window.setTimeout(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(pos, pos);
    }, 0);
  };

  const onDraftKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!mention) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setMentionIndex((mentionActive + 1) % mention.list.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setMentionIndex((mentionActive - 1 + mention.list.length) % mention.list.length);
    } else if (event.key === 'Enter' || event.key === 'Tab') {
      event.preventDefault();
      pickMention(mention.list[mentionActive].username);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setMentionOff(true);
    }
  };

  useEffect(() => {
    if (!mention) return;
    const node = document.querySelector('.nb-mention-item.is-on');
    node?.scrollIntoView({ block: 'nearest' });
  }, [mentionActive, mention?.typed]);

  type SideHit =
    | { kind: 'channel'; id: string; label: string }
    | { kind: 'person'; username: string; online: boolean; lastAt: string | null; avatar?: string | null; sub?: string };

  const personBy = useMemo(
    () => new Map<string, NbPerson>(people.map((p) => [p.username.toLowerCase(), p])),
    [people],
  );
  const nickBy = useMemo(
    () => new Map<string, NbNick>(nicks.map((n) => [n.username.toLowerCase(), n])),
    [nicks],
  );

  const sideHits = useMemo(() => {
    const q = sideQuery.trim().toLocaleLowerCase('tr-TR').replace(/^@/, '').replace(/^#/, '');
    if (!q) return [] as SideHit[];

    const names = new Set<string>();
    nicks.forEach((n) => names.add(n.username));
    people.forEach((p) => names.add(p.username));
    queries.forEach((t) => names.add(t.username));

    const channels: SideHit[] = [];
    if ('zurna'.includes(q) || 'kanal'.includes(q)) {
      channels.push({ kind: 'channel', id: '#zurna', label: '#zurna' });
    }

    const scored: { score: number; hit: Extract<SideHit, { kind: 'person' }> }[] = [];
    names.forEach((name) => {
      const nick = decodeText(name);
      if (nick.toLowerCase() === me.toLowerCase()) return;
      const key = nick.toLowerCase();
      if (!key.includes(q)) return;
      const live = nickBy.get(key);
      const person = personBy.get(key);
      const sub = [person?.fullName, person?.dept].filter(Boolean).map((v) => decodeText(v || '')).join(' · ');
      scored.push({
        score: key.startsWith(q) ? 0 : 1,
        hit: {
          kind: 'person',
          username: nick,
          online: !!live?.online,
          lastAt: live?.lastAt || null,
          avatar: person?.avatar || null,
          sub: sub || undefined,
        },
      });
    });
    scored.sort((a, b) => a.score - b.score || a.hit.username.localeCompare(b.hit.username, 'tr'));
    return [...channels, ...scored.map((s) => s.hit)].slice(0, 40);
  }, [sideQuery, nicks, people, queries, me, nickBy, personBy]);

  const sideActive = sideHits.length ? Math.min(sideIndex, sideHits.length - 1) : 0;

  const pickSide = (hit: SideHit) => {
    if (hit.kind === 'channel') {
      setActive(hit.id);
      setReplyTo(null);
    } else {
      openQuery(hit.username);
    }
    setSideQuery('');
    setSideOpen(false);
    setSideIndex(0);
  };

  const onSideKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!sideOpen || !sideHits.length) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSideIndex((sideActive + 1) % sideHits.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setSideIndex((sideActive - 1 + sideHits.length) % sideHits.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      pickSide(sideHits[sideActive]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setSideOpen(false);
      setSideQuery('');
    }
  };

  useEffect(() => {
    if (!sideOpen || !sideHits.length) return;
    const node = document.querySelector('.nb-mirc-suggest .is-on');
    node?.scrollIntoView({ block: 'nearest' });
  }, [sideActive, sideOpen, sideHits.length]);

  return (
    <section className="nb-stage">
      <div className="nb-stage-body">
        <aside className="nb-mirc-side">
          <div className="nb-mirc-channels">
            <div className="nbk-side-head">
              <span>kanallar</span>
            </div>
            <label className="nbk-search">
              <Search size={14} strokeWidth={1.8} aria-hidden />
              <input
                value={sideQuery}
                onChange={(e) => {
                  setSideQuery(e.target.value);
                  setSideIndex(0);
                  setSideOpen(true);
                }}
                onFocus={() => setSideOpen(true)}
                onBlur={() => window.setTimeout(() => setSideOpen(false), 120)}
                onKeyDown={onSideKey}
                placeholder="kanal veya kişi ara"
                aria-label="kanal veya kişi ara"
                aria-autocomplete="list"
                aria-expanded={sideOpen && sideHits.length > 0}
                autoComplete="off"
              />
            </label>
            {sideOpen && sideQuery.trim() && (
              <ul className="nb-mirc-suggest" role="listbox" aria-label="arama sonuçları">
                {sideHits.length === 0 && <li className="nbk-note">sonuç yok</li>}
                {sideHits.map((hit, index) => (
                  <li key={hit.kind === 'channel' ? hit.id : `@${hit.username}`} role="option" aria-selected={index === sideActive}>
                    {hit.kind === 'channel' ? (
                      <button
                        type="button"
                        className={`nb-mirc-chan ${index === sideActive ? 'is-on' : ''}`}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => pickSide(hit)}
                      >
                        {hit.label}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className={`nbk-person ${index === sideActive ? 'is-on' : ''}`}
                        title={ago(hit.lastAt)}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => pickSide(hit)}
                      >
                        <span className="nb-mirc-ava">
                          <Avatar name={hit.username} src={hit.avatar} size={30} />
                          <span className={`nb-presence ${hit.online ? 'is-on' : ''}`} aria-hidden="true" />
                        </span>
                        <span className="nbk-person-text">
                          <strong>@{hit.username}</strong>
                          {hit.sub && <small>{hit.sub}</small>}
                        </span>
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <div className="nb-mirc-chan-list">
              <button
                type="button"
                className={`nb-mirc-chan ${active === '#zurna' ? 'is-on' : ''}`}
                onClick={() => { setActive('#zurna'); setReplyTo(null); }}
              >
                #zurna
              </button>
            </div>
            {queries.length > 0 && (
              <ul className="nbk-people nb-mirc-dms">
                {queries.map((tab) => {
                  const person = personBy.get(tab.username.toLowerCase());
                  const live = nickBy.get(tab.username.toLowerCase());
                  const sub = [person?.fullName, person?.dept].filter(Boolean).map((v) => decodeText(v || '')).join(' · ');
                  return (
                    <li key={tab.username}>
                      <button
                        type="button"
                        className={`nbk-person ${active === `@${tab.username}` ? 'is-on' : ''} ${tab.hot ? 'is-hot' : ''}`}
                        title={ago(live?.lastAt || null)}
                        onClick={() => openQuery(tab.username)}
                      >
                        <span className="nb-mirc-ava">
                          <Avatar name={tab.username} src={person?.avatar} size={30} />
                          <span className={`nb-presence ${live?.online ? 'is-on' : ''}`} aria-hidden="true" />
                        </span>
                        <span className="nbk-person-text">
                          <strong>@{tab.username}</strong>
                          {sub ? <small>{sub}</small> : live?.online ? <small>çevrimiçi</small> : null}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>
        <div className="nb-stage-main">
          <div className="nb-topic">
            <strong>{active}</strong>
            <span>· {onlineCount} çevrimiçi</span>
            {note ? <span>· {note}</span> : null}
          </div>
          <div
            className="nb-mirc-log"
            ref={logRef}
            onScroll={(event) => {
              const node = event.currentTarget;
              stick.current = node.scrollHeight - node.scrollTop - node.clientHeight < 40;
            }}
          >
            <p className="nb-mirc-time">
              {active === '#zurna'
                ? 'herkes bu kanalda. özel konuşma için soldan kişi ara.'
                : 'bu konuşma ikinizin arasında.'}
            </p>
            {threads.map(({ root, replies }) => (
              <div key={root.key} className="nb-thread-group">
                <ChatLine item={root} me={me} onReply={startReply} onReact={react} />
                {replies.length > 0 && (
                  <div className="nb-thread">
                    {replies.map((reply) => (
                      <div key={reply.key}>
                        <ChatLine item={reply} nested me={me} onReply={startReply} onReact={react} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
          <form className="nb-dock" onSubmit={onSubmit}>
            {replyTo && (
              <div className="nb-reply-bar">
                <span>
                  ↳ <strong>{replyTo.nick}</strong> kişisine yanıt: {replyTo.snippet}
                </span>
                <button type="button" aria-label="yanıtı iptal et" onClick={() => setReplyTo(null)}>×</button>
              </div>
            )}
            {mention && (
              <ul className="nb-mention" role="listbox" aria-label="yazarlar">
                {mention.list.map((nick, index) => (
                  <li key={nick.username} role="option" aria-selected={index === mentionActive}>
                    <button
                      type="button"
                      className={`nb-mention-item ${index === mentionActive ? 'is-on' : ''}`}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => pickMention(nick.username)}
                    >
                      <span className={`nb-presence ${nick.online ? 'is-on' : ''}`} aria-hidden="true" />
                      <span style={nick.online ? { color: nickColor(nick.username) } : undefined}>
                        {nick.username}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="nb-dock-field">
              <input
                ref={inputRef}
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  setCaret(event.target.selectionStart ?? event.target.value.length);
                  setMentionIndex(0);
                  setMentionOff(false);
                }}
                onKeyDown={onDraftKey}
                onKeyUp={(event) => {
                  if (['Tab', 'Enter', 'Escape', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
                  setCaret(event.currentTarget.selectionStart ?? draft.length);
                }}
                onClick={(event) => setCaret(event.currentTarget.selectionStart ?? draft.length)}
                placeholder={replyTo ? 'yanıtını yaz' : active === '#zurna' ? 'kanala yaz  (@ ile yazar ekle)' : 'özel yaz'}
                autoComplete="off"
                aria-label="satır"
              />
              <button type="submit" className="nb-dock-send" disabled={!draft.trim()}>gönder</button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
