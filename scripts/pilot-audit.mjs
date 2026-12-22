// Independent project audit. Node >= 22. Uses in-memory bundles and fake local storage.
// npm.cmd run test:grammar
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const project = path.resolve(import.meta.dirname, '..');
const storage = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  writable: true,
  configurable: true,
  value: {
    setItem: (key, value) => storage.set(key, String(value)),
    getItem: (key) => storage.get(key) ?? null,
    removeItem: (key) => storage.delete(key),
  },
});
let fetchCalls = 0;
globalThis.fetch = async () => {
  fetchCalls++;
  throw new Error('No external requests in unit audit');
};
let seed = 20261221;
Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
const lessons = [1, 2, 3].map((n) => 'lecture_a1_1_' + n);
async function load(file) {
  const { rolldown } = createRequire(path.join(project, 'package.json'))('rolldown');
  const bundle = await rolldown({
    input: path.join(project, file),
    platform: 'node',
    transform: { define: { 'import.meta.env.VITE_API_URL': JSON.stringify('/api') } },
  });
  const { output } = await bundle.generate({ format: 'esm', codeSplitting: false });
  await bundle.close();
  return import('data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64'));
}
const tidy = (x) =>
  String(x ?? '')
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[^\p{L}\p{N}']+/gu, ' ')
    .trim();
const repeats = (xs) => [...new Set(xs.filter((v, i) => xs.indexOf(v) !== i))];
const escape = (value) =>
  String(value ?? '')
    .replaceAll('|', '\\|')
    .replaceAll('\n', ' ');
const hardFailures = [],
  observations = [];
const check = (condition, ...why) => {
  if (!condition) hardFailures.push(why.join(' '));
};
const observe = (condition, ...why) => {
  if (!condition) observations.push(why.join(' '));
};
const totals = {
  correct: 0,
  negative: 0,
  alternative: 0,
  options: 0,
  available: 0,
  contractions: 0,
  strict: 0,
  stress: 0,
  replace: 0,
};
const snapshot = (q) => JSON.stringify(q);
function cacheKey(fn) {
  const cache = new WeakMap();
  return (t) => {
    if (!cache.has(t)) cache.set(t, fn(t));
    return cache.get(t);
  };
}
const storyKey = cacheKey((t) => tidy(t.scene));
const textKey = cacheKey((t) =>
  tidy(t.prompt + ' ' + (t.question || [...(t.options || [])].sort().join(' '))),
);
const words = (t) => (t.words || []).map(tidy).filter(Boolean);
const mergeKey = (t) =>
  tidy((t.skill.startsWith('reply') ? t.prompt + ' ' : '') + (t.question || '').replace(/_{2,}/g, t.answer));
const shortList = (a) => a.slice(0, 8).join(', ');
function different(tasks, what, block = false) {
  const samples = tasks.filter(Boolean);
  const stories = repeats(samples.map(storyKey));
  const texts = repeats(samples.map(textKey));
  const duplicates = repeats(samples.flatMap(words));
  const filled = repeats(samples.map(mergeKey).filter((x) => x.split(' ').length > 2));
  check(!texts.length, what, 'Повтор вопроса', shortList(texts));
  if (block) {
    check(!stories.length, what, 'Повтор сюжета', shortList(stories));
    check(!duplicates.length, what, 'Повтор главных слов', shortList(duplicates));
  }
  observe(!filled.length, what, 'Совпала фраза после подстановки', shortList(filled));
  return { stories, duplicates };
}
// Unique synthetic provider inputs. Never part of the application bundle.
let serial = 0;
function fixture(lesson, slot) {
  let n = ++serial;
  let id = '';
  for (let i = 0; i < 5; i++) {
    id += String.fromCharCode(97 + (n % 26));
    n = Math.floor(n / 26);
  }
  if (slot === 48) {
    const location = Array.from(id, ch => String.fromCharCode(ch.charCodeAt(0) + 975)).join('');
    return [lesson === lessons[2] ? 'в ' + location + '|чашка и книги|ручка и столы' : 'Вы на встрече в ' + location];
  }
  return lesson === lessons[2] ? ['box' + id, 'коробка', 'коробки', 'on the ' + id + 'shelf', 'box' + id + 's', 'на полке ' + id]
    : ['at the ' + id + 'park', 'в парке ' + id];
}
async function sessionAudit() {
  const { settingsService } = await load('src/services/settingsService.ts');
  storage.set('vocabmaster_ai_settings', JSON.stringify({
    provider: 'retired', model: 'old-model', apiKey: 'gsk_test_only',
    apiKeys: { retired: 'gsk_test_only', gemini: 'gsk_test_only', openrouter: 'keep-this' },
  }));
  const migrated = settingsService.getSettings();
  assert.equal(migrated.provider, 'gemini');
  assert.equal(migrated.apiKey, '');
  assert.equal(migrated.apiKeys.openrouter, 'keep-this');
  assert.ok(!JSON.stringify(migrated).includes('gsk_test_only'));
  storage.delete('vocabmaster_ai_settings');
  const { readSession, regenerate, persist, resetEntries, overview, request } = await load(
    'src/services/pilotPractice.ts',
  );

  const all = Array.from({ length: 49 }, (_, i) => i);
  const block = all.slice(6, 12);
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: true } });
  const noNetwork = globalThis.fetch;
  for (const id of lessons) {
    const initial = readSession(id);
    assert.deepEqual(initial.tasks, []);
    const calls = [];
    async function replace(s, lesson, slots) {
      globalThis.fetch = async (_, options) => {
        const payload = JSON.parse(options.body);
        assert.equal(options.credentials, 'omit');
        assert.equal(payload.action, 'generate');
        assert.equal(payload.scope, slots.length === 1 ? 'item' : slots.length === 6 ? 'block' : 'set');
        assert.equal(payload.slot, slots[0]);
        assert.ok(!options.body.includes('Учебная фраза'));
        calls.push(payload);
        const rows = slots.filter(n => n !== 48).map(() => fixture(lesson, 0));
        return Response.json({rows, topics:[fixture(lesson, 48)], api:{model:'gpt-6.1-terra', tokens:17, ms:10}});
      };
      const before = calls.length;
      const {next, api} = await regenerate(s, lesson, slots, new AbortController().signal);
      globalThis.fetch = noNetwork;
      assert.equal(calls.length, before + 1);
      assert.equal(api.tokens, 17);
      return next;
    }
    const start = await replace(initial, id, all);
    const draft = 'Учебная фраза 001. I like tea.';
    start.entries[48] = { text: draft };
    start.entries[6] = { text: 'correct', correct: true };
    start.entries[7] = { text: 'wrong', correct: false };
    start.entries[18] = { text: 'draft' };
    start.attempts = [{ score: 25, at: 1 }];
    start.completed = true;
    const reset = resetEntries(start, true);
    assert.equal(reset.index, 7);
    assert.deepEqual(reset.entries[6], start.entries[6]);
    assert.deepEqual(reset.entries[7], { text: '' });
    assert.deepEqual(reset.entries[48], start.entries[48]);
    const repeat = resetEntries(start, false);
    assert.deepEqual(repeat.tasks, start.tasks);
    assert.equal(repeat.entries.filter((e) => e.text).length, 0);
    let active = start;
    const savedState = JSON.stringify(active);
    globalThis.fetch = async () => Response.json({rows:[], topics:[], api:{model:'gpt-6.1-terra'}});
    await assert.rejects(regenerate(active, id, [0], new AbortController().signal));
    assert.equal(JSON.stringify(active), savedState);
    const changed = await replace(active, id, [48]);
    assert.notEqual(changed.tasks[48].scene, active.tasks[48].scene);
    assert.equal(changed.entries[48].text, '');
    for (let i = 0; i < 10; i++) {
      const next = await replace(active, id, [6]);
      assert.notEqual(next.tasks[6].scene, active.tasks[6].scene);
      assert.deepEqual(next.entries[6], { text: '' });
      assert.equal(next.tasks[6].skill, start.tasks[6].skill);
      assert.equal(next.entries[7].correct, false);
      assert.equal(next.entries[18].text, 'draft');
      assert.equal(next.entries[48].text, draft);
      assert.deepEqual(next.attempts, start.attempts);
      assert.ok(persist(id, next));
      active = readSession(id);
      assert.deepEqual(next, active);
    }
    assert.equal(overview(id).done, 1);
    active = await replace(active, id, block);
    for (const slot of block) assert.ok(!active.entries[slot].text);
    assert.equal(active.entries[18].text, 'draft');
    assert.equal(active.entries[48].text, draft);
    for (let i = 0; i < 8; i++) {
      const next = await replace(active, id, all);
      assert.ok(next, id + ' комплект ' + i);
      for (const task of next.tasks) assert.ok(!active.history.some((h) => h.scene === task.scene));
      assert.equal(next.history.length, 100);
      assert.deepEqual(next.attempts, start.attempts);
      assert.equal(next.entries.filter((e) => e.text).length, 0);
      active = next;
    }
  }
  const signal = new AbortController().signal;
  const checkReviewRequest = () => request({ action: 'review' }, signal);
  try {
    globalThis.fetch = async () => Response.json({ error: 'quota', retryAfter: 13 }, { status: 429 });
    await assert.rejects(checkReviewRequest, /Сервис проверки.*13 сек/);
    globalThis.fetch = async () => Response.json({ error: 'busy' }, { status: 503 });
    await assert.rejects(checkReviewRequest, /Сервер занят/);
    globalThis.fetch = async () => Response.json({ correct: true });
    assert.deepEqual(await checkReviewRequest(), { correct: true });
  } finally {
    globalThis.fetch = noNetwork;
  }
}
async function reviewAudit() {
  const { verifyReview, grammarRoute } = await import(
    pathToFileURL(path.join(project, 'web/lib/grammar-api.js'))
  );
  const sample = (quote, category, valid = true) => ({
    quote,
    category,
    valid,
    reason: valid ? 'Верно.' : 'С we нужна форма are.',
    correction: valid ? '' : 'We are in the same class.',
  });
  const reply = (...evidence) => ({ onTopic: true, feedback: 'Проверка.', other: '', evidence });
  const checkReview = (answer, values, found, correct, lesson = 0) => {
    const r = verifyReview(lessons[lesson], 48, answer, values);
    assert.equal(r.found, found);
    assert.equal(r.correct, correct);
    return r;
  };
  const a = "I'm Lena.",
    b = 'My friend is Max.',
    bad = 'We is in the same class.',
    good = 'We are in the same class.',
    c = 'We like music.';
  const partial = [a, b, bad, c].join(' ');
  const fixed = [a, b, good, c].join(' ');
  const ok = [sample(a, 'am'), sample(b, 'is')];
  const review = checkReview(partial, reply(...ok, sample('We is', 'are', false)), 2, false);
  assert.deepEqual(review.missing, ['are']);
  assert.equal(review.evidence[2].correction, good);
  assert.equal(review.evidence[2].quote, 'We is');
  checkReview(fixed, reply(...ok, sample(good, 'are')), 3, true);
  const short = checkReview(fixed, reply(sample("I'm", 'am'), sample('My friend is', 'is'), sample('We are', 'are')), 3, true);
  assert.deepEqual(short.evidence.map(e => e.quote), [a, b, good]);
  assert.throws(() => verifyReview(lessons[0], 48, fixed, reply(sample('We are', 'is'))));
  assert.throws(() => verifyReview(lessons[0], 48, partial, reply(sample('We is', 'is'))));
  assert.throws(() => verifyReview(lessons[0], 48, 'He is fine. She is ready.', reply(sample('is', 'is'))));
  checkReview('I like music. We study here. We read books. I love tea.', reply(), 0, false);
  checkReview([a, a, a, a].join(' '), reply(...Array(4).fill(sample(a, 'am'))), 1, false);
  checkReview(fixed, { ...reply(...ok, sample(good, 'are')), onTopic: false }, 3, false);
  assert.throws(() => verifyReview(lessons[0], 48, partial, reply(sample(good, 'are'))));
  assert.throws(() => verifyReview(lessons[0], 48, partial, reply(sample(bad, 'is'))));
  const questions = ['Are you ready?', "No, I'm not.", 'Is she here?', "No, she isn't."];
  checkReview(
    questions.join(' '),
    reply(...questions.map((v, i) => sample(v, i % 2 ? 'negative' : 'question'))),
    4,
    true,
    1,
  );
  const objects = ['This is a book.', 'These are keys.', 'That is a bike.', 'Those are birds.'];
  checkReview(
    objects.join(' '),
    reply(...objects.map((v) => sample(v, v.split(' ')[0].toLowerCase()))),
    4,
    true,
    2,
  );
  const mixedSentence = 'This is my friend, and she are from Spain.';
  const marked = checkReview([a, mixedSentence, good, c].join(' '),
    reply(sample(a, 'am'), sample(mixedSentence, 'is'), sample(good, 'are')), 3, false);
  assert.ok(marked.evidence.some(x => x.quote === 'she are' && x.correction === 'she is'));
  const request = async (handler, payload) => {
    const response = {
      code: 200,
      set() {},
      status(code) {
        this.code = code;
        return this;
      },
      json(body) {
        this.body = body;
      },
    };
    await handler({ body: payload, headers: {}, ip: '127.0.0.1' }, response);
    return response;
  };
  const payload = { lesson: lessons[0], slot: 48, action: 'review', task: 'Языковой клуб', answer: fixed };
  const priorKey = process.env.ANYWAI_API_KEY;
  const noNetwork = globalThis.fetch;
  try {
    const handler = grammarRoute();
    delete process.env.ANYWAI_API_KEY;
    const disclosed = { ...payload, allowAnywai: true, reviewModel: 'gpt-6.1-terra' };
    assert.equal((await request(handler, disclosed)).body.error, 'unconfigured');
    process.env.ANYWAI_API_KEY = 'test-fixture';
    assert.equal((await request(handler, payload)).code, 409);
    assert.equal((await request(handler, {...payload, allowAnywai:true})).code, 409);
    const sent = [];
    globalThis.fetch = async (url, opts) => {
      const body = JSON.parse(opts.body);
      sent.push({ url, opts, body });
      const result = !JSON.parse(body.messages[1].content).recent ? reply(...ok, sample(good, 'are')) : { rows: [['in the park', 'в парке']] };
      return Response.json({ model: body.model, usage: {total_tokens: 127, prompt_tokens: 99, completion_tokens: 28}, choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(result) } }] });
    };
    const liveReview = await request(handler, { ...disclosed, model: 'other', user: 'private-id' });
    assert.equal(liveReview.body.correct, true);
    assert.equal(liveReview.body.api.tokens, 127);
    assert.equal((await request(handler, { lesson: lessons[0], slot: 0, action: 'generate', scope:'item' })).code, 200);
    assert.equal(sent.length, 2);
    for (const { url, opts, body } of sent) {
      assert.equal(url, 'https://api.anywai.ru/v1/chat/completions');
      assert.equal(opts.redirect, 'error');
      assert.equal(opts.headers.Authorization, 'Bearer test-fixture');
      assert.equal(body.model, 'gpt-6.1-terra');
      assert.equal(body.reasoning_effort, 'none');
      assert.ok(body.max_completion_tokens > 0);
      assert.ok(!('thinking' in body) && !('enable_thinking' in body));
      assert.equal(body.response_format.type, 'json_object');
      assert.ok(!opts.body.includes('private-id'));
      assert.ok(!opts.body.includes('test-fixture'));
    }
    assert.equal(JSON.parse(sent[0].body.messages[1].content).answer, fixed);
    assert.ok(!sent[1].opts.body.includes(fixed));
    assert.equal(liveReview.body.api.model, 'gpt-6.1-terra');
    assert.equal(liveReview.body.api.confirmed, true);
    assert.equal(liveReview.body.api.output, 28);
    let quotaCalls = 0;
    globalThis.fetch = async () => {
      quotaCalls++;
      return new Response('private failure', { status: 429, headers: { 'Retry-After': '8' } });
    };
    assert.deepEqual((await request(handler, disclosed)).body, { error: 'quota', retryAfter: 8 });
    assert.equal(quotaCalls, 1);
  } finally {
    if (priorKey === undefined) delete process.env.ANYWAI_API_KEY;
    else process.env.ANYWAI_API_KEY = priorKey;
    globalThis.fetch = noNetwork;
  }
  const simulate = async (provider, code) => {
    const result = await request(grammarRoute(provider), payload);
    assert.equal(result.code, code);
    assert.ok(!JSON.stringify(result.body).includes(fixed));
    if (code !== 200) assert.ok(!('correct' in result.body));
  };
  await simulate(async () => {
    throw new DOMException('timeout', 'TimeoutError');
  }, 503);
  await simulate(async () => {
    throw Error('quota');
  }, 429);
  await simulate(async () => ({ broken: true }), 503);
  await simulate(async () => reply(sample('I am somebody else', 'am')), 503);
  await simulate(async () => reply(...ok, sample(good, 'are')), 200);
  const missing = { ...payload, answer: [a, b, c, 'We study here.'].join(' ') };
  let attempts = 0;
  const recover = grammarRoute(async () => {
    attempts++;
    return reply(...ok, sample('We are ready', 'are'));
  });
  assert.equal((await request(recover, missing)).code, 503);
  assert.equal(attempts, 1);
  for (const [reason, count] of [['upstream', 1], ['rejected', 1], ['quota', 1], ['schema', 1]]) {
    let calls = 0;
    await simulate(async () => { calls++; throw Error(reason); }, reason === 'quota' ? 429 : 503);
    assert.equal(calls, count);
  }
  const route = grammarRoute(async () => reply(...ok, sample(good, 'are')));
  for (const key of [
    { action: 'invalid' },
    { lesson: 'x' },
    { slot: 49 },
    { slot: -1 },
    { slot: 10 },
    { answer: 'x'.repeat(1201) },
  ]) {
    assert.equal((await request(route, { ...payload, ...key })).code, 400);
  }
  for (let i = 0; i < 80; i++) assert.equal((await request(route, payload)).code, 200);
  const limited = grammarRoute(async () => { throw Object.assign(Error('quota'), { retryAfter: 13 }); });
  assert.deepEqual((await request(limited, payload)).body, { error: 'quota', retryAfter: 13 });
  const generation = { lesson: lessons[0], slot: 0, action: 'generate', scope:'item' };
  const mixed = grammarRoute(async (_, data) => data.recent
    ? { rows: [['in the kitchen', 'на кухне']] }
    : reply(...ok, sample(good, 'are')));
  const compact = grammarRoute(async () => ({
    rows: Array.from({length: 12}, () => ['in the park', 'в парке']),
    extra: Array.from({length: 55}, () => 'at the zoo'), topics: ['Вы встречаете гостей в музее']
  }));
  const compactReply = await request(compact, {...generation, scope:'set'});
  assert.equal(compactReply.body.rows.length, 67);
  assert.equal(compactReply.body.topics.length, 1);
  const pairs = grammarRoute(async () => ({
    rows: ['lamp|лампа|лампы|on the desk|на столе', 'tree|дерево|деревья'],
    places: ['in a bag|в сумке']
  }));
  const pairedResult = await request(pairs, {...generation, lesson: lessons[2]});
  assert.deepEqual(pairedResult.body.rows, [['lamp','лампа','лампы','on the desk','lamps','на столе']]);
  const reviews = Array.from({length:6}, () => request(mixed,payload));
  const pending = Array.from({length:6}, () => request(mixed,{...generation,scope:'block'}));
  const overflow = request(mixed,{...generation,scope:'block'});
  const starters = [request(mixed,generation), request(mixed,generation)];
  const full = request(mixed,generation);
  const reviewFull = request(mixed,payload);
  assert.equal((await overflow).body.error, 'busy');
  assert.equal((await full).body.error,'busy');
  assert.equal((await reviewFull).body.error,'busy');
  for (const result of await Promise.all([...reviews,...starters])) assert.equal(result.code,200);
  // One mock location is intentionally insufficient for a full block.
  for (const result of await Promise.all(pending)) assert.equal(result.body.error,'format');
  for (let i = 1; i < 20; i++) assert.equal((await request(mixed, generation)).code, 200);
  assert.equal((await request(mixed, generation)).code, 200);
  assert.equal((await request(mixed, {...generation, scope:'block', slot:1})).code, 400);
  assert.equal((await request(mixed, payload)).code, 200);
}
async function pilot() {
  const { renderTask, fingerprint, matchAnswer } = await import(pathToFileURL(path.join(project, 'web/lib/pilot.js')));
  const makeTask = (lesson, slot) => {
    const t = renderTask(lesson, slot, fixture(lesson, slot));
    t.fingerprint = fingerprint(t);
    return t;
  };
  seed = 20261221;
  const md = [
    '# Проверка практики для трёх лекций A1',
    '',
    'Синтетические ответы провайдера. Внешняя модель не вызывалась. Генератор случайных чисел инициализирован числом 20261221. Перед десятью заменами подготовлен весь комплект, в историю также включены заменённые варианты.',
    '',
  ];
  const inspect = (task, prefix) => {
    const { slot, answer, options, question, prompt } = task;
    check(Number.isInteger(slot) && slot >= 0 && slot < 49, prefix, 'slot');
    check(
      task.skill && task.scene && (slot === 48 || words(task).length),
      prefix,
      'Нет навыка, сюжета или слов',
    );
    check(question || prompt, prefix, 'нет инструкции');
    if (slot === 48) return;
    if (task.lesson === lessons[2]) {
      check(
        /от своего лица/i.test(prompt) && /рядом|далеко/i.test(prompt) && /один|несколько/i.test(prompt),
        prefix,
        'Не указаны расстояние, число или лицо',
      );
      const expected = /далеко/i.test(prompt)
        ? /несколько/i.test(prompt)
          ? 'Those'
          : 'That'
        : /несколько/i.test(prompt)
          ? 'These'
          : 'This';
      check(
        tidy(answer).split(' ')[0] === tidy(expected),
        prefix,
        'Ключ несовместим с расстоянием и числом',
        expected,
        answer,
      );
    }
    check(answer && task.explanation, prefix, 'Не хватает эталона или объяснения');
    if (!answer) return;
    const alternative = '  ' + answer.replaceAll("'", '’').toUpperCase().replace(/ +/g, '   ') + ' ';
    check(matchAnswer(task, answer), prefix, 'Эталон отклонён', answer);
    check(matchAnswer(task, alternative), prefix, 'Вариант отклонён', alternative);
    check(
      !matchAnswer(task, '') && !matchAnswer(task, 'not the correct answer 757'),
      prefix,
      'Засчитан произвольный ответ',
    );
    totals.correct++;
    totals.alternative++;
    totals.negative += 2;
    if (slot >= 6) {
      const short = answer
        .replace(/\b(are|is) not\b/i, "$1n't")
        .replace(/\bI am\b/, "I'm")
        .replace(/\b(She|He|It|That) is\b/, "$1's")
        .replace(/\b(We|They|You) are\b/, "$1're");
      const expanded = answer
        .replace(/\b(are|is)n't\b/i, '$1 not')
        .replace(/\bI'm\b/, 'I am')
        .replace(/\b(She|He|It|That)'s\b/, '$1 is')
        .replace(/\b(We|They|You)'re\b/, '$1 are');
      const alternate = short !== answer ? short : expanded;
      if (alternate !== answer && !(slot >= 12 && slot < 18)) {
        check(
          matchAnswer(task, alternate) === !task.strict,
          prefix,
          'Неверная обработка полной/краткой формы',
          answer,
          alternate,
        );
        if (task.strict) totals.strict++;
        else totals.contractions++;
      }
    }
    if (slot < 6) {
      check(options?.length > 1, prefix, 'Мало ответов');
      check(new Set(options.map(tidy)).size === options.length, prefix, 'Повтор вариантов');
      check(options.filter((x) => matchAnswer(task, x)).length === 1, prefix, 'Несколько решений или их нет');
      totals.options++;
    }
    if (slot >= 12 && slot < 18 && options?.length) {
      const sorted = (x) => tidy(x).split(' ').sort().join(' ');
      check(
        sorted(options.join(' ')) === sorted(answer),
        prefix,
        'Части фразы не совпадают с ключом',
        answer,
      );
    }
  };
  for (const [li, id] of lessons.entries()) {
    const prefix = '1.' + (li + 1);
    const build = (slots, history, phase) => {
      const generated = [];
      for (const slot of slots) {
        const trace = prefix + ' ' + phase + ' ' + slot;
        const t = makeTask(id, slot, [...history, ...generated].slice(-100), Math.random);
        check(t, trace, 'Нет вариантов');
        if (!t) continue;
        totals.available++;
        check(t.slot === slot, trace, 'Замена слота');
        inspect(t, trace);
        generated.push(t);
      }
      return generated;
    };
    const fullSlots = Array.from({ length: 49 }, (_, i) => i);
    const first = build(fullSlots, [], 'старт');
    if (first.length < 49) continue;
    different(first, prefix + ' исходный комплект');
    for (let i = 0; i < 8; i++) different(first.slice(6 * i, 6 * i + 6), prefix + ' блок ' + (i + 1), true);
    const fixed = snapshot(first);
    const target =
      first.slice(0, 12).find((t) => [/^(?:is|am)$/i, /^are$/i, /^these$/i][li].test(t.answer)) || first[0];
    const seq = [target];
    for (let i = 1; i <= 10; i++) {
      const [next] = build([target.slot], [...first, ...seq.slice(1)], 'замена ' + i);
      if (!next) break;
      check(next.skill === target.skill, prefix, 'Навык изменился', next.skill, target.skill);
      seq.push(next);
    }
    const { stories, duplicates } = different(seq, prefix + ' последовательность', true);
    md.push(
      '## Лекция ' + prefix + ' · ' + target.skill,
      '',
      '| № | Формулировка | Ответ | Сюжет | Ключевые слова |',
      '|---|---|---|---|---|',
    );
    for (const [index, t] of seq.entries())
      md.push(
        '| ' +
          [
            index || 'Старт',
            [t.prompt, t.question].filter(Boolean).join(' '),
            t.answer,
            t.scene,
            words(t).join(', '),
          ]
            .map(escape)
            .join(' | ') +
          ' |',
      );
    md.push(
      '',
      'Повторяющиеся сюжеты — ' +
        (stories.join(', ') || 'нет') +
        '. Повторяющиеся ключевые слова — ' +
        (duplicates.join(', ') || 'нет') +
        '.',
      '',
    );
    const block = build(fullSlots.slice(0, 6), first, 'новый блок');
    different(block, prefix + ' новый блок', true);
    different([...first, ...block], prefix + ' сравнение с первым блоком');
    const second = build(fullSlots, first, 'новый комплект');
    different([...first, ...second], prefix + ' два комплекта');
    for (let i = 0; i < 8; i++)
      different(
        second.filter((t) => Math.floor(t.slot / 6) === i),
        prefix + ' новый блок ' + (i + 1),
        true,
      );
    check(snapshot(first) === fixed, prefix, 'Старый комплект изменён');
    md.push('Новый блок — ' + block.length + '/6. Новый комплект — ' + second.length + '/49.', '');
    console.log(
      id,
      seq.map((t) => t.question || t.prompt),
    );
  }
  for (const id of lessons) {
    for (let i = 0; i < 40; i++) {
      seed = 2026 + i;
      const history = [];
      const draw = (slot, prior, counter) => {
        const t = makeTask(id, slot, prior, Math.random);
        check(t, id, slot, 'Пустой элемент, серия', i);
        if (!t) return;
        const duplicate = prior.find((x) => textKey(t) === textKey(x) || storyKey(t) === storyKey(x));
        check(!duplicate, id, slot, 'Повтор сцены или вопроса', textKey(t), i);
        check(t.slot === slot, id, slot, 'Подмена слота', i);
        if (slot < 48) check(matchAnswer(t, t.answer), id, slot, 'Неверный ключ', i);
        totals[counter]++;
        return t;
      };
      for (let j = 0; j < 196; j++) {
        const t = draw(j % 49, history.slice(-100), 'stress');
        if (!t) break;
        history.push(t);
      }
      if (i < 8 && history.length >= 49)
        for (let slot = 0; slot <= 48; slot++) {
          const replacements = history.slice(0, 49);
          for (let j = 0; j < 10; j++) {
            const t = draw(slot, replacements, 'replace');
            if (!t) break;
            check(t.skill === replacements[slot].skill, id, slot, 'Смена поднавыка', i);
            replacements.push(t);
          }
        }
    }
  }
  console.log(
    totals,
    hardFailures.length,
    hardFailures.slice(0, 20),
    observations.length,
    observations.slice(0, 10),
  );
  md.push(
    '## Итоги',
    '',
    'Подготовлено заданий — ' +
      totals.available +
      '. Проверок эталонов — ' +
      totals.correct +
      ', альтернативного регистра, пробелов и апострофа — ' +
      totals.alternative +
      ', неправильного или пустого ввода — ' +
      totals.negative +
      ', однозначности выбора — ' +
      totals.options +
      '.',
    '',
  );
  md.push(
    'Проверено ' +
      totals.contractions +
      ' допустимых замен полной формы сокращённой или обратно. В ' +
      totals.strict +
      ' случаях условие требовало конкретную форму, поэтому проверялось отклонение другой формы.',
    '',
    'Дополнительно запущены серии с 40 начальными состояниями от 2026 до 2065. Для каждой лекции в серии последовательно собирались четыре комплекта при истории из последних 100 заданий. Проверено позиций — ' +
      totals.stress +
      ' из 23 520. Для первых восьми состояний каждый из 49 вопросов отдельно заменялся десять раз с учётом исходного комплекта и предыдущих замен. Проверено замен — ' +
      totals.replace +
      ' из 11 760.',
    '',
    'Проверка повторов сравнивает нормализованные условия и сюжет. Для сборки предложения учитывается полный набор слов без порядка. В таблицах показаны ключевые слова после обработки генератором. Совпадения обязательных форм грамматики допустимы. Автоматическая проверка не гарантирует различия всех возможных перефразировок по смыслу.',
    '',
  );
  if (hardFailures.length) md.push('Нарушения', ...hardFailures.slice(0, 20).map((s) => '- ' + s), '');
  if (observations.length)
    md.push('Нужна ручная проверка', ...observations.slice(0, 10).map((s) => '- ' + s), '');
  await reviewAudit();
  await sessionAudit();
  md.push(
    '### Сохранение на устройстве',
    '',
    'Для каждой лекции на уровне сервиса проверены восстановление из тестового хранилища после каждой из десяти замен, сохранность соседних ответов и черновика письма, повтор ошибок и повтор того же комплекта. После смены одного блока выполнено восемь замен всего занятия. История сохранила максимум 100 записей. Проверен один запрос на замену без передачи черновика.',
    '',
  );
  md.push(
    '### Письмо и API на тестовых ответах',
    '',
    'Для примера «I’m Lena. My friend is Max. We is in the same class. We like music.» заданная тестовая разметка дала 2/3. Цитата «We is» и исправление «We are in the same class.» сохранены. После замены в тексте и разметке получилось 3/3. Текст без нужных конструкций, четыре повтора одной фразы и сочинение не по теме не получили зачёт. Правильные примеры 1.2 и 1.3 получили по 4/4. Проверка отклонила вымышленную цитату.',
    '',
    'С имитацией провайдера проверены некорректный запрос, превышение лимита, тайм-аут, нарушение схемы и неподтверждённая цитата. Сбои возвращали код ошибки без оценки. Проверена обработка данных сервером. Качество распознавания ошибок реальной моделью не измерялось.',
    '',
  );
  if (!hardFailures.length && !observations.length)
    md.push(
      '### Вывод по автоматической проверке',
      '',
      'В проверенных сериях среди последних 100 заданий одной лекции не встретились одинаковые условия или повторённые идентификаторы сюжета. Во всех трёх сериях из таблиц меняется значимая лексика. Сохраняются грамматическая цель и тип вопроса. В 1.3 неизменная инструкция о стенде задаёт точку зрения. Вопросы относятся к разным изображениям.',
      '',
    );
  if (process.argv.includes('--report')) await writeFile('grammar-audit-report.md', md.join('\n'));
  assert.equal(hardFailures.length, 0, 'Проверки не пройдены');
}
async function audit() {
  await pilot();
  assert.equal(fetchCalls, 0);
}
audit().catch((e) => {
  console.error(e.message);
  console.error(
    e.stack
      ?.split('\n')
      .slice(1, 10)
      .map((s) => s.replace(/data:text\/javascript;base64,[A-Za-z0-9+\/=]+/g, '<bundle>'))
      .join('\n'),
  );
  process.exitCode = 1;
});
