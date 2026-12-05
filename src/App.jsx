import React, { useEffect, useRef, useState } from 'react';
import { Home, BookOpen, ClipboardCheck, BarChart3, History, X, ChevronRight, Star, RotateCcw, Trash2, Shuffle, ListOrdered, Play, ArrowLeft, Layers, SlidersHorizontal, AlertCircle } from 'lucide-react';
import Q from './data/questions.json';
import { useStore, useHash, update, getState, go } from './lib/store.js';
import * as L from './lib/logic.js';
import { Markup, Figure, AnswerContent } from './components/Markup.jsx';

const byId = Object.fromEntries(Q.map((q) => [q.id, q]));
const TOTAL = Q.length;
const BLOCKS = [...new Set(Q.map((q) => q.blockId))].sort((a, b) => a - b);
const APP_NAME = 'Тренажёр · 300 вопросов'; // временное название
const fmt = (ts) => new Date(ts).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/* ---------- запуск режимов ---------- */
function start(config) {
  const st = getState();
  const ids = L.pickIds(config, Q, st);
  if (!ids.length) { alert(config.mode === 'mistakes' ? 'Ошибок пока нет.' : config.mode === 'favorites' ? 'В избранном пока пусто.' : 'Нет вопросов.'); return; }
  const cur = st.session;
  if (cur && cur.answers.length < cur.ids.length && !confirm('Текущее незавершённое прохождение будет заменено. Продолжить?')) return;
  update((s) => ({ ...s, session: L.makeSession(config, ids, byId) }));
  go('/quiz');
}

/* ---------- общие компоненты ---------- */
function Bar({ value }) { return <div className="bar"><i style={{ width: `${value}%` }} /></div>; }
function Page({ title, back, children, right }) {
  return (
    <main className="page">
      <header className="top">
        {back ? <button className="icon" aria-label="Назад" onClick={() => go(back)}><ArrowLeft size={22} /></button> : <span />}
        <h1>{title}</h1>{right || <span />}
      </header>{children}
    </main>);
}
function Confirm({ text, ok, onOk, onCancel }) {
  return (
    <div className="modal" onClick={onCancel}><div className="sheet" onClick={(e) => e.stopPropagation()}>
      <p>{text}</p><div className="row"><button className="btn ghost" onClick={onCancel}>Отмена</button><button className="btn danger" onClick={onOk}>{ok}</button></div>
    </div></div>);
}
function Fav({ id }) {
  const { favorites } = useStore(); const on = favorites.includes(id);
  return <button className={`icon star ${on ? 'on' : ''}`} aria-label="В избранное" onClick={() => update((s) => L.toggleFavorite(s, id))}><Star size={22} fill={on ? 'currentColor' : 'none'} /></button>;
}
const QText = ({ q }) => (<><p className="qtext"><Markup text={q.question} /></p><Figure fig={q.figure} /></>);
const Correct = ({ q }) => <div className="correct"><span>Правильный ответ</span><div><AnswerContent a={q.answers.find((a) => a.id === q.correctAnswerId)} /></div></div>;

/* ---------- нижняя навигация ---------- */
const NAV = [['/', Home, 'Главная'], ['/learn', BookOpen, 'Обучение'], ['/exam', ClipboardCheck, 'Экзамен'], ['/stats', BarChart3, 'Статистика'], ['/results', History, 'Результаты']];
function Nav({ path }) {
  return (
    <nav className="nav">{NAV.map(([p, Ic, label]) => {
      const on = p === '/' ? path === '/' : path.startsWith(p);
      return <button key={p} aria-label={label} className={on ? 'on' : ''} onClick={() => go(p)}><Ic size={26} strokeWidth={2} fill={on ? 'currentColor' : 'none'} fillOpacity={on ? 0.22 : 0} /></button>;
    })}</nav>);
}

/* ---------- главная ---------- */
function HomePage() {
  const s = useStore(); const st = L.computeStats(s, Q);
  const learnSession = s.session && s.session.config.mode === 'learn';
  const hasStarted = learnSession || st.studied > 0;
  const cont = () => (learnSession ? go('/quiz') : go('/learn'));
  return (
    <main className="page home">
      <h1 className="brand">{APP_NAME}</h1>
      <section className="card stat">
        <div className="big"><b>{st.studied}</b><span>из {TOTAL} изучено</span></div>
        <Bar value={st.progress} />
        <div className="two"><div><b>{st.accuracy}%</b><span>правильных ответов</span></div><div><b>{st.progress}%</b><span>общий прогресс</span></div></div>
        <button className="btn primary" onClick={cont}><Play size={18} /> {hasStarted ? 'Продолжить обучение' : 'Начать обучение'}</button>
      </section>
      <section className="card mode">
        <BookOpen size={28} className="acc" /><h2>Обучение</h2><p>{BLOCKS.length} блоков по 50 вопросов с проверкой ответа сразу</p>
        <button className="btn primary" onClick={cont}>{hasStarted ? 'Продолжить' : 'Начать обучение'}</button>
      </section>
      <section className="card mode">
        <ClipboardCheck size={28} className="acc" /><h2>Экзамен</h2><p>{Math.min(L.EXAM_SIZE, TOTAL)} случайных вопросов, результат — в конце</p>
        <button className="btn primary" onClick={() => go('/exam')}>Открыть</button>
      </section>
      <div className="links">
        <button className="link" onClick={() => go('/stats')}><BarChart3 size={20} /> Статистика<ChevronRight size={18} /></button>
        <button className="link" onClick={() => go('/results')}><History size={20} /> Мои результаты<ChevronRight size={18} /></button>
        <button className="link" onClick={() => go('/mistakes')}><AlertCircle size={20} /> Мои ошибки{st.mistakes ? <em>{st.mistakes}</em> : null}<ChevronRight size={18} /></button>
        <button className="link" onClick={() => go('/favorites')}><Star size={20} /> Избранное{s.favorites.length ? <em>{s.favorites.length}</em> : null}<ChevronRight size={18} /></button>
        <button className="link" onClick={() => go('/modes')}><Layers size={20} /> Другие режимы<ChevronRight size={18} /></button>
      </div>
    </main>);
}

/* ---------- обучение ---------- */
function LearnPage() {
  const s = useStore(); const st = L.computeStats(s, Q);
  return (
    <Page title="Обучение">
      {BLOCKS.map((b) => { const bs = st.blocks.find((x) => x.block === b); return (
        <button key={b} className="card block" onClick={() => go(`/learn/${b}`)}>
          <div className="bhead"><h2>Блок {b}</h2><span>{bs.progress}%</span></div>
          <p>{bs.total} вопросов · изучено {bs.studied}</p><Bar value={bs.progress} />
        </button>); })}
    </Page>);
}
function OrderPage({ b }) {
  const block = Number(b);
  return (
    <Page title={`Блок ${block}`} back="/learn">
      <p className="hint">Выберите порядок вопросов</p>
      <button className="card choice" onClick={() => start({ mode: 'learn', block, order: 'seq' })}><ListOrdered size={26} className="acc" /><div><h2>По порядку</h2><p>От первого до последнего</p></div></button>
      <button className="card choice" onClick={() => start({ mode: 'learn', block, order: 'rand' })}><Shuffle size={26} className="acc" /><div><h2>Случайный порядок</h2><p>Вопросы блока перемешаны</p></div></button>
    </Page>);
}

/* ---------- экзамен и режимы ---------- */
function ExamPage() {
  const s = useStore(); const exam = s.session && s.session.config.mode === 'exam';
  return (
    <main className="page center">
      <ClipboardCheck size={56} className="acc" />
      <h1>Имитация экзамена</h1><p className="hint">{Math.min(L.EXAM_SIZE, TOTAL)} случайных вопросов из {TOTAL}</p>
      {exam && <button className="btn primary wide" onClick={() => go('/quiz')}>Продолжить экзамен</button>}
      <button className={`btn wide ${exam ? 'ghost' : 'primary'}`} onClick={() => start({ mode: 'exam' })}>Начать экзамен</button>
      <button className="link slim" onClick={() => go('/modes')}>Другие режимы <ChevronRight size={18} /></button>
    </main>);
}
function ModesPage() {
  const s = useStore(); const mis = L.mistakeIds(s).length; const [n, setN] = useState(20);
  return (
    <Page title="Режимы" back="/exam">
      <button className="card choice" onClick={() => start({ mode: 'all' })}><Layers size={26} className="acc" /><div><h2>Все {TOTAL} вопросов</h2><p>Вся база в случайном порядке</p></div></button>
      <section className="card"><div className="choice noborder"><SlidersHorizontal size={26} className="acc" /><div><h2>Пользовательский тест</h2><p>Случайные вопросы из всей базы</p></div></div>
        <div className="custom"><button className="icon" onClick={() => setN(Math.max(1, n - 5))}>−</button>
          <input type="number" min="1" max={TOTAL} value={n} onChange={(e) => setN(Math.max(1, Math.min(TOTAL, Number(e.target.value) || 1)))} />
          <button className="icon" onClick={() => setN(Math.min(TOTAL, n + 5))}>+</button></div>
        <button className="btn primary" onClick={() => start({ mode: 'custom', n })}>Начать ({n})</button></section>
      <button className="card choice" onClick={() => start({ mode: 'mistakes' })}><RotateCcw size={26} className="acc" /><div><h2>Повторение ошибок</h2><p>{mis ? `${mis} вопросов с последним неверным ответом` : 'Ошибок пока нет'}</p></div></button>
      <button className="card choice" onClick={() => start({ mode: 'favorites' })}><Star size={26} className="acc" /><div><h2>Избранные</h2><p>{s.favorites.length ? `${s.favorites.length} вопросов` : 'В избранном пока пусто'}</p></div></button>
    </Page>);
}

/* ---------- прохождение ---------- */
function QuizPage() {
  const { session, favorites } = useStore(); const [pending, setPending] = useState(null); const [leave, setLeave] = useState(false);
  const finishing = useRef(false);
  useEffect(() => { if (!session && !finishing.current) go('/'); }, [session]);
  useEffect(() => { setPending(null); }, [session && session.index]);
  if (!session) return null;
  const idx = session.index, total = session.ids.length, q = byId[session.ids[idx]], order = session.orders[idx];
  const isExam = session.config.mode === 'exam';
  const answered = session.answers.length > idx; const chosen = answered ? session.answers[idx].chosen : null;
  const done = session.answers.length;

  const pick = (id) => {
    if (answered || pending) return;
    const correct = L.isCorrectChoice(q, id);
    const commit = () => update((s) => {
      let n = L.applyAnswer(s, q.id, correct);
      const ses = { ...n.session, answers: [...n.session.answers, { qid: q.id, chosen: id, correct }] };
      if (isExam) return idx + 1 >= total ? L.finishSession({ ...n, session: ses }, ses, byId) : { ...n, session: { ...ses, index: idx + 1 } };
      return { ...n, session: ses };
    });
    if (isExam) { setPending(id); if (idx + 1 >= total) finishing.current = true; setTimeout(() => { commit(); if (idx + 1 >= total) go('/result'); }, 180); } else commit();
  };
  const next = () => {
    if (idx + 1 >= total) { finishing.current = true; update((s) => L.finishSession(s, s.session, byId)); go('/result'); }
    else update((s) => ({ ...s, session: { ...s.session, index: idx + 1 } }));
  };
  const cls = (id) => {
    if (isExam) return pending === id ? 'sel' : '';
    if (!answered) return '';
    if (id === q.correctAnswerId) return 'ok'; if (id === chosen) return 'bad'; return 'dim';
  };
  return (
    <main className="quiz">
      <header className="qtop">
        <button className="icon" aria-label="Выход" onClick={() => setLeave(true)}><X size={24} /></button>
        <h1>{session.label}</h1>{isExam ? <span /> : <Fav id={q.id} />}
      </header>
      <div className="qmeta"><b>{idx + 1} из {total}</b><span>{L.pct(done, total)}%</span></div>
      <Bar value={L.pct(done, total)} />
      <div className="qbody" key={q.id}>
        <QText q={q} />
        <div className="answers">{order.map((id) => { const a = q.answers.find((x) => x.id === id); return (
          <button key={id} className={`ans ${cls(id)}`} disabled={!isExam && answered} onClick={() => pick(id)}><AnswerContent a={a} /></button>); })}</div>
      </div>
      {!isExam && <footer className="qfoot"><button className="btn primary wide" disabled={!answered} onClick={next}>{idx + 1 >= total ? 'Завершить' : 'Следующий вопрос'}</button></footer>}
      {leave && <Confirm text="Выйти из прохождения? Прогресс сохранится, и вы сможете продолжить." ok="Выйти" onOk={() => go('/')} onCancel={() => setLeave(false)} />}
    </main>);
}

/* ---------- результат ---------- */
function ResultPage() {
  const { lastResult: r } = useStore(); const [show, setShow] = useState(false);
  useEffect(() => { if (!r) go('/'); }, [r]);
  if (!r) return null;
  const wrong = r.total - r.correct;
  return (
    <Page title={r.label}>
      <div className="result"><div className="pcent">{r.percent}%</div>
        <div className="two"><div><b className="okc">{r.correct}</b><span>правильных</span></div><div><b className="badc">{wrong}</b><span>неправильных</span></div></div></div>
      <button className="btn ghost wide" disabled={!wrong} onClick={() => setShow(!show)}>Посмотреть ошибки</button>
      <button className="btn ghost wide" disabled={!wrong} onClick={() => start({ mode: 'mistakes', ids: r.wrongIds })}>Повторить ошибки</button>
      <button className="btn primary wide" onClick={() => start(r.config)}>Пройти ещё раз</button>
      <button className="btn ghost wide" onClick={() => go('/')}>На главную</button>
      {show && r.answers.filter((a) => !a.correct).map((a) => { const q = byId[a.qid]; return (
        <article className="card miss" key={a.qid}><QText q={q} />
          <div className="yours"><span>Ваш ответ</span><div><AnswerContent a={q.answers.find((x) => x.id === a.chosen)} /></div></div><Correct q={q} /></article>); })}
    </Page>);
}

/* ---------- статистика / история / ошибки / избранное ---------- */
function StatsPage() {
  const s = useStore(); const st = L.computeStats(s, Q); const [ask, setAsk] = useState(false);
  const cells = [[`${st.accuracy}%`, 'правильных ответов'], [st.studied, 'изучено уникальных'], [st.bestExam == null ? '—' : `${st.bestExam}%`, 'лучший экзамен'], [st.lastExam == null ? '—' : `${st.lastExam}%`, 'последний экзамен'], [st.examCount, 'экзаменов'], [st.mistakes, 'ошибок сейчас']];
  return (
    <Page title="Статистика">
      <div className="grid">{cells.map(([v, l]) => <div className="card cell" key={l}><b>{v}</b><span>{l}</span></div>)}</div>
      <section className="card"><h2>Общий прогресс</h2><p>{st.studied} из {TOTAL} вопросов</p><Bar value={st.progress} /></section>
      <section className="card"><h2>По блокам</h2>{st.blocks.map((b) => (
        <div className="brow" key={b.block}><div><span>Блок {b.block}</span><span>{b.studied ? `${b.accuracy}%` : '—'}</span></div><Bar value={b.studied ? b.accuracy : 0} /></div>))}
        <p className="hint">{st.hardest ? `Самый сложный блок: Блок ${st.hardest.block} (${st.hardest.accuracy}%)` : 'Самый сложный блок определится после первых ответов'}</p></section>
      <section className="card"><h2>История по датам</h2>{s.history.length ? s.history.slice(0, 8).map((h) => <HRow h={h} key={h.ts} />) : <p className="hint">Пока нет завершённых тестов</p>}
        {s.history.length > 8 && <button className="link slim" onClick={() => go('/results')}>Вся история <ChevronRight size={18} /></button>}</section>
      <button className="btn ghost wide" onClick={() => go('/mistakes')}>Мои ошибки</button>
      <button className="btn ghost wide" onClick={() => go('/favorites')}>Избранное</button>
      <button className="btn danger wide" onClick={() => setAsk(true)}><Trash2 size={18} /> Сбросить статистику</button>
      {ask && <Confirm text="Сбросить весь прогресс, ошибки и историю? Избранное сохранится. Действие нельзя отменить." ok="Сбросить" onOk={() => { update(L.resetStats); setAsk(false); }} onCancel={() => setAsk(false)} />}
    </Page>);
}
const HRow = ({ h }) => (
  <div className="hrow"><div><b>{h.label}</b><span>{fmt(h.ts)}</span></div><div className="hres"><b>{h.percent}%</b><span>{h.correct} из {h.total}</span></div></div>);
function ResultsPage() {
  const { history } = useStore();
  return <Page title="Мои результаты">{history.length ? history.map((h) => <div className="card" key={h.ts}><HRow h={h} /></div>) : <p className="hint center">Завершённых тестов пока нет</p>}</Page>;
}
function MistakesPage() {
  const s = useStore(); const ids = L.mistakeIds(s);
  return (
    <Page title="Мои ошибки" back="/stats">
      {ids.length ? <button className="btn primary wide" onClick={() => start({ mode: 'mistakes' })}>Повторить все ({ids.length})</button> : <p className="hint center">Ошибок нет — отлично!</p>}
      {ids.map((id) => { const q = byId[id]; return (
        <article className="card miss" key={id}><div className="mrow"><QText q={q} /><Fav id={id} /></div><Correct q={q} />
          <button className="btn ghost" onClick={() => start({ mode: 'mistakes', ids: [id] })}><RotateCcw size={16} /> Повторить</button></article>); })}
    </Page>);
}
function FavoritesPage() {
  const { favorites } = useStore();
  return (
    <Page title="Избранное" back="/stats">
      {favorites.length ? <button className="btn primary wide" onClick={() => start({ mode: 'favorites' })}>Пройти избранные ({favorites.length})</button> : <p className="hint center">Нажмите ★ у вопроса, чтобы сохранить его здесь</p>}
      {favorites.map((id) => { const q = byId[id]; if (!q) return null; return (
        <article className="card miss" key={id}><div className="mrow"><QText q={q} />
          <button className="icon" aria-label="Удалить из избранного" onClick={() => update((s) => L.toggleFavorite(s, id))}><Trash2 size={20} /></button></div><Correct q={q} /></article>); })}
    </Page>);
}

/* ---------- маршрутизация ---------- */
export default function App() {
  const path = useHash();
  let page;
  if (path === '/') page = <HomePage />;
  else if (path === '/learn') page = <LearnPage />;
  else if (path.startsWith('/learn/')) page = <OrderPage b={path.split('/')[2]} />;
  else if (path === '/exam') page = <ExamPage />;
  else if (path === '/modes') page = <ModesPage />;
  else if (path === '/quiz') page = <QuizPage />;
  else if (path === '/result') page = <ResultPage />;
  else if (path === '/stats') page = <StatsPage />;
  else if (path === '/results') page = <ResultsPage />;
  else if (path === '/mistakes') page = <MistakesPage />;
  else if (path === '/favorites') page = <FavoritesPage />;
  else page = <HomePage />;
  useEffect(() => { scrollTo(0, 0); }, [path]);
  return <>{page}{path !== '/quiz' && <Nav path={path} />}</>;
}
