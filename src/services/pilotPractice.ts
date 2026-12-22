import { lessons, fits, renderTask, fingerprint, type Task, type Seen } from '../../web/lib/pilot.js';

export const grammarModel = 'GPT-6.1 Terra';
const grammarModelId = 'gpt-6.1-terra';
export interface ApiInfo { missingBlocks?: number[]; model: string; tokens: number | null; ms: number }
export interface Review {
  api?: ApiInfo;
  correct: boolean;
  feedback: string;
  other: string;
  missing: string[];
  found: number;
  total: number;
  lengthOK: boolean;
  onTopic: boolean;
  evidence: { quote: string; valid: boolean; reason: string; correction: string }[];
}
export interface Entry {
  text: string;
  parts?: number[];
  correct?: boolean;
  review?: Review;
}
export interface Session {
  source?: 'anywai';
  starterPending?: boolean;
  tasks: (Task | null)[];
  entries: Entry[];
  history: Seen[];
  index: number;
  positions: number[];
  completed: boolean;
  attempts: { at: number; score: number }[];
  writing: { at: number; correct: boolean; found: number; total: number }[];
}
const blank = (): Entry => ({ text: '' });
const key = (lesson: string) => 'tw_practice_v1_' + lesson;
const available = (task: Task | null): task is Task => !!task;
const summary = ({ scene, words, slot, fingerprint }: Task) => ({ scene, words, slot, fingerprint });
export function readSession(lesson: string): Session {
  try {
    for (const id of lessons) localStorage.removeItem('tw_spare_v1_' + id);
    localStorage.removeItem('tw_last_refill');
    const saved = JSON.parse(localStorage.getItem(key(lesson)) || 'null');
    if (
      saved?.tasks?.length === 49 &&
      saved.entries?.length === 49 &&
      Number.isInteger(saved.index) && saved.tasks[saved.index] &&
      saved.tasks.every((t: Task | null, i: number) => t === null ?
        saved.source === 'anywai' && !saved.entries[i]?.text && saved.entries[i]?.correct === undefined :
        t.lesson === lesson && t.slot === i)
    )
      return saved.source === 'anywai' ? saved : {
        ...saved,
        // Existing responses stay paired with the questions they answered.
        tasks: saved.tasks.map((t: Task, i: number) => saved.entries[i].text || saved.entries[i].correct !== undefined ? t : null),
      };
  } catch {
    /* start in memory */
  }
  const state: Session = {
    tasks: [],
    entries: [],
    history: [],
    attempts: [],
    writing: [],
    index: 0,
    positions: Array(9).fill(0),
    completed: false,
  };
  return state;
}
export function persist(lesson: string, state: Session) {
  try {
    localStorage.setItem(key(lesson), JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
export function overview(lesson: string) {
  try {
    const saved = JSON.parse(localStorage.getItem(key(lesson)) || 'null') as Session | null;
    if (saved)
      return {
        done: saved.entries.slice(0, 48).filter((x) => x.correct !== undefined).length,
        last: saved.attempts.at(-1),
        writing: saved.entries[48]?.review,
      };
  } catch {
    /* private storage */
  }
}
interface Batch { missingBlocks?: number[]; groups?: Record<number, Task[]>; rows: string[][]; topics: string[][]; api: ApiInfo }
function replace(s: Session, lesson: string, slots: number[], batch: Batch): Session | null {
  const migrating = !s.source && s.tasks.length > 0;
  const avoid = [...s.history, ...s.tasks.filter(available).map(summary)];
  const tasks = Array.from({length: 49}, (_, i) => s.tasks[i] ?? null),
    entries = Array.from({length: 49}, (_, i) => s.entries[i] ?? blank()),
    positions = s.positions.slice();

  const chosen: Seen[] = [];
  // Reserve bilingual rows for the translation block before allocating other slots.
  const translation = (n: number) => n >= 30 && n < 36;
  const order = slots.slice().sort((a,b) => Number(translation(b)) - Number(translation(a)));
  for (const slot of order) {
    let next: Task | null = null;
    if (batch.groups) {
      const group = Math.floor(slot / 6);
      const pool = batch.groups[group] || [];
      const i = pool.findIndex(t => t.lesson === lesson && t.slot === group * 6 &&
        !avoid.some(p => p.scene === t.scene || p.fingerprint === t.fingerprint));
      if (i !== -1) next = { ...pool.splice(i, 1)[0], slot };
    } else {
      const pool = slot === 48 ? batch.topics : batch.rows;
      for (let k = 0; k < pool.length; k++) {
        if (translation(slot) && !pool[k][1]) continue;
        const task = renderTask(lesson, slot, pool[k]);
        task.fingerprint = fingerprint(task);
        if ((slot !== 48 && !task.words.length) || (slot !== 48 && !task.answer) || !fits(task, avoid)) continue;
        next = task;
        pool.splice(k, 1);
        break;
      }
    }
    if (!next) return null;
    tasks[slot] = next;
    entries[slot] = blank();
    const record = summary(next);
    chosen.push(record);
    avoid.push(record);
  }
  if (migrating) {
    for (const task of s.tasks.filter(available)) {
      tasks[task.slot] = task;
      entries[task.slot] = s.entries[task.slot];
    }
  }
  const index = migrating && tasks[s.index] ? s.index : slots[0];
  positions[Math.floor(index / 6)] = index % 6;
  if (slots.length === 49 && !migrating) positions.fill(0);
  return {
    ...s,
    source: 'anywai',
    tasks,
    entries,
    positions,
    index,
    history: [...s.history, ...chosen].slice(-100),
    completed: s.completed && (migrating || index === 48),
  };
}
export function resetEntries(s: Session, mistakes: boolean) {
  const index = mistakes ? s.entries.findIndex((e, i) => i < 48 && e.correct === false) : s.tasks.findIndex(available);
  const positions = Array(9).fill(0);
  positions[Math.floor(index / 6)] = index % 6;
  return {
    ...s,
    index,
    positions,
    completed: false,
    entries: s.entries.map((e, i) => (!mistakes || (i < 48 && e.correct === false) ? blank() : e)),
  };
}
const endpoint = ['twelvewise.ru', 'www.twelvewise.ru'].includes(globalThis.location?.hostname)
  ? '/api/grammar'
  : (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '') + '/grammar';

export class PracticeError extends Error {
  code: string;
  delay: number;
  constructor(message: string, code: string, delay = 0) {
    super(message);
    this.code = code;
    this.delay = delay;
  }
}
function waitForRetry(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const timer = setTimeout(() => { signal.removeEventListener('abort', abort); resolve(); }, ms);
    function abort() { clearTimeout(timer); reject(signal.reason); }
    signal.addEventListener('abort', abort, {once:true});
  });
}

export async function request(body: Record<string, unknown>, signal: AbortSignal, retrying?: () => void) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await send(body, signal);
    } catch (error) {
      signal.throwIfAborted();
      if (!(error instanceof PracticeError)) throw error;
      const busy = error.code === 'busy';
      const transient = ['network','timeout','upstream','format','incomplete'].includes(error.code);
      const shortQuota = error.code === 'quota' && error.delay > 0 && error.delay <= 15;
      if ((!busy && !transient && !shortQuota) || attempt >= (busy ? 4 : 1) ||
          globalThis.navigator?.onLine === false || body.scope === 'set') throw error;
      retrying?.();
      await waitForRetry((error.delay || (busy ? 2 ** attempt : 2)) * 1000 + Math.random() * 500, signal);
    }
  }
}

async function send(body: Record<string, unknown>, signal: AbortSignal) {
  const generating = body.action === 'generate';
  const kept = generating && !(body.recent as string[] | undefined)?.length ? 'Попробуйте ещё раз.' : generating ? 'Задания и ответы сохранены.' : 'Ответ остался в поле ввода.';
  let message = 'Не удалось связаться с сервисом. ' + kept;
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(generating ? body : { ...body, reviewModel: grammarModelId }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(body.scope === 'set' ? 106000 : 71000)]),
    });
    if (!res.ok) {
      const details = await res.json().catch(() => null);
      const code = details?.error || (res.status >= 500 ? 'upstream' : 'invalid');
      if (res.status === 429 && details?.error === 'quota') {
        const seconds = details.retryAfter;
        const delay = Number.isSafeInteger(seconds) && seconds > 0 ? seconds : 0;
        const when = delay > 90 ? 'через ' + Math.ceil(delay / 60) + ' мин.' : delay ? 'через ' + delay + ' сек.' : 'позже.';
        message = 'Сервис проверки временно ограничил запросы. ' + kept + ' Попробуйте ' + when;
      } else {
        const messages: Record<string, string> = {
          upstream: 'Сервис временно недоступен.',
          busy: 'Сервер занят. Попробуйте через несколько секунд.',
          timeout: grammarModel + ' не успел ответить.',
          incomplete: grammarModel + ' вернул незаконченный ответ.',
          format: 'Не удалось подтвердить результат ' + grammarModel + '.',
          unconfigured: 'Ключ AnyWAI не настроен.',
          refresh: 'Обновите страницу.',
          unavailable: 'AnyWAI не ответил на запрос.',
        };
        message = (messages[details?.error] || 'Ошибка сервиса.') + ' ' + kept;
      }
      throw new PracticeError(message, code, Number(details?.retryAfter) || 0);
    }
    const result = await res.json();
    if (result?.api?.model && result.api.model !== grammarModelId) {
      message = 'Модель на сервере обновляется. Попробуйте чуть позже. ' + kept;
      throw new PracticeError(message, 'model');
    }
    return result;
  } catch (error) {
    signal.throwIfAborted();
    if (error instanceof PracticeError) throw error;
    if (error instanceof DOMException && error.name === 'TimeoutError')
      throw new PracticeError(grammarModel + ' не успел ответить. ' + kept, 'timeout');
    throw new PracticeError(message, 'network');
  }
}

// Send only scene keywords. Answers and drafts never enter generation prompts.
export async function regenerate(s: Session, lesson: string, slots: number[], signal: AbortSignal, latest?: () => Session, retrying?: () => void, commit?: (next: Session, api: ApiInfo) => void) {
  const tail = slots.length === 5 && slots[0] === 1;
  const scope = slots.length === 49 ? 'set' : slots.length === 6 || tail ? 'block' : 'item';
  const recent = [...new Set([...s.tasks.filter(available), ...s.history.slice().reverse()]
    .filter(t => scope === 'set' || (t.slot === 48) === (slots[0] === 48))
    .map(t => (t.slot === 48 || !lessons.includes(lesson) ? t.scene : t.words.join(' ') || t.scene).slice(0, t.slot === 48 ? 38 : 60)))]
    .slice(0, scope === 'set' ? 100 : 60);
  const batch: Batch = await request({ action: 'generate', scope, lesson, slot: tail ? 0 : slots[0], recent }, signal, retrying);
  signal.throwIfAborted();
  if (scope === 'set' && batch?.groups && batch.api && batch.missingBlocks?.length) {
    batch.api.missingBlocks = batch.missingBlocks;
    slots = slots.filter(n => !batch.missingBlocks!.includes(Math.floor(n / 6)));
    if (!slots.length) throw Error('Нет готовых блоков. Ответы сохранены.');
  }
  const next = batch?.api?.model && (batch.groups || (Array.isArray(batch.rows) && Array.isArray(batch.topics)))
    ? replace(latest?.() ?? s, lesson, slots, batch) : null;
  if (!next) throw new PracticeError(grammarModel + ' не дал достаточно разных заданий. Задания и ответы сохранены.', 'duplicate');
  if (tail || (slots.includes(0) && slots.length > 1)) next.starterPending = false;
  commit?.(next, batch.api);
  return {next, api: batch.api};
}

export type BlockStatus = 'queued' | 'loading' | 'retry' | 'ready' | 'failed';
export interface BlockProgress {
  status: BlockStatus;
  partial?: boolean;
  message?: string;
  tokens?: number | null;
}
export function blockSlots(b: number) {
  return Array.from({length: b === 8 ? 1 : 6}, (_, i) => b * 6 + i);
}

// Requests may finish out of order. Always merge against the latest edits and model results.
export async function generateBlocks(
  lesson: string, ids: number[], signal: AbortSignal,
  current: () => Session, commit: (session: Session) => void,
  progress: (b: number, status: BlockProgress) => void,
  focusFirst = true,
) {
  const queue = [...new Set(ids)];
  let stopped = false;
  let failures = 0;
  let first = focusFirst;
  const worker = async () => {
    while (queue.length && !signal.aborted && !stopped) {
      const b = queue.shift()!;
      let partial = b === 0 && !focusFirst && !!current().starterPending;
      let tokens = 0;
      const retrying = () => progress(b, {status:'retry', partial, tokens});
      const fetchSlots = async (slots: number[], starter = false) => {
        progress(b, {status:'loading', partial, tokens});
        const load = () => regenerate(current(), lesson, slots, signal, current, retrying, (next, api) => {
          const previous = current();
          if (!first && previous.tasks[previous.index] && (partial || Math.floor(previous.index / 6) !== b)) {
            next.index = previous.index;
            if (partial) next.positions[0] = previous.positions[0];
          }
          if (starter) {
            next.starterPending = true;
            partial = true;
          }
          first = false;
          failures = 0;
          tokens += api.tokens || 0;
          commit(next);
          progress(b, {status:starter ? 'loading' : 'ready', partial:starter, tokens});
        });
        try { await load(); }
        catch (error) {
          if (!(error instanceof PracticeError) || error.code !== 'duplicate' || signal.aborted) throw error;
          retrying();
          await load();
        }
      };
      try {
        if (b === 0 && focusFirst && ids.length === 9) {
          try { await fetchSlots([0], true); }
          catch (error) {
            if (!(error instanceof PracticeError) || !['format','duplicate','incomplete','timeout'].includes(error.code)) throw error;
          }
        }
        if (signal.aborted) return;
        await fetchSlots(partial ? blockSlots(b).slice(1) : blockSlots(b));
      } catch (error) {
        if (signal.aborted) return;
        progress(b, {status:'failed', partial, tokens, message:error instanceof Error ? error.message : 'Повторите загрузку.'});
        if (++failures >= 3 || (error instanceof PracticeError &&
            ['quota','invalid','unconfigured','model','unavailable','refresh','network','busy'].includes(error.code))) {
          stopped = true;
          for (const id of queue.splice(0)) progress(id, {status:'failed', message:'Загрузка приостановлена.'});
        }
      }
    }
  };
  await Promise.all([worker(), worker()]);
}
