import { lessons, fits, renderTask, fingerprint, type Task, type Seen } from '../../web/lib/pilot.js';

const terraTrial = new URLSearchParams(globalThis.location?.search).get('grammar') === 'terra';
export const grammarModel = terraTrial ? 'GPT-6.1 Terra' : 'DeepSeek';
export interface ApiInfo { model: string; tokens: number | null; ms: number }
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
  tasks: Task[];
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
const summary = ({ scene, words, slot, fingerprint }: Task) => ({ scene, words, slot, fingerprint });
export function readSession(lesson: string): Session {
  try {
    for (const id of lessons) localStorage.removeItem('tw_spare_v1_' + id);
    localStorage.removeItem('tw_last_refill');
    const saved = JSON.parse(localStorage.getItem(key(lesson)) || 'null');
    if (
      saved?.tasks?.length === 49 &&
      saved.entries?.length === 49 &&
      saved.tasks.every((t: Task, i: number) => t.lesson === lesson && t.slot === i)
    )
      return saved.source === 'anywai' ? saved : {
        ...saved,
        // Existing responses stay paired with the questions they answered.
        tasks: saved.tasks.filter((_: Task, i: number) => saved.entries[i].text || saved.entries[i].correct !== undefined),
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
interface Batch { rows: string[][]; topics: string[][]; api: ApiInfo }
function replace(s: Session, lesson: string, slots: number[], batch: Batch): Session | null {
  const migrating = !s.source && s.tasks.length > 0;
  const avoid = [...s.history, ...s.tasks.map(summary)];
  const tasks = s.tasks.slice(),
    entries = s.entries.slice(),
    positions = s.positions.slice();

  const chosen: Seen[] = [];
  // Reserve bilingual rows for the translation block before allocating other slots.
  const translation = (n: number) => n >= 30 && n < 36;
  const order = slots.slice().sort((a,b) => Number(translation(b)) - Number(translation(a)));
  for (const slot of order) {
    let next: Task | null = null;
    {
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
    for (const task of s.tasks) {
      tasks[task.slot] = task;
      entries[task.slot] = s.entries[task.slot];
    }
  }
  const index = migrating ? s.index : slots[0];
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
  const index = mistakes ? s.entries.findIndex((e, i) => i < 48 && e.correct === false) : 0;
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
const endpoint = (import.meta.env?.VITE_API_URL || '/api').replace(/\/$/, '') + '/grammar';

export async function request(body: Record<string, unknown>, signal: AbortSignal) {
  const generating = body.action === 'generate';
  const kept = generating ? 'Задания и ответы сохранены.' : 'Ответ остался в поле ввода.';
  let message = 'Не удалось связаться с сервисом. ' + kept;
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(terraTrial ? { ...body, trial: 'terra' } : body),
      signal: AbortSignal.any([signal, AbortSignal.timeout(body.scope === 'set' ? 106000 : 71000)]),
    });
    if (!res.ok) {
      const details = await res.json().catch(() => null);
      if (res.status === 429 && details?.error === 'quota') {
        const seconds = details.retryAfter;
        const delay = Number.isSafeInteger(seconds) && seconds > 0 ? seconds : 0;
        const when = delay > 90 ? 'через ' + Math.ceil(delay / 60) + ' мин.' : delay ? 'через ' + delay + ' сек.' : 'позже.';
        message = 'Сервис проверки временно ограничил запросы. ' + kept + ' Попробуйте ' + when;
      } else {
        const messages: Record<string, string> = {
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
      throw Error('unavailable');
    }
    const result = await res.json();
    if (terraTrial && result?.api?.model !== 'gpt-6.1-terra') {
      message = 'Пробный режим Terra пока недоступен. ' + kept;
      throw Error('trial unavailable');
    }
    return result;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') throw Error(grammarModel + ' не успел ответить. ' + kept);
    throw Error(message);
  }
}

// Send only scene keywords. Answers and drafts never enter generation prompts.
export async function regenerate(s: Session, lesson: string, slots: number[], signal: AbortSignal) {
  const scope = slots.length === 49 ? 'set' : slots.length === 6 ? 'block' : 'item';
  const recent = [...new Set([...s.tasks, ...s.history.slice().reverse()]
    .filter(t => scope === 'set' || (t.slot === 48) === (slots[0] === 48))
    .map(t => (t.slot === 48 ? t.scene : t.words.join(' ') || t.scene).slice(0, 60)))]
    .slice(0, 120);
  const batch: Batch = await request({ action: 'generate', scope, lesson, slot: slots[0], recent }, signal);
  signal.throwIfAborted();
  const next = batch?.api?.model && Array.isArray(batch.rows) && Array.isArray(batch.topics)
    ? replace(s, lesson, slots, batch) : null;
  if (!next) throw Error(grammarModel + ' не дал достаточно разных заданий. Задания и ответы сохранены.');
  return {next, api: batch.api};
}
