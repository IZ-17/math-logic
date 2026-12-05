import fs from 'fs';
import assert from 'assert';
import * as L from '../src/lib/logic.js';
const Q = JSON.parse(fs.readFileSync(new URL('../src/data/questions.json', import.meta.url)));
const byId = Object.fromEntries(Q.map((q) => [q.id, q]));
let n = 0; const t = (name, fn) => { fn(); n++; console.log('✓', name); };

t('база: у каждого вопроса 5 вариантов, правильный — только a', () => {
  for (const q of Q) {
    assert.equal(q.answers.length, 5);
    assert.equal(q.correctAnswerId, 'a');
    assert.deepEqual(q.answers.filter((a) => a.isCorrect).map((a) => a.id), ['a']);
  }
});
t('база полная: 300 вопросов, id 1–300 без пропусков, по 50 в каждом из 6 блоков', () => {
  assert.equal(Q.length, 300);
  assert.deepEqual(Q.map((q) => q.id).sort((a, b) => a - b), Array.from({ length: 300 }, (_, i) => i + 1));
  for (let b = 1; b <= 6; b++) assert.equal(Q.filter((q) => q.blockId === b).length, 50, `блок ${b}`);
});
t('вопросы 145 и 146: блок 3, правильный — a и определяется по id после перемешивания', () => {
  for (const id of [145, 146]) {
    const q = byId[id];
    assert.equal(q.blockId, 3); assert.equal(q.answers.length, 5); assert.equal(q.correctAnswerId, 'a');
    assert.ok(q.question.startsWith('Найдите пересечение множеств A×B и B×A'));
    const seen = new Set();
    for (let i = 0; i < 300; i++) {
      const order = L.makeSession({ mode: 'all' }, [id], byId).orders[0];
      seen.add(order.indexOf('a'));
      assert.ok(L.isCorrectChoice(q, order[order.indexOf('a')]));
      assert.ok(order.filter((x) => x !== 'a').every((x) => !L.isCorrectChoice(q, x)));
    }
    assert.equal(seen.size, 5);
  }
});
t('блоки по исходной нумерации', () => {
  for (const q of Q) assert.equal(q.blockId, Math.ceil(q.id / 50));
});
t('перемешивание: правильный ответ определяется по id, а не по позиции', () => {
  const positions = new Set();
  for (let i = 0; i < 400; i++) {
    const s = L.makeSession({ mode: 'all' }, [1], byId);
    const order = s.orders[0];
    positions.add(order.indexOf('a'));
    const chosen = order[order.indexOf('a')];
    assert.ok(L.isCorrectChoice(byId[1], chosen));
    const wrong = order.find((x) => x !== 'a');
    assert.ok(!L.isCorrectChoice(byId[1], wrong));
    assert.deepEqual([...order].sort(), ['a', 'b', 'c', 'd', 'e']);
  }
  assert.equal(positions.size, 5, 'правильный ответ бывает на любой позиции');
});
t('экзамен: 40 уникальных вопросов', () => {
  for (let i = 0; i < 50; i++) {
    const ids = L.pickIds({ mode: 'exam' }, Q, L.emptyState());
    assert.equal(ids.length, 40); assert.equal(new Set(ids).size, 40);
  }
});
t('обучение: по порядку и случайно, 50 вопросов в блоке', () => {
  const seq = L.pickIds({ mode: 'learn', block: 2, order: 'seq' }, Q, L.emptyState());
  assert.equal(seq.length, 50); assert.deepEqual(seq, [...seq].sort((a, b) => a - b));
  const rnd = L.pickIds({ mode: 'learn', block: 2, order: 'rand' }, Q, L.emptyState());
  assert.deepEqual([...rnd].sort((a, b) => a - b), seq); assert.notDeepEqual(rnd, seq);
});
t('пользовательский тест: n уникальных', () => {
  const ids = L.pickIds({ mode: 'custom', n: 17 }, Q, L.emptyState());
  assert.equal(ids.length, 17); assert.equal(new Set(ids).size, 17);
});
t('ошибки: попадают после неверного ответа, уходят после верного', () => {
  let s = L.emptyState();
  s = L.applyAnswer(s, 5, false); s = L.applyAnswer(s, 6, true);
  assert.deepEqual(L.mistakeIds(s), [5]);
  assert.deepEqual(L.pickIds({ mode: 'mistakes' }, Q, s), [5]);
  s = L.applyAnswer(s, 5, true);           // верно -> удаляется
  assert.deepEqual(L.mistakeIds(s), []);
  s = L.applyAnswer(s, 6, false);
  assert.deepEqual(L.mistakeIds(s), [6]);  // «открыл повторно» (без ответа) ничего не меняет
});
t('статистика: по последнему ответу на уникальный вопрос', () => {
  let s = L.emptyState();
  for (let i = 0; i < 5; i++) s = L.applyAnswer(s, 1, i < 4); // 5 попыток, последняя неверная
  s = L.applyAnswer(s, 2, true);
  const st = L.computeStats(s, Q);
  assert.equal(st.studied, 2); assert.equal(st.right, 1); assert.equal(st.accuracy, 50);
  assert.equal(st.mistakes, 1);
  assert.equal(st.blocks[0].studied, 2);
  assert.equal(st.hardest.block, 1);
});
t('итог сессии: история и процент', () => {
  let s = L.emptyState();
  const ses = L.makeSession({ mode: 'exam' }, [1, 2, 3, 4], byId);
  ses.answers = [{ qid: 1, correct: true }, { qid: 2, correct: true }, { qid: 3, correct: false }, { qid: 4, correct: true }];
  s = L.finishSession(s, ses, byId);
  assert.equal(s.history[0].percent, 75); assert.deepEqual(s.lastResult.wrongIds, [3]);
  assert.equal(s.session, null);
  assert.equal(L.computeStats(s, Q).bestExam, 75);
});
t('избранное и сброс', () => {
  let s = L.toggleFavorite(L.emptyState(), 7); assert.deepEqual(s.favorites, [7]);
  s = L.applyAnswer(s, 7, true); s = L.resetStats(s);
  assert.deepEqual(s.progress, {}); assert.deepEqual(s.favorites, [7]);
  s = L.toggleFavorite(s, 7); assert.deepEqual(s.favorites, []);
});
console.log(`\nВсе проверки пройдены: ${n}`);
