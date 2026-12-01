const TOKEN_KEY = 'nb_token';
const USER_KEY = 'nb_user';

export const API_BASE = '/api/v1';

export function decodeText(value: string | null | undefined): string {
  if (!value) return '';
  let s = String(value);
  try {
    for (let i = 0; i < 2; i++) {
      if (!/%[0-9A-Fa-f]{2}/.test(s)) break;
      s = decodeURIComponent(s.replace(/\+/g, ' '));
    }
  } catch {
    /* ignore */
  }
  return s.replace(/%20/gi, ' ');
}

export type NbUser = {
  id: number;
  username: string;
  fullName?: string | null;
  dept?: string | null;
  gradYear?: string | null;
  bio?: string | null;
  email?: string;
  emailVerified?: boolean;
  relationshipStatus?: string | null;
  lookingFor?: string | null;
  hometown?: string | null;
  dorm?: string | null;
  courses?: string | null;
  quote?: string | null;
  activities?: string | null;
  website?: string | null;
  politicalViews?: string | null;
  favoriteMusic?: string | null;
  favoriteBooks?: string | null;
  favoriteMovies?: string | null;
  following?: boolean;
  photoCount?: number;
  entryCount?: number;
  followerCount?: number;
  followingCount?: number;
};

export type NbPhotoComment = {
  id: number;
  content: string;
  author: string | null;
  date: string;
};

export type NbPhotoViewer = {
  username: string | null;
  date: string;
};

export type NbPhoto = {
  id: number;
  url: string;
  caption?: string | null;
  date: string;
  commentCount: number;
  viewCount: number;
  author?: string | null;
  comments?: NbPhotoComment[];
  viewers?: NbPhotoViewer[];
};

export type NbTitle = {
  id: number;
  title: string;
  slug: string;
  entryCount: number;
};

export type NbAttachmentComment = {
  id: number;
  content: string;
  author: string | null;
  date: string;
};

export type NbAttachmentViewer = {
  username: string | null;
  date: string;
};

export type NbAttachment = {
  id: number;
  n: number;
  kind: 'image' | 'link' | 'file';
  url: string;
  name?: string | null;
  mime?: string | null;
  caption?: string | null;
  date: string;
  commentCount: number;
  viewCount: number;
  comments?: NbAttachmentComment[];
  viewers?: NbAttachmentViewer[];
};

export type NbEntry = {
  id: number;
  content: string;
  author: string | null;
  authorDept?: string | null;
  authorGradYear?: string | null;
  date: string;
  updatedAt?: string | null;
  firstEditedAt?: string | null;
  lastEditedAt?: string | null;
  votes: number;
  revisionCount?: number;
  title?: string | null;
  titleId?: number | null;
  slug?: string | null;
  attachments?: NbAttachment[];
};

export type NbRevision = {
  id: number;
  field: string;
  oldValue: string | null;
  newValue: string | null;
  date: string;
  username: string | null;
};

export type NbTitleDetail = {
  id: number;
  title: string;
  slug: string;
  entries: NbEntry[];
};

export type NbConversation = {
  username: string;
  fullName?: string | null;
  lastMessage: string;
  date: string;
  unreadCount: number;
};

export type NbMessage = {
  id: number;
  from: string | null;
  to: string | null;
  content: string;
  date: string;
  isRead?: boolean;
};

export type NbNotification = {
  id: number;
  type: string;
  user: string | null;
  content: string | null;
  date: string;
  isRead?: boolean;
};

type ApiError = Error & { status?: number; code?: string };

function getToken(): string {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function getStoredUser(): NbUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as NbUser) : null;
  } catch {
    return null;
  }
}

export function setSession(token: string, user: NbUser) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '';
  const dt = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(dt.getTime())) return String(value);
  return dt.toLocaleString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).replace(/\s+/g, '\u00a0');
}

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function formatDay(dt: Date) {
  return `${pad2(dt.getDate())}.${pad2(dt.getMonth() + 1)}.${dt.getFullYear()}`;
}

function formatClock(dt: Date) {
  return `${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`;
}

export function formatEditRange(
  first?: string | Date | null,
  last?: string | Date | null,
): string {
  const parse = (value: string | Date | null | undefined) => {
    if (!value) return null;
    const dt = value instanceof Date ? value : new Date(value);
    return Number.isNaN(dt.getTime()) ? null : dt;
  };
  const start = parse(first);
  const end = parse(last) || start;
  if (!start || !end) return '';
  const sameDay =
    start.getFullYear() === end.getFullYear()
    && start.getMonth() === end.getMonth()
    && start.getDate() === end.getDate();
  const sameMinute = sameDay && start.getHours() === end.getHours() && start.getMinutes() === end.getMinutes();
  if (sameMinute) return `${formatDay(start)}\u00a0${formatClock(start)}`;
  if (sameDay) return `${formatDay(start)}\u00a0${formatClock(start)}\u00a0~\u00a0${formatClock(end)}`;
  return `${formatDay(start)}\u00a0${formatClock(start)}\u00a0~\u00a0${formatDay(end)}\u00a0${formatClock(end)}`;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers || {});
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const token = getToken();
  if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (res.status === 204) return undefined as T;

  const text = await res.text();
  let data: any = null;
    if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      const looksHtml = /<!DOCTYPE|<html/i.test(text);
      data = { error: looksHtml ? 'Sunucu hatası. Lütfen tekrar dene.' : text };
    }
  }

  if (!res.ok) {
    const err: ApiError = new Error(data?.error || `İstek başarısız (${res.status})`);
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }

  return data as T;
}

export const api = {
  getTitles: (q = '', page = 1) =>
    request<{ items: NbTitle[]; page?: number; perPage?: number; total?: number }>(
      `/titles?page=${page}${q ? `&q=${encodeURIComponent(q)}` : ''}`,
    ),
  getTitle: (idOrSlug: string | number, sort: 'new' | 'old' = 'old') =>
    request<NbTitleDetail>(`/titles/${encodeURIComponent(String(idOrSlug))}?sort=${sort}`),
  createTitle: (title: string) =>
    request<NbTitle>('/titles', { method: 'POST', body: JSON.stringify({ title }) }),
  createEntry: (titleId: string | number, content: string) =>
    request<NbEntry>(`/titles/${encodeURIComponent(String(titleId))}/entries`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),
  getEntry: (entryId: number) => request<NbEntry>(`/entries/${entryId}`),
  updateEntry: (entryId: number, content: string) =>
    request<NbEntry>(`/entries/${entryId}`, {
      method: 'PATCH',
      body: JSON.stringify({ content }),
    }),
  getRevisions: (entryId: number) =>
    request<{ items: NbRevision[] }>(`/entries/${entryId}/revisions`),
  addAttachment: (
    entryId: number,
    payload:
      | { kind: 'image'; image: string; caption?: string }
      | { kind: 'file'; file: string; name?: string; caption?: string }
      | { kind: 'link'; url: string; caption?: string },
  ) =>
    request<NbAttachment>(`/entries/${entryId}/attachments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getAttachment: (id: number) => request<NbAttachment>(`/attachments/${id}`),
  commentAttachment: (id: number, content: string) =>
    request<NbAttachmentComment>(`/attachments/${id}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),
  deleteAttachment: (id: number) => request<void>(`/attachments/${id}`, { method: 'DELETE' }),
  getPopular: (limit = 25) =>
    request<{ items: NbEntry[] }>(`/entries/popular?limit=${limit}`),
  getBadi: (limit = 40) =>
    request<{ items: NbEntry[] }>(`/entries/badi?limit=${limit}`),
  vote: (entryId: number, direction: 'up' | 'down') =>
    request<{ score: number; vote: string }>(`/entries/${entryId}/vote`, {
      method: 'POST',
      body: JSON.stringify({ direction }),
    }),
  unvote: (entryId: number) =>
    request<{ score: number; vote: null }>(`/entries/${entryId}/vote`, { method: 'DELETE' }),
  favorite: (entryId: number) =>
    request<{ favorited: boolean }>(`/entries/${entryId}/favorite`, { method: 'POST' }),
  unfavorite: (entryId: number) =>
    request<{ favorited: boolean }>(`/entries/${entryId}/favorite`, { method: 'DELETE' }),
  getFavorites: () => request<{ items: NbEntry[] }>('/me/favorites'),
  getUser: (username: string, withEntries = false) =>
    request<NbUser & { entries?: NbEntry[] }>(
      `/users/${encodeURIComponent(username)}${withEntries ? '?with_entries=1' : ''}`
    ),
  follow: (username: string) =>
    request<{ following: boolean; followerCount: number }>(
      `/users/${encodeURIComponent(username)}/follow`,
      { method: 'POST' }
    ),
  unfollow: (username: string) =>
    request<{ following: boolean; followerCount: number }>(
      `/users/${encodeURIComponent(username)}/follow`,
      { method: 'DELETE' }
    ),
  login: (email: string, password: string) =>
    request<{ token: string; user: NbUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  signup: (payload: { username: string; email: string; password: string; termsAccepted: boolean; termsVersion: string }) =>
    request<{ ok: boolean; message: string; email: string }>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  verifyEmail: (token: string) =>
    request<{ ok: boolean; message: string; token: string; user: NbUser }>('/auth/verify', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),
  resendVerification: (email: string) =>
    request<{ ok: boolean; message: string }>('/auth/resend', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  forgotPassword: (email: string) =>
    request<{ ok: boolean; message: string }>('/auth/forgot', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  resetPassword: (token: string, password: string) =>
    request<{ ok: boolean; message: string }>('/auth/reset', {
      method: 'POST',
      body: JSON.stringify({ token, password }),
    }),
  logout: () => request<void>('/auth/logout', { method: 'POST' }),
  me: () => request<NbUser>('/me'),
  updateMe: (payload: Record<string, string | null>) =>
    request<NbUser>('/me', { method: 'PATCH', body: JSON.stringify(payload) }),
  getPhotos: (username: string) =>
    request<{ items: NbPhoto[] }>(`/users/${encodeURIComponent(username)}/photos`),
  uploadPhoto: (username: string, image: string, caption = '') =>
    request<NbPhoto>(`/users/${encodeURIComponent(username)}/photos`, {
      method: 'POST',
      body: JSON.stringify({ image, caption }),
    }),
  getPhoto: (id: number) => request<NbPhoto>(`/photos/${id}`),
  commentPhoto: (id: number, content: string) =>
    request<NbPhotoComment>(`/photos/${id}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),
  deletePhoto: (id: number) => request<void>(`/photos/${id}`, { method: 'DELETE' }),
  getMessages: () => request<{ items: NbConversation[] }>('/messages'),
  getConversation: (username: string) =>
    request<{ items: NbMessage[] }>(`/messages/${encodeURIComponent(username)}`),
  sendMessage: (username: string, content: string) =>
    request<NbMessage>(`/messages/${encodeURIComponent(username)}`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),
  getNotifications: () =>
    request<{ items: NbNotification[]; unreadCount: number }>('/notifications'),
  markNotificationsRead: () => request<void>('/notifications', { method: 'POST' }),
};
