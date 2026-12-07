import type { ReactNode } from 'react';
import { decodeText, type NbUser } from './api';

export const REL: Record<string, string> = {
  single: 'bekar',
  relationship: 'ilişkisi var',
  complicated: 'karmaşık',
  engaged: 'nişanlı',
  married: 'evli',
  open: 'açık ilişki',
  looking: 'arayışta',
};

export const LOOK: Record<string, string> = {
  friendship: 'arkadaşlık',
  dating: 'flört',
  serious: 'ciddi ilişki',
  roommate: 'oda arkadaşı',
  network: 'network / kariyer',
};

function webLink(value: string): ReactNode {
  const text = value.trim();
  const href = /^https?:\/\//i.test(text) ? text : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(text) ? `https://${text}` : '';
  if (!href) return text;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="nb-link">
      {text.replace(/^https?:\/\//i, '').replace(/\/$/, '')}
    </a>
  );
}

type Row = [label: string, value: ReactNode];
type Group = { title: string; rows: Row[] };

function clean(value?: string | null): string {
  return decodeText(value || '').trim();
}

export function kunyeGroups(user: NbUser): Group[] {
  const pick = (rows: [string, string | null | undefined, ((v: string) => ReactNode)?][]): Row[] => rows
    .map(([label, raw, render]): Row | null => {
      const value = clean(raw);
      return value ? [label, render ? render(value) : value] : null;
    })
    .filter((row): row is Row => row !== null);

  const groups: Group[] = [
    {
      title: 'temel bilgiler',
      rows: pick([
        ['ad', user.fullName],
        ['bölüm', user.dept],
        ['mezuniyet', user.gradYear],
        ['memleket', user.hometown],
        ['yurt / kaldığı yer', user.dorm],
        ['ilişki durumu', user.relationshipStatus ? (REL[user.relationshipStatus] || user.relationshipStatus) : null],
        ['aradığı', user.lookingFor ? (LOOK[user.lookingFor] || user.lookingFor) : null],
      ]),
    },
    {
      title: 'odtü',
      rows: pick([
        ['aldığı dersler', user.courses],
        ['kulüp / faaliyet', user.activities],
        ['siyasi görüş', user.politicalViews],
      ]),
    },
    {
      title: 'favoriler',
      rows: pick([
        ['müzik', user.favoriteMusic],
        ['kitaplar', user.favoriteBooks],
        ['filmler', user.favoriteMovies],
      ]),
    },
    {
      title: 'bağlantı',
      rows: pick([['web', user.website, webLink]]),
    },
  ];
  return groups.filter((g) => g.rows.length > 0);
}

export default function Kunye({ user, empty }: { user: NbUser; empty?: ReactNode }) {
  const groups = kunyeGroups(user);
  const bio = clean(user.bio);

  if (groups.length === 0 && !bio) {
    return <p className="nb-kunye-empty">{empty ?? 'henüz künye doldurulmamış.'}</p>;
  }

  return (
    <div className="nb-kunye">
      {bio && (
        <section className="nb-kunye-group">
          <h3>hakkında</h3>
          <p className="nb-kunye-bio">{bio}</p>
        </section>
      )}
      {groups.map((group) => (
        <section key={group.title} className="nb-kunye-group">
          <h3>{group.title}</h3>
          <dl>
            {group.rows.map(([label, value]) => (
              <div key={label} className="nb-kunye-row">
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
