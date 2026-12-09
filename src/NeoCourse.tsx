import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import Avatar from './Avatar';
import MathView, { MathProvider, MathText } from './MathView';
import {
  api,
  decodeText,
  type NbCourse,
  type NbCourseFame,
  type NbCourseFriend,
  type NbCourseLang,
  type NbCourseLesson,
  type NbCourseProgress,
  type NbCourseQuestion,
} from './api';
import './neocourse.css';

const LANG_KEY = 'nb_neocourse_lang';

const UI = {
  en: {
    courses: 'courses',
    search: 'search courses…',
    chapter: 'chapter',
    questions: 'questions',
    loading: 'loading…',
    notFound: 'lesson not found.',
    noCourse: 'no matching course.',
    friends: 'friends XP',
    loginBoard: 'sign in',
    loginBoardRest: ' to see the board.',
    emptyBoard: 'no XP yet. land the first correct answer.',
    check: 'check',
    loginSolve: 'sign in to solve',
    continue: 'continue',
    retry: 'try again',
    correctXp: (n: number) => `correct · +${n} XP`,
    correctHad: 'correct · you already had XP here',
    wrong: 'wrong · try again',
    doneTitle: 'chapter done',
    doneBody: (xp: number) => `you collected ${xp} XP on this topic.`,
    backCourse: 'back to course',
    restart: 'start over',
    restartHint: 'practice again — no extra XP',
    practice: 'practice',
    noQuestions: 'no questions.',
    beta: 'This section is in testing.',
    fame: 'hall of fame',
    fameEmpty: 'no XP on the board yet.',
  },
  tr: {
    courses: 'dersler',
    search: 'kurs ara…',
    chapter: 'bölüm',
    questions: 'soru',
    loading: 'yükleniyor…',
    notFound: 'ders bulunamadı.',
    noCourse: 'eşleşen kurs yok.',
    friends: 'arkadaş XP',
    loginBoard: 'giriş yap',
    loginBoardRest: ' ki sıralamayı gör.',
    emptyBoard: 'henüz XP yok. ilk doğru cevap sende olsun.',
    check: 'kontrol et',
    loginSolve: 'giriş yapıp çöz',
    continue: 'devam',
    retry: 'tekrar dene',
    correctXp: (n: number) => `doğru · +${n} XP`,
    correctHad: 'doğru · bu sorudan XP’n zaten vardı',
    wrong: 'yanlış · bir daha dene',
    doneTitle: 'bölüm bitti',
    doneBody: (xp: number) => `bu konuda ${xp} XP topladın.`,
    backCourse: 'derse dön',
    restart: 'yeni baştan',
    restartHint: 'tekrar çöz — ekstra XP yok',
    practice: 'pratik',
    noQuestions: 'soru yok.',
    beta: 'Bu bölüm test aşamasındadır.',
    fame: 'hall of fame',
    fameEmpty: 'henüz XP tablosu boş.',
  },
} as const;

function coursePathParts(pathname: string) {
  const bits = pathname.replace(/^\/neocourse\/?/i, '').split('/').filter(Boolean);
  return {
    courseId: bits[0] ? decodeURIComponent(bits[0]) : undefined,
    chapterId: bits[1] ? decodeURIComponent(bits[1]) : undefined,
  };
}

function readLang(): NbCourseLang {
  try {
    const raw = localStorage.getItem(LANG_KEY);
    if (raw === 'tr' || raw === 'en') return raw;
  } catch {
    /* ignore */
  }
  return 'tr';
}

function courseMatches(course: NbCourse, q: string) {
  if (!q) return true;
  const hay = [
    course.code,
    course.title,
    course.titleEn,
    course.titleTr,
    course.blurb,
    ...(course.chapters || []).flatMap((ch) => [ch.title, ch.titleEn, ch.titleTr, ch.blurb]),
  ]
    .filter(Boolean)
    .join(' ')
    .toLocaleLowerCase('tr');
  return hay.includes(q);
}

export default function NeoCourse({
  isLoggedIn,
  onLogin,
}: {
  isLoggedIn: boolean;
  onLogin: () => void;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { courseId, chapterId } = coursePathParts(location.pathname);
  const [lang, setLang] = useState<NbCourseLang>(readLang);
  const [query, setQuery] = useState('');
  const [courses, setCourses] = useState<NbCourse[]>([]);
  const [fame, setFame] = useState<NbCourseFame[]>([]);
  const [loading, setLoading] = useState(true);
  const [lesson, setLesson] = useState<NbCourseLesson | null>(null);
  const [questions, setQuestions] = useState<NbCourseQuestion[]>([]);
  const [progress, setProgress] = useState<NbCourseProgress | null>(null);
  const [friends, setFriends] = useState<NbCourseFriend[]>([]);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ correct: boolean; explain: string; xpGained: number } | null>(null);
  const [flashXp, setFlashXp] = useState<number | null>(null);
  const [replay, setReplay] = useState(false);
  const [replayStep, setReplayStep] = useState(0);

  const t = UI[lang];
  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr');
    return courses.filter((c) => courseMatches(c, q));
  }, [courses, query]);

  const activeCourse = useMemo(
    () => filtered.find((c) => c.id === courseId) || courses.find((c) => c.id === (courseId || 'math120')) || filtered[0] || courses[0] || null,
    [courses, filtered, courseId],
  );

  const lessonId = !chapterId
    ? null
    : chapterId === '14.3' || chapterId === '14-3'
      ? 'math120-14-3'
      : `math120-${chapterId}`;

  const changeLang = (next: NbCourseLang) => {
    setLang(next);
    try { localStorage.setItem(LANG_KEY, next); } catch { /* ignore */ }
  };

  useEffect(() => {
    let live = true;
    setLoading(true);
    api.getCourses(lang)
      .then((res) => {
        if (!live) return;
        setCourses(res.courses || []);
        setFame(res.fame || []);
      })
      .catch(() => {
        if (live) {
          setCourses([]);
          setFame([]);
        }
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [isLoggedIn, lang]);

  useEffect(() => {
    // Only auto-pick the first course on the bare /neocourse landing — never fight leaving the section.
    const bare = location.pathname === '/neocourse' || location.pathname === '/neocourse/';
    if (bare && !courseId && courses[0]) {
      navigate(`/neocourse/${courses[0].id}`, { replace: true });
    }
  }, [courseId, courses, navigate, location.pathname]);

  useEffect(() => {
    if (!lessonId) {
      setLesson(null);
      setQuestions([]);
      setProgress(null);
      setFriends([]);
      setIndex(0);
      setPicked(null);
      setResult(null);
      setReplay(false);
      setReplayStep(0);
      return;
    }
    let live = true;
    setBusy(true);
    setReplay(false);
    setReplayStep(0);
    api.getCourseLesson(lessonId, lang)
      .then((res) => {
        if (!live) return;
        const list = res.questions || [];
        setLesson(res.lesson);
        setQuestions(list);
        setProgress(res.progress);
        setFriends(res.friends || []);
        const answered = new Set(res.progress?.answered || []);
        const firstOpen = list.findIndex((q) => !answered.has(q.id));
        setIndex(firstOpen < 0 ? Math.max(0, list.length - 1) : firstOpen);
        setPicked(null);
        setResult(null);
      })
      .catch(() => {
        if (!live) return;
        setLesson(null);
        setQuestions([]);
      })
      .finally(() => {
        if (live) setBusy(false);
      });
    return () => {
      live = false;
    };
  }, [lessonId, isLoggedIn, lang]);

  const question = questions[index] || null;
  const answeredSet = useMemo(() => new Set(progress?.answered || []), [progress]);
  const doneCount = answeredSet.size;
  const total = progress?.totalQuestions || questions.length || 1;
  const barCount = replay ? replayStep : doneCount;
  const pct = Math.min(100, Math.round((barCount / Math.max(1, total)) * 100));
  const finished = !replay && questions.length > 0 && doneCount >= questions.length;

  const startOver = () => {
    setReplay(true);
    setReplayStep(0);
    setIndex(0);
    setPicked(null);
    setResult(null);
  };

  const submit = async () => {
    if (!lessonId || !question || picked === null || busy) return;
    if (!isLoggedIn) {
      onLogin();
      return;
    }
    setBusy(true);
    try {
      const res = await api.answerCourseQuestion(lessonId, question.id, picked, lang, replay);
      setResult({ correct: res.correct, explain: res.explain, xpGained: res.xpGained });
      setProgress(res.progress);
      setFriends(res.friends || []);
      if (res.xpGained > 0) {
        setFlashXp(res.xpGained);
        window.setTimeout(() => setFlashXp(null), 1400);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'error';
      setResult({ correct: false, explain: message, xpGained: 0 });
    } finally {
      setBusy(false);
    }
  };

  const next = () => {
    if (!result) return;
    const wasCorrect = result.correct;
    const currentId = question?.id;
    setResult(null);
    setPicked(null);
    if (!wasCorrect) return;

    if (replay) {
      const step = replayStep + 1;
      setReplayStep(step);
      if (step >= questions.length) {
        setReplay(false);
        return;
      }
      setIndex(step);
      return;
    }

    const latest = new Set(progress?.answered || []);
    if (currentId) latest.add(currentId);
    const nextIdx = questions.findIndex((q, i) => i > index && !latest.has(q.id));
    if (nextIdx >= 0) {
      setIndex(nextIdx);
      return;
    }
    const anyOpen = questions.findIndex((q) => !latest.has(q.id));
    if (anyOpen >= 0) setIndex(anyOpen);
  };

  return (
    <MathProvider>
    <section className="nc-stage">
      <aside className="nc-side" aria-label={t.courses}>
        <div className="nc-side-head">
          <span>{t.courses}</span>
          <div className="nc-lang" role="group" aria-label="language">
            <button type="button" className={lang === 'tr' ? 'is-on' : ''} onClick={() => changeLang('tr')}>TR</button>
            <button type="button" className={lang === 'en' ? 'is-on' : ''} onClick={() => changeLang('en')}>EN</button>
          </div>
        </div>
        <label className="nc-search">
          <Search size={14} strokeWidth={1.8} aria-hidden="true" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.search}
            aria-label={t.search}
          />
        </label>
        <div className="nc-course-list">
          {loading && courses.length === 0 ? (
            <p className="nbk-note" style={{ padding: '0 14px' }}>{t.loading}</p>
          ) : filtered.length === 0 ? (
            <p className="nbk-note" style={{ padding: '0 14px' }}>{t.noCourse}</p>
          ) : (
            filtered.map((course) => (
              <button
                key={course.id}
                type="button"
                className={`nc-course ${activeCourse?.id === course.id ? 'is-on' : ''}`}
                onClick={() => navigate(`/neocourse/${course.id}`)}
              >
                <strong>{course.code}</strong>
                <span>{course.title}</span>
              </button>
            ))
          )}
        </div>
      </aside>

      <div className="nc-main">
        <p className="nc-beta" role="status">{t.beta}</p>
        {!lessonId && activeCourse && (
          <div className="nc-home">
            <div className="nc-home-main">
              <div className="nc-hero">
                <h1>{activeCourse.code}</h1>
                <p><MathText text={activeCourse.blurb} /></p>
              </div>
              <div className="nc-chapters">
                {activeCourse.chapters.map((ch) => (
                  <button
                    key={ch.lessonId}
                    type="button"
                    className="nc-chapter"
                    onClick={() => navigate(`/neocourse/${activeCourse.id}/${encodeURIComponent(ch.id)}`)}
                  >
                    <span>
                      <em>{t.chapter} {ch.id}</em>
                      <strong><MathText text={ch.title} /></strong>
                      <span className="nc-meta">
                        <MathText text={ch.blurb} /> · {ch.questionCount} {t.questions}
                      </span>
                    </span>
                    <span className="nc-xp-pill">{ch.xp} XP</span>
                  </button>
                ))}
              </div>
            </div>
            <aside className="nc-fame" aria-label={t.fame}>
              <h3>{t.fame}</h3>
              {fame.length === 0 ? (
                <p className="nc-gate">{t.fameEmpty}</p>
              ) : (
                fame.map((f) => (
                  <div key={f.username} className={`nc-friend ${f.me ? 'is-me' : ''}`}>
                    <span className="nc-rank">{f.rank}</span>
                    <Avatar name={decodeText(f.username)} src={f.avatar} size={28} />
                    <span>@{decodeText(f.username)}{f.me ? (lang === 'tr' ? ' (sen)' : ' (you)') : ''}</span>
                    <span className="nc-xp">{f.xp}</span>
                  </div>
                ))
              )}
            </aside>
          </div>
        )}

        {lessonId && (
          <>
            <button type="button" className="nc-back" onClick={() => navigate(`/neocourse/${activeCourse?.id || 'math120'}`)}>
              ← {activeCourse?.code || 'MATH 120'}
            </button>
            {!lesson ? (
              <p className="nc-empty">{busy ? t.loading : t.notFound}</p>
            ) : (
              <div className="nc-lesson">
                <div className="nc-drill">
                  <div className="nc-progress" aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>
                  <div className="nc-drill-top">
                    <h2>
                      {lesson.courseCode} · {lesson.chapterId} · <MathText text={lesson.title} />
                      {replay ? <span className="nc-practice-tag"> · {t.practice}</span> : null}
                    </h2>
                    <span>
                      {barCount}/{total} · {progress?.xp || 0} XP
                      {flashXp ? ` · +${flashXp}` : ''}
                    </span>
                  </div>

                  {finished ? (
                    <div className="nc-done">
                      <h3>{t.doneTitle}</h3>
                      <p>{t.doneBody(progress?.xp || 0)}</p>
                      <div className="nc-actions" style={{ justifyContent: 'center' }}>
                        <button type="button" className="nb-btn" onClick={startOver} title={t.restartHint}>
                          {t.restart}
                        </button>
                        <button type="button" className="nb-ghost" onClick={() => navigate(`/neocourse/${activeCourse?.id || 'math120'}`)}>
                          {t.backCourse}
                        </button>
                      </div>
                      <p className="nc-restart-hint">{t.restartHint}</p>
                    </div>
                  ) : !question ? (
                    <p className="nc-empty">{t.noQuestions}</p>
                  ) : (
                    <div className="nc-q">
                      <p className="nc-q-prompt"><MathText text={question.prompt} /></p>
                      {question.math && (
                        <div className="nc-q-math">
                          <MathView tex={question.math} display />
                        </div>
                      )}
                      <div className="nc-choices">
                        {question.choices.map((choice, i) => {
                          let cls = 'nc-choice';
                          if (picked === i) cls += ' is-picked';
                          if (result) {
                            if (result.correct && picked === i) cls += ' is-good';
                            if (!result.correct && picked === i) cls += ' is-bad';
                          }
                          return (
                            <button
                              key={`${question.id}-${lang}-${i}`}
                              type="button"
                              className={cls}
                              disabled={!!result || busy}
                              onClick={() => setPicked(i)}
                            >
                              <MathText text={choice} />
                            </button>
                          );
                        })}
                      </div>
                      {result && (
                        <div className={`nc-feedback ${result.correct ? 'is-good' : 'is-bad'}`}>
                          {result.correct
                            ? (result.xpGained > 0 ? t.correctXp(result.xpGained) : t.correctHad)
                            : t.wrong}
                          <div style={{ marginTop: 6 }}><MathText text={result.explain} /></div>
                        </div>
                      )}
                      <div className="nc-actions">
                        {!result ? (
                          <button type="button" className="nb-btn" disabled={picked === null || busy} onClick={submit}>
                            {isLoggedIn ? t.check : t.loginSolve}
                          </button>
                        ) : (
                          <button type="button" className="nb-btn" onClick={next}>
                            {result.correct ? t.continue : t.retry}
                          </button>
                        )}
                        {!finished && doneCount > 0 && (
                          <button type="button" className="nb-ghost" onClick={startOver} title={t.restartHint}>
                            {t.restart}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <aside className="nc-friends" aria-label={t.friends}>
                  <h3>{t.friends}</h3>
                  {!isLoggedIn ? (
                    <p className="nc-gate">
                      <button type="button" className="nb-link" onClick={onLogin}>{t.loginBoard}</button>
                      {t.loginBoardRest}
                    </p>
                  ) : friends.length === 0 ? (
                    <p className="nc-gate">{t.emptyBoard}</p>
                  ) : (
                    friends.map((f) => (
                      <div key={f.username} className={`nc-friend ${f.me ? 'is-me' : ''}`}>
                        <Avatar name={decodeText(f.username)} src={f.avatar} size={28} />
                        <span>@{decodeText(f.username)}{f.me ? (lang === 'tr' ? ' (sen)' : ' (you)') : ''}</span>
                        <span className="nc-xp">{f.xp}</span>
                      </div>
                    ))
                  )}
                </aside>
              </div>
            )}
          </>
        )}
      </div>
    </section>
    </MathProvider>
  );
}
