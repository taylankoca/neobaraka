import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Avatar from './Avatar';
import MathView from './MathView';
import {
  api,
  decodeText,
  type NbCourse,
  type NbCourseFriend,
  type NbCourseLesson,
  type NbCourseProgress,
  type NbCourseQuestion,
} from './api';
import './neocourse.css';

function TexBits({ text }: { text: string }) {
  if (!text.includes('\\')) return <>{text}</>;
  return <MathView tex={text} display={false} />;
}

function coursePathParts(pathname: string) {
  const bits = pathname.replace(/^\/neocourse\/?/i, '').split('/').filter(Boolean);
  return {
    courseId: bits[0] ? decodeURIComponent(bits[0]) : undefined,
    chapterId: bits[1] ? decodeURIComponent(bits[1]) : undefined,
  };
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
  const [courses, setCourses] = useState<NbCourse[]>([]);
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

  const activeCourse = useMemo(
    () => courses.find((c) => c.id === (courseId || 'math120')) || courses[0] || null,
    [courses, courseId],
  );

  const lessonId = !chapterId
    ? null
    : chapterId === '14.3' || chapterId === '14-3'
      ? 'math120-14-3'
      : `math120-${chapterId}`;

  useEffect(() => {
    let live = true;
    setLoading(true);
    api.getCourses()
      .then((res) => {
        if (!live) return;
        setCourses(res.courses || []);
      })
      .catch(() => {
        if (live) setCourses([]);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [isLoggedIn]);

  useEffect(() => {
    if (!courseId && courses[0]) {
      navigate(`/neocourse/${courses[0].id}`, { replace: true });
    }
  }, [courseId, courses, navigate]);

  useEffect(() => {
    if (!lessonId) {
      setLesson(null);
      setQuestions([]);
      setProgress(null);
      setFriends([]);
      setIndex(0);
      setPicked(null);
      setResult(null);
      return;
    }
    let live = true;
    setBusy(true);
    api.getCourseLesson(lessonId)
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
  }, [lessonId, isLoggedIn]);

  const question = questions[index] || null;
  const answeredSet = useMemo(() => new Set(progress?.answered || []), [progress]);
  const doneCount = answeredSet.size;
  const total = progress?.totalQuestions || questions.length || 1;
  const pct = Math.min(100, Math.round((doneCount / Math.max(1, total)) * 100));
  const finished = questions.length > 0 && doneCount >= questions.length;

  const submit = async () => {
    if (!lessonId || !question || picked === null || busy) return;
    if (!isLoggedIn) {
      onLogin();
      return;
    }
    setBusy(true);
    try {
      const res = await api.answerCourseQuestion(lessonId, question.id, picked);
      setResult({ correct: res.correct, explain: res.explain, xpGained: res.xpGained });
      setProgress(res.progress);
      setFriends(res.friends || []);
      if (res.xpGained > 0) {
        setFlashXp(res.xpGained);
        window.setTimeout(() => setFlashXp(null), 1400);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'cevap gönderilemedi';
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
    <section className="nc-stage">
      <aside className="nc-side" aria-label="dersler">
        <div className="nc-side-head">dersler</div>
        {loading && courses.length === 0 ? (
          <p className="nbk-note" style={{ padding: '0 14px' }}>yükleniyor…</p>
        ) : (
          courses.map((course) => (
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
      </aside>

      <div className="nc-main">
        {!lessonId && activeCourse && (
          <>
            <div className="nc-hero">
              <h1>{activeCourse.code}</h1>
              <p>{activeCourse.blurb}</p>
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
                    <em>chapter {ch.id}</em>
                    <strong>{ch.title}</strong>
                    <span className="nc-meta">{ch.blurb} · {ch.questionCount} soru</span>
                  </span>
                  <span className="nc-xp-pill">{ch.xp} XP</span>
                </button>
              ))}
            </div>
          </>
        )}

        {lessonId && (
          <>
            <button type="button" className="nc-back" onClick={() => navigate(`/neocourse/${activeCourse?.id || 'math120'}`)}>
              ← {activeCourse?.code || 'MATH 120'}
            </button>
            {!lesson ? (
              <p className="nc-empty">{busy ? 'ders yükleniyor…' : 'ders bulunamadı.'}</p>
            ) : (
              <div className="nc-lesson">
                <div className="nc-drill">
                  <div className="nc-progress" aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>
                  <div className="nc-drill-top">
                    <h2>{lesson.courseCode} · {lesson.chapterId} · {lesson.title}</h2>
                    <span>{doneCount}/{total} · {progress?.xp || 0} XP{flashXp ? ` · +${flashXp}` : ''}</span>
                  </div>

                  {finished ? (
                    <div className="nc-done">
                      <h3>chapter bitti</h3>
                      <p>bu konuda {progress?.xp || 0} XP topladın. arkadaş tablosundan kıyasla.</p>
                      <button type="button" className="nb-btn" onClick={() => navigate(`/neocourse/${activeCourse?.id || 'math120'}`)}>
                        derse dön
                      </button>
                    </div>
                  ) : !question ? (
                    <p className="nc-empty">soru yok.</p>
                  ) : (
                    <div className="nc-q">
                      <p className="nc-q-prompt">{question.prompt}</p>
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
                              key={`${question.id}-${i}`}
                              type="button"
                              className={cls}
                              disabled={!!result || busy}
                              onClick={() => setPicked(i)}
                            >
                              <TexBits text={choice} />
                            </button>
                          );
                        })}
                      </div>
                      {result && (
                        <div className={`nc-feedback ${result.correct ? 'is-good' : 'is-bad'}`}>
                          {result.correct
                            ? (result.xpGained > 0 ? `doğru · +${result.xpGained} XP` : 'doğru · bu sorudan XP’n zaten vardı')
                            : 'yanlış · bir daha dene'}
                          <div style={{ marginTop: 6 }}>{result.explain}</div>
                        </div>
                      )}
                      <div className="nc-actions">
                        {!result ? (
                          <button type="button" className="nb-btn" disabled={picked === null || busy} onClick={submit}>
                            {isLoggedIn ? 'kontrol et' : 'giriş yapıp çöz'}
                          </button>
                        ) : (
                          <button type="button" className="nb-btn" onClick={next}>
                            {result.correct ? 'devam' : 'tekrar dene'}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <aside className="nc-friends" aria-label="arkadaş XP">
                  <h3>arkadaş XP</h3>
                  {!isLoggedIn ? (
                    <p className="nc-gate">
                      sıralamayı görmek için{' '}
                      <button type="button" className="nb-link" onClick={onLogin}>giriş yap</button>.
                    </p>
                  ) : friends.length === 0 ? (
                    <p className="nc-gate">henüz XP yok. ilk doğru cevap sende olsun.</p>
                  ) : (
                    friends.map((f) => (
                      <div key={f.username} className={`nc-friend ${f.me ? 'is-me' : ''}`}>
                        <Avatar name={decodeText(f.username)} src={f.avatar} size={28} />
                        <span>@{decodeText(f.username)}{f.me ? ' (sen)' : ''}</span>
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
  );
}
