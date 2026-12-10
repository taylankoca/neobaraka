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
  avatar?: string | null;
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
  favoriteCount?: number;
  favoredEntries?: NbFavoredEntry[];
};

export type NbPerson = {
  username: string;
  fullName?: string | null;
  dept?: string | null;
  gradYear?: string | null;
  avatar?: string | null;
  commentCount: number;
};

export type NbWallComment = {
  id: number;
  content: string;
  author: string | null;
  authorDept?: string | null;
  authorGradYear?: string | null;
  authorAvatar?: string | null;
  date: string;
  updatedAt?: string | null;
  firstEditedAt?: string | null;
  lastEditedAt?: string | null;
  votes?: number;
  revisionCount?: number;
  mine?: boolean;
  canDelete?: boolean;
  favorited?: boolean;
  profile?: string | null;
  deletedAt?: string | null;
  kind?: 'comment';
};

export type NbFavoredEntry = {
  id: number;
  title?: string | null;
  titleId?: number | null;
  excerpt?: string;
  favoriteCount: number;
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
  authorAvatar?: string | null;
  anonymous?: boolean;
  mine?: boolean;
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
  deletedAt?: string | null;
  kind?: 'entry';
};

export type NbTrash = {
  entries: NbEntry[];
  comments: NbWallComment[];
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
  redirect?: boolean;
  fromId?: number;
  fromTitle?: string;
  fromSlug?: string;
  soleBkz?: boolean;
  toId?: number;
  toTitle?: string;
  toSlug?: string;
};

export type NbConversation = {
  username: string;
  fullName?: string | null;
  lastMessage: string;
  date: string;
  unreadCount: number;
};

export type NbReactionKey = 'like' | 'dislike' | 'love' | 'haha' | 'wow' | 'sad' | 'thanks' | 'fire';

export type NbReactions = {
  counts: Partial<Record<NbReactionKey, number>>;
  users?: Partial<Record<NbReactionKey, string[]>>;
  mine: NbReactionKey | null;
};

export type NbMessage = {
  id: number;
  from: string | null;
  to: string | null;
  content: string;
  date: string;
  isRead?: boolean;
  parentId?: number | null;
  reactions?: NbReactions;
};

export type NbChannelLine = {
  id: number;
  nick: string;
  kind: 'say' | 'action';
  content: string;
  date: string;
  parentId?: number | null;
  reactions?: NbReactions;
};

export type NbNick = {
  username: string;
  online: boolean;
  lastAt: string | null;
};

export type NbNotification = {
  id: number;
  type: string;
  user: string | null;
  content: string | null;
  date: string;
  isRead?: boolean;
  entryId?: number;
  titleId?: number;
  title?: string;
  slug?: string;
};

export type NbCourseLang = 'en' | 'tr';

export type NbCourseChapter = {
  id: string;
  lessonId: string;
  title: string;
  titleEn?: string;
  titleTr?: string;
  blurb: string;
  questionCount: number;
  xp: number;
};

export type NbCourse = {
  id: string;
  code: string;
  title: string;
  titleEn?: string;
  titleTr?: string;
  blurb: string;
  chapters: NbCourseChapter[];
};

export type NbCourseLesson = {
  courseId: string;
  courseCode: string;
  courseTitle: string;
  chapterId: string;
  lessonId: string;
  title: string;
  blurb: string;
};

export type NbCourseQuestion = {
  id: string;
  prompt: string;
  math: string | null;
  choices: string[];
  xp: number;
};

export type NbCourseProgress = {
  xp: number;
  correctCount: number;
  attemptCount: number;
  answered: string[];
  totalQuestions: number;
};

export type NbCourseFriend = {
  username: string;
  avatar: string | null;
  xp: number;
  correctCount: number;
  me: boolean;
};

export type NbCourseFame = NbCourseFriend & {
  rank: number;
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

const TURKEY_TZ = 'Europe/Istanbul';

function parseInstant(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const raw = value.trim();
  if (!raw) return null;
  const zoned = /[zZ]$/.test(raw) || /[+-]\d{2}:?\d{2}$/.test(raw);
  const naive = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(raw);
  const dt = new Date(zoned || !naive ? raw : `${raw.replace(' ', 'T')}Z`);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function turkeyParts(dt: Date) {
  const bag: Record<string, string> = {};
  for (const part of new Intl.DateTimeFormat('en-GB', {
    timeZone: TURKEY_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(dt)) {
    if (part.type !== 'literal') bag[part.type] = part.value;
  }
  if (bag.hour === '24') bag.hour = '00';
  return bag;
}

function turkeyStamp(dt: Date) {
  const p = turkeyParts(dt);
  return `${p.day}.${p.month}.${p.year}\u00a0${p.hour}:${p.minute}`;
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '';
  const dt = parseInstant(value);
  if (!dt) return String(value);
  return turkeyStamp(dt);
}

export function timeAgo(value: string | Date | null | undefined): string {
  const dt = parseInstant(value);
  if (!dt) return '';
  const secs = Math.max(0, Math.round((Date.now() - dt.getTime()) / 1000));
  if (secs < 60) return 'şimdi';
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins} dk`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} sa`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} gün`;
  return formatDate(value).split('\u00a0')[0];
}

export function dayBucket(value: string | Date | null | undefined): 'bugün' | 'dün' | 'bu hafta' | 'daha eski' {
  const dt = parseInstant(value);
  if (!dt) return 'daha eski';
  const key = (d: Date) => {
    const p = turkeyParts(d);
    return Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day));
  };
  const diff = Math.round((key(new Date()) - key(dt)) / 86400000);
  if (diff <= 0) return 'bugün';
  if (diff === 1) return 'dün';
  if (diff < 7) return 'bu hafta';
  return 'daha eski';
}

export function formatEditRange(
  first?: string | Date | null,
  last?: string | Date | null,
): string {
  const start = parseInstant(first);
  const end = parseInstant(last) || start;
  if (!start || !end) return '';
  const a = turkeyParts(start);
  const b = turkeyParts(end);
  const sameDay = a.year === b.year && a.month === b.month && a.day === b.day;
  const sameMinute = sameDay && a.hour === b.hour && a.minute === b.minute;
  if (sameMinute) return `${a.day}.${a.month}.${a.year}\u00a0${a.hour}:${a.minute}`;
  if (sameDay) return `${a.day}.${a.month}.${a.year}\u00a0${a.hour}:${a.minute}\u00a0~\u00a0${b.hour}:${b.minute}`;
  return `${turkeyStamp(start)}\u00a0~\u00a0${turkeyStamp(end)}`;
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
  getTitles: (q = '', page = 1, fresh = false) =>
    request<{ items: NbTitle[]; page?: number; perPage?: number; total?: number }>(
      `/titles?page=${page}${q ? `&q=${encodeURIComponent(q)}` : ''}${fresh ? `&_=${Date.now()}` : ''}`,
      fresh ? { cache: 'no-store' } : {},
    ),
  getTitle: (idOrSlug: string | number, sort: 'new' | 'old' = 'old', opts?: { stay?: boolean }) =>
    request<NbTitleDetail>(
      `/titles/${encodeURIComponent(String(idOrSlug))}?sort=${sort}${opts?.stay ? '&stay=1' : ''}`,
    ),
  createTitle: (title: string) =>
    request<NbTitle>('/titles', { method: 'POST', body: JSON.stringify({ title }) }),
  createEntry: (titleId: string | number, content: string, anonymous = false) =>
    request<NbEntry>(`/titles/${encodeURIComponent(String(titleId))}/entries`, {
      method: 'POST',
      body: JSON.stringify({ content, anonymous }),
    }),
  getEntry: (entryId: number) => request<NbEntry>(`/entries/${entryId}`),
  updateEntry: (entryId: number, content: string) =>
    request<NbEntry>(`/entries/${entryId}`, {
      method: 'PATCH',
      body: JSON.stringify({ content }),
    }),
  deleteEntry: (entryId: number) => request<void>(`/entries/${entryId}`, { method: 'DELETE' }),
  getTrash: () => request<NbTrash>('/trash'),
  purgeTrashEntry: (id: number) => request<void>(`/trash/entries/${id}`, { method: 'DELETE' }),
  restoreTrashEntry: (id: number) => request<NbEntry>(`/trash/entries/${id}`, { method: 'POST' }),
  purgeTrashComment: (id: number) => request<void>(`/trash/comments/${id}`, { method: 'DELETE' }),
  restoreTrashComment: (id: number) => request<void>(`/trash/comments/${id}`, { method: 'POST' }),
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
  changePassword: (currentPassword: string, newPassword: string) =>
    request<void>('/auth/password', {
      method: 'PUT',
      body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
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
  setAvatar: (photoId: number | null) =>
    request<{ avatar: string | null }>('/me/avatar', {
      method: 'POST',
      body: JSON.stringify({ photoId }),
    }),
  getNeobook: () => request<{ items: NbPerson[] }>('/neobook'),
  getNeobookPage: (username: string) =>
    request<{ user: NbUser; comments: NbWallComment[] }>(`/neobook/${encodeURIComponent(username)}`),
  postNeobookComment: (username: string, content: string) =>
    request<NbWallComment>(`/neobook/${encodeURIComponent(username)}`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    }),
  deleteNeobookComment: (id: number) => request<void>(`/neobook-comment/${id}`, { method: 'DELETE' }),
  updateNeobookComment: (id: number, content: string) =>
    request<NbWallComment>(`/neobook-comment/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ content }),
    }),
  voteNeobookComment: (id: number, direction: 'up' | 'down') =>
    request<{ score: number; vote: string }>(`/neobook-comment/${id}/vote`, {
      method: 'POST',
      body: JSON.stringify({ direction }),
    }),
  unvoteNeobookComment: (id: number) =>
    request<{ score: number; vote: null }>(`/neobook-comment/${id}/vote`, { method: 'DELETE' }),
  favoriteNeobookComment: (id: number) =>
    request<{ favorited: boolean }>(`/neobook-comment/${id}/favorite`, { method: 'POST' }),
  unfavoriteNeobookComment: (id: number) =>
    request<{ favorited: boolean }>(`/neobook-comment/${id}/favorite`, { method: 'DELETE' }),
  getNeobookCommentRevisions: (id: number) =>
    request<{ items: NbRevision[] }>(`/neobook-comment/${id}/revisions`),
  getMessages: (quiet = false) =>
    request<{ items: NbConversation[] }>(`/messages${quiet ? '?quiet=1' : ''}`),
  getChannel: (after = 0, since = 0) =>
    request<{
      channel: string;
      lines: NbChannelLine[];
      nicks: NbNick[];
      reactions?: Record<string, NbReactions>;
    }>(
      `/chat/zurna${after > 0 ? `?after=${after}${since > 0 ? `&since=${since}` : ''}` : ''}`,
    ),
  postChannel: (content: string, kind: 'say' | 'action' = 'say', parentId?: number | null) =>
    request<NbChannelLine>('/chat/zurna', {
      method: 'POST',
      body: JSON.stringify({ content, kind, ...(parentId ? { parentId } : {}) }),
    }),
  reactChat: (kind: 'line' | 'msg', id: number, reaction: NbReactionKey | null) =>
    request<NbReactions>('/chat/react', {
      method: 'POST',
      body: JSON.stringify({ kind, id, reaction }),
    }),
  peekUnreadMessages: () => request<{ unread: number }>('/messages?peek=1'),
  getConversation: (username: string) =>
    request<{ items: NbMessage[] }>(`/messages/${encodeURIComponent(username)}`),
  sendMessage: (username: string, content: string, parentId?: number | null) =>
    request<NbMessage>(`/messages/${encodeURIComponent(username)}`, {
      method: 'POST',
      body: JSON.stringify({ content, ...(parentId ? { parentId } : {}) }),
    }),
  getNotifications: () =>
    request<{ items: NbNotification[]; unreadCount: number }>('/notifications'),
  getStats: () => request<{ members: number; entries: number }>('/stats'),
  peekUnreadNotifications: () => request<{ unreadCount: number }>('/notifications?peek=1'),
  markNotificationsRead: () => request<void>('/notifications', { method: 'POST' }),
  getCourses: (lang: NbCourseLang = 'en') =>
    request<{ courses: NbCourse[]; fame: NbCourseFame[]; loggedIn: boolean; lang: NbCourseLang }>(
      `/neocourse?lang=${encodeURIComponent(lang)}`,
    ),
  getCourseLesson: (lessonId: string, lang: NbCourseLang = 'en') =>
    request<{
      lesson: NbCourseLesson;
      questions: NbCourseQuestion[];
      progress: NbCourseProgress;
      friends: NbCourseFriend[];
      loggedIn: boolean;
      lang: NbCourseLang;
    }>(`/neocourse/lessons/${encodeURIComponent(lessonId)}?lang=${encodeURIComponent(lang)}`),
  answerCourseQuestion: (
    lessonId: string,
    questionId: string,
    choice: number,
    lang: NbCourseLang = 'en',
    practice = false,
  ) =>
    request<{
      correct: boolean;
      xpGained: number;
      explain: string;
      progress: NbCourseProgress;
      friends: NbCourseFriend[];
    }>(`/neocourse/lessons/${encodeURIComponent(lessonId)}`, {
      method: 'POST',
      body: JSON.stringify({ questionId, choice, lang, practice }),
    }),
};
