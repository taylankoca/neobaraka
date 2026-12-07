import { useEffect, useState } from 'react';
import { User } from 'lucide-react';

/** Small square-cropped version of an API image (server resizes when ?w= is given). */
export function thumbUrl(url: string, width = 96) {
  if (!url.startsWith('/api/')) return url;
  return `${url}${url.includes('?') ? '&' : '?'}w=${width}`;
}

function hueOf(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i += 1) h = (h * 31 + name.charCodeAt(i)) % 360;
  return h;
}

type Props = {
  name?: string | null;
  src?: string | null;
  size?: number;
  square?: boolean;
};

export default function Avatar({ name, src, size = 30, square = false }: Props) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const style = { width: size, height: size, fontSize: Math.round(size * 0.46) };
  const shape = square ? ' nb-ava-sq' : '';

  if (!name) {
    return (
      <span className={`nb-ava nb-ava-anon${shape}`} style={style} aria-hidden="true">
        <User size={Math.round(size * 0.55)} />
      </span>
    );
  }

  if (src && !failed) {
    return (
      <img
        className={`nb-ava${shape}`}
        style={style}
        src={thumbUrl(src, size > 48 ? 192 : 96)}
        width={size}
        height={size}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <span
      className={`nb-ava${shape}`}
      style={{ ...style, background: `hsl(${hueOf(name)} 42% 44%)` }}
      aria-hidden="true"
    >
      {name.slice(0, 1).toLowerCase()}
    </span>
  );
}
