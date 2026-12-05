export type SeoTags = {
  title: string;
  description: string;
  url: string;
  type: 'website' | 'article' | 'profile';
  image: string;
};

export const SITE_NAME = 'neobaraka';
export const DEFAULT_DESCRIPTION = "ODTÜ'nün sözlüğü. Başlık aç, entry gir.";

export function clipText(value: string, max = 200): string {
  const text = value.replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trimEnd()}…`;
}

export function stripEntryText(value: string): string {
  return clipText(
    String(value || '')
      .replace(/\\\[([\s\S]+?)\\\]/g, ' $1 ')
      .replace(/\$\$([\s\S]+?)\$\$/g, ' $1 ')
      .replace(/\\\(([\s\S]+?)\\\)/g, ' $1 ')
      .replace(/\$([^$\n]+?)\$/g, ' $1 ')
      .replace(/\(ek:\s*\d+\)/gi, ' ')
      .replace(/\(bkz:\s*\*?([^)]+)\)/gi, '$1')
      .replace(/\(\*([^)]+)\)/g, '$1')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1')
      .replace(/https?:\/\/[^\s]+/g, ' ')
      .replace(/`([^`]+)`/g, '$1'),
  );
}

export function siteOrigin(): string {
  if (typeof window === 'undefined') return 'https://neobaraka.com';
  return window.location.origin;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function applySeo(partial: {
  title?: string;
  description?: string;
  path?: string;
  type?: SeoTags['type'];
}) {
  const origin = siteOrigin();
  const title = partial.title ? `${partial.title} - ${SITE_NAME}` : SITE_NAME;
  const description = clipText(partial.description || DEFAULT_DESCRIPTION);
  const url = `${origin}${partial.path || '/'}`;
  const image = `${origin}/og.png`;
  const type = partial.type || 'website';

  const path = partial.path || '/';
  const robots = /^\/(giris|kayit|mesajlar|bildirimler|profil|ayarlar|dogrula|sifre|ai)(\/|$)/.test(path)
    ? 'noindex,nofollow'
    : 'index,follow';

  document.title = title;
  upsertMeta('name', 'description', description);
  upsertMeta('name', 'robots', robots);
  upsertMeta('property', 'og:site_name', SITE_NAME);
  upsertMeta('property', 'og:locale', 'tr_TR');
  upsertMeta('property', 'og:type', type);
  upsertMeta('property', 'og:title', title);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:url', url);
  upsertMeta('property', 'og:image', image);
  upsertMeta('property', 'og:image:secure_url', image);
  upsertMeta('property', 'og:image:type', 'image/png');
  upsertMeta('property', 'og:image:width', '1200');
  upsertMeta('property', 'og:image:height', '630');
  upsertMeta('property', 'og:image:alt', title);
  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', title);
  upsertMeta('name', 'twitter:description', description);
  upsertMeta('name', 'twitter:url', url);
  upsertMeta('name', 'twitter:image', image);
  upsertMeta('name', 'twitter:image:alt', title);

  const linked = {
    '@context': 'https://schema.org',
    '@type': type === 'profile' ? 'ProfilePage' : type === 'article' ? 'Article' : 'WebSite',
    name: title,
    headline: title,
    description,
    url,
    image,
    inLanguage: 'tr',
    isAccessibleForFree: true,
    publisher: { '@type': 'Organization', name: SITE_NAME, url: origin },
  };
  let script = document.head.querySelector('script[data-nb-jsonld]');
  if (!script) {
    script = document.createElement('script');
    script.setAttribute('type', 'application/ld+json');
    script.setAttribute('data-nb-jsonld', '1');
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(linked);

  let canonical = document.head.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', url);
  schedulePageView(partial.path || '/');
}

let pageTimer = 0;
let pageStarted = false;
let pageSent = '';

function schedulePageView(path: string) {
  window.clearTimeout(pageTimer);
  pageTimer = window.setTimeout(() => {
    if (!pageStarted) {
      pageStarted = true;
      pageSent = path;
      return;
    }
    if (pageSent === path) return;
    pageSent = path;
    const win = window as Window & { dataLayer?: Record<string, unknown>[] };
    const layer = (win.dataLayer = win.dataLayer || []);
    layer.push({
      event: 'page_view',
      page_path: path,
      page_location: window.location.href,
      page_title: document.title,
    });
  }, 300);
}
