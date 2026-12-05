import { FormEvent, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  api,
  formatDate,
  type NbChannelLine,
  type NbMessage,
  type NbNick,
} from './api';

type QueryTab = {
  username: string;
  lines: NbMessage[];
  hot: boolean;
};

const COLORS = ['#1a3a8a', '#8a1a2b', '#0d6b32', '#6b4a00', '#5a1a6b', '#0d556b', '#8a3a00'];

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
        <Link key={n} to={`/yazar/${encodeURIComponent(name)}`} className="nb-link">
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

export type ChatHandoff = { token: number; username: string; draft: string };

export default function NeoChat({
  me,
  handoff,
}: {
  me: string;
  handoff?: ChatHandoff | null;
}) {
  const [lines, setLines] = useState<NbChannelLine[]>([]);
  const [nicks, setNicks] = useState<NbNick[]>([]);
  const [queries, setQueries] = useState<QueryTab[]>([]);
  const [active, setActive] = useState('#zurna');
  const [draft, setDraft] = useState('');
  const [note, setNote] = useState('');
  const lastId = useRef(0);
  const handoffSeen = useRef(0);
  const activeRef = useRef(active);
  const logRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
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
  };

  const openQuery = (username: string) => {
    const nick = username.replace(/^@/, '');
    if (!nick || nick === me) return;
    setActive(`@${nick}`);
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
    let stopped = false;
    const pull = () => {
      api.getChannel(lastId.current)
        .then((res) => {
          if (stopped) return;
          rememberLines(res.lines || []);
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
    if (node && stick.current) node.scrollTop = node.scrollHeight;
  }, [lines, queries, active]);

  const sendChannel = async (content: string, kind: 'say' | 'action') => {
    const line = await api.postChannel(content, kind);
    rememberLines([line]);
  };

  const sendPrivate = async (username: string, content: string) => {
    const message = await api.sendMessage(username, content);
    setQueries((prev) => prev.map((tab) => (
      tab.username === username ? { ...tab, lines: [...tab.lines, message], hot: false } : tab
    )));
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    setNote('');
    try {
      const msg = text.match(/^\/msg\s+(\S+)\s+([\s\S]+)$/i);
      if (msg) {
        openQuery(msg[1]);
        await sendPrivate(msg[1].replace(/^@/, ''), msg[2].trim());
        return;
      }
      const query = text.match(/^\/query\s+(\S+)$/i);
      if (query) {
        openQuery(query[1]);
        return;
      }
      if (active === '#zurna') {
        const action = text.match(/^\/me\s+([\s\S]+)$/i);
        if (action) await sendChannel(action[1].trim(), 'action');
        else await sendChannel(text, 'say');
        return;
      }
      await sendPrivate(active.slice(1), text);
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'gönderilemedi');
    }
  };

  const query = queries.find((tab) => `@${tab.username}` === active);
  const onlineCount = nicks.filter((nick) => nick.online).length;

  return (
    <section className="nb-stage">
      <div className="nb-stage-body">
        <aside className="nb-mirc-side">
          <div className="nb-mirc-channels">
            <p className="nb-rail-label">kanallar</p>
            <button
              type="button"
              className={`nb-rail-item ${active === '#zurna' ? 'is-on' : ''}`}
              onClick={() => setActive('#zurna')}
            >
              #zurna
            </button>
            {queries.map((tab) => (
              <button
                key={tab.username}
                type="button"
                className={`nb-rail-item ${active === `@${tab.username}` ? 'is-on' : ''} ${tab.hot ? 'is-hot' : ''}`}
                onClick={() => openQuery(tab.username)}
              >
                @{tab.username}
              </button>
            ))}
          </div>
          <div className="nb-mirc-nicks">
            <p className="nb-rail-label">yazarlar</p>
            {nicks.map((nick) => (
              <button
                key={nick.username}
                type="button"
                className={`nb-rail-item ${nick.online ? '' : 'is-off'}`}
                style={nick.online ? { color: nickColor(nick.username) } : undefined}
                title={ago(nick.lastAt)}
                onClick={() => openQuery(nick.username)}
              >
                <span className={`nb-presence ${nick.online ? 'is-on' : ''}`} aria-hidden="true" />
                {nick.username}
              </button>
            ))}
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
            {active === '#zurna' ? (
              <>
                <p className="nb-mirc-time">herkes bu kanalda. özel konuşma soldaki yazardan açılır.</p>
                {lines.map((line) => (
                  <p key={line.id} className="nb-mirc-line">
                    <span className="nb-mirc-time">[{clock(line.date)}] </span>
                    {line.kind === 'action' ? (
                      <span className="nb-mirc-action">* {line.nick} <ChatText text={line.content} /></span>
                    ) : (
                      <>
                        <span style={{ color: nickColor(line.nick) }}>&lt;{line.nick}&gt;</span>
                        {' '}
                        <ChatText text={line.content} />
                      </>
                    )}
                  </p>
                ))}
              </>
            ) : (
              <>
                <p className="nb-mirc-time">bu konuşma ikinizin arasında.</p>
                {(query?.lines || []).map((line) => (
                  <p key={line.id} className="nb-mirc-line">
                    <span className="nb-mirc-time">[{clock(line.date)}] </span>
                    <span style={{ color: nickColor(line.from || '') }}>&lt;{line.from}&gt;</span>
                    {' '}
                    <ChatText text={line.content} />
                  </p>
                ))}
              </>
            )}
          </div>
          <form className="nb-dock" onSubmit={onSubmit}>
            <div className="nb-dock-field">
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder={active === '#zurna' ? 'kanala yaz' : 'özel yaz'}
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
