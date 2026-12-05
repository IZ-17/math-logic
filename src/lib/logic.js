// Чистая логика тренажёра (без DOM) — покрыта тестами scripts/test-logic.mjs
export const BLOCK_SIZE = 50;
export const EXAM_SIZE = 40;

export function shuffle(arr, rnd = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

export function emptyState() {
  return { v: 1, progress: {}, history: [], favorites: [], session: null, lastResult: null };
}

/** Выбор id вопросов для режима */
export function pickIds(config, questions, state, rnd = Math.random) {
  const all = questions.map((q) => q.id);
  switch (config.mode) {
    case 'learn': {
      const ids = questions.filter((q) => q.blockId === config.block).map((q) => q.id);
      return config.order === 'rand' ? shuffle(ids, rnd) : ids;
    }
    case 'exam': return shuffle(all, rnd).slice(0, Math.min(EXAM_SIZE, all.length));
    case 'all': return shuffle(all, rnd);
    case 'custom': return shuffle(all, rnd).slice(0, Math.max(1, Math.min(config.n, all.length)));
    case 'mistakes': return config.ids ? config.ids.slice() : mistakeIds(state);
    case 'favorites': return state.favorites.filter((id) => all.includes(id));
    default: return [];
  }
}

export const MODE_LABEL = {
  learn: 'Обучение', exam: 'Имитация экзамена', all: 'Все вопросы',
  custom: 'Пользовательский тест', mistakes: 'Повторение ошибок', favorites: 'Избранные',
};
export function labelFor(config) {
  return config.mode === 'learn' ? `Блок ${config.block}` : MODE_LABEL[config.mode];
}

/** Сессия: порядок вариантов фиксируется заранее (хранится для возобновления) */
export function makeSession(config, ids, byId, rnd = Math.random) {
  return {
    config, label: labelFor(config), ids, index: 0, answers: [],
    orders: ids.map((id) => shuffle(byId[id].answers.map((a) => a.id), rnd)),
    startedAt: Date.now(),
  };
}

/** Правильность определяется по идентификатору варианта, а не по позиции */
export function isCorrectChoice(q, chosenId) {
  return chosenId === q.correctAnswerId;
}

export function applyAnswer(state, qid, correct, ts = Date.now()) {
  const p = state.progress[qid] || { attempts: 0, right: 0, last: null, ts: 0 };
  return {
    ...state,
    progress: { ...state.progress, [qid]: { attempts: p.attempts + 1, right: p.right + (correct ? 1 : 0), last: correct, ts } },
  };
}

export function mistakeIds(state) {
  return Object.keys(state.progress).filter((k) => state.progress[k].last === false).map(Number).sort((a, b) => a - b);
}

/** Статистика: учитывается ПОСЛЕДНИЙ ответ на каждый уникальный изученный вопрос */
export function computeStats(state, questions) {
  const studied = questions.filter((q) => state.progress[q.id]);
  const right = studied.filter((q) => state.progress[q.id].last === true).length;
  const wrong = studied.length - right;
  const blocks = [...new Set(questions.map((q) => q.blockId))].sort((a, b) => a - b).map((b) => {
    const qs = questions.filter((q) => q.blockId === b);
    const st = qs.filter((q) => state.progress[q.id]);
    const ok = st.filter((q) => state.progress[q.id].last === true).length;
    return { block: b, total: qs.length, studied: st.length, right: ok, accuracy: pct(ok, st.length), progress: pct(st.length, qs.length) };
  });
  const started = blocks.filter((b) => b.studied > 0);
  const hardest = started.length ? started.reduce((m, b) => (b.accuracy < m.accuracy || (b.accuracy === m.accuracy && b.studied > m.studied) ? b : m)) : null;
  const exams = state.history.filter((h) => h.mode === 'exam');
  return {
    total: questions.length, studied: studied.length, right, wrong,
    accuracy: pct(right, studied.length), progress: pct(studied.length, questions.length),
    blocks, hardest,
    bestExam: exams.length ? Math.max(...exams.map((h) => h.percent)) : null,
    lastExam: exams.length ? exams[0].percent : null,
    examCount: exams.length, mistakes: wrong,
  };
}

/** Итог сессии: считает по ответам сессии */
export function finishSession(state, session, byId) {
  const correct = session.answers.filter((a) => a.correct).length;
  const total = session.ids.length;
  const wrongIds = session.answers.filter((a) => !a.correct).map((a) => a.qid);
  const entry = { ts: Date.now(), mode: session.config.mode, label: session.label, total, correct, percent: pct(correct, total) };
  return {
    ...state, session: null,
    history: [entry, ...state.history].slice(0, 500),
    lastResult: { ...entry, config: session.config, wrongIds, answers: session.answers },
  };
}

export function toggleFavorite(state, id) {
  const has = state.favorites.includes(id);
  return { ...state, favorites: has ? state.favorites.filter((x) => x !== id) : [...state.favorites, id] };
}
export function resetStats(state) {
  return { ...state, progress: {}, history: [], session: null, lastResult: null };
}
