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
      .replace(/\\\[([\s\S]+?)\\\]/g, ' ')
      .replace(/\$\$([\s\S]+?)\$\$/g, ' ')
      .replace(/\\\(([\s\S]+?)\\\)/g, ' ')
      .replace(/\$([^$\n]+?)\$/g, ' ')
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

  document.title = title;
  upsertMeta('name', 'description', description);
  upsertMeta('property', 'og:site_name', SITE_NAME);
  upsertMeta('property', 'og:locale', 'tr_TR');
  upsertMeta('property', 'og:type', type);
  upsertMeta('property', 'og:title', title);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:url', url);
  upsertMeta('property', 'og:image', image);
  upsertMeta('property', 'og:image:secure_url', image);
  upsertMeta('property', 'og:image:alt', SITE_NAME);
  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', title);
  upsertMeta('name', 'twitter:description', description);
  upsertMeta('name', 'twitter:image', image);
  upsertMeta('name', 'twitter:image:alt', SITE_NAME);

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
