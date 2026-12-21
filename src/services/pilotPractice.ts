import { makeTask, fits, skillFor, type Task, type Seen } from '../../web/lib/pilot.js';

export interface Review {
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
const cache = new Map<string, Task[]>();
const cacheKey = (lesson: string) => 'tw_spare_v1_' + lesson;
function spares(lesson: string) {
  if (!cache.has(lesson)) {
    let items: Task[] = [];
    try {
      const parsed = JSON.parse(localStorage.getItem(cacheKey(lesson)) || '[]');
      if (Array.isArray(parsed))
        items = parsed.filter(
          (t) => t?.lesson === lesson && t.skill === skillFor(lesson, t.slot) && Array.isArray(t.words),
        );
    } catch {
      /* no persistent storage */
    }
    cache.set(lesson, items);
  }
  return cache.get(lesson)!;
}
function put(lesson: string, items: Task[]) {
  const next = items.slice(-60);
  cache.set(lesson, next);
  try {
    localStorage.setItem(cacheKey(lesson), JSON.stringify(next));
  } catch {
    /* memory cache */
  }
}
export function readSession(lesson: string): Session {
  try {
    const saved = JSON.parse(localStorage.getItem(key(lesson)) || 'null');
    if (
      saved?.tasks?.length === 49 &&
      saved.entries?.length === 49 &&
      saved.tasks.every((t: Task, i: number) => t.lesson === lesson && t.slot === i)
    )
      return saved;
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
  return replace(
    state,
    lesson,
    Array.from({ length: 49 }, (_, i) => i),
  )!;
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
export function replace(s: Session, lesson: string, slots: number[]): Session | null {
  const avoid = [...s.history, ...s.tasks.map(summary)];
  const tasks = s.tasks.slice(),
    entries = s.entries.slice(),
    positions = s.positions.slice();
  let stock = spares(lesson);
  const chosen: Seen[] = [];
  for (const slot of slots) {
    const next = stock.find((t) => t.slot === slot && fits(t, avoid)) || makeTask(lesson, slot, avoid);
    if (!next) return null;
    stock = stock.filter((t) => t !== next);
    tasks[slot] = next;
    entries[slot] = blank();
    const record = summary(next);
    chosen.push(record);
    avoid.push(record);
  }
  put(lesson, stock);
  const index = slots[0];
  positions[Math.floor(index / 6)] = index % 6;
  if (slots.length === 49) positions.fill(0);
  return {
    ...s,
    tasks,
    entries,
    positions,
    index,
    history: [...s.history, ...chosen].slice(-100),
    completed: s.completed && index === 48,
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
const endpoint = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '') + '/grammar';
let refillAfter = 0;
export async function request(body: Record<string, unknown>, signal: AbortSignal) {
  let message = 'Проверка сейчас недоступна. Ответ остался в поле ввода. Попробуйте позже.';
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.any([signal, AbortSignal.timeout(39000)]),
    });
    if (!res.ok) {
      const details = await res.json().catch(() => null);
      if (res.status === 429 && details?.error === 'quota') {
        const seconds = details.retryAfter;
        const delay = Number.isSafeInteger(seconds) && seconds > 0 ? seconds : 0;
        refillAfter = Date.now() + (delay || 90) * 1000;
        const when = delay > 90 ? 'через ' + Math.ceil(delay / 60) + ' мин.' : delay ? 'через ' + delay + ' сек.' : 'позже.';
        message = 'Сервис проверки временно ограничил запросы. Ответ остался в поле ввода. Попробуйте ' + when;
      } else if (details?.error === 'busy') {
        message = 'Сервер занят. Ответ остался в поле ввода. Попробуйте через несколько секунд.';
      }
      throw Error('unavailable');
    }
    return await res.json();
  } catch {
    throw Error(message);
  }
}
// Fetch only for the open slot. No student text or answers are included.
export async function refill(s: Session, lesson: string, signal: AbortSignal, force = false) {
  const slot = s.index;
  if (
    !navigator.onLine ||
    Date.now() < refillAfter ||
    spares(lesson).some((t) => t.slot === slot && fits(t, [...s.history, ...s.tasks]))
  )
    return;
  if (!force) {
    try {
      if (Date.now() - Number(localStorage.getItem('tw_last_refill')) < 90000) return;
      localStorage.setItem('tw_last_refill', String(Date.now()));
    } catch {
      return;
    }
  }
  const recent = [...s.history]
    .reverse()
    .sort((a, b) => Number(b.slot === slot) - Number(a.slot === slot))
    .map((t) => [t.scene, ...t.words.filter((w) => !w.startsWith('ru:'))].join(' · ').slice(0, 90))
    .slice(0, 24);
  try {
    const { items } = await request({ action: 'generate', lesson, slot, recent }, signal);
    if (!Array.isArray(items) || signal.aborted) return;
    const allowed = [...s.tasks, ...s.history, ...spares(lesson)];
    const fresh: Task[] = [];
    for (const t of items) {
      if (
        t?.lesson === lesson &&
        t.slot === slot &&
        t.skill === skillFor(lesson, slot) &&
        Array.isArray(t.words) &&
        fits(t, [...allowed, ...fresh])
      )
        fresh.push(t);
    }
    put(lesson, [...spares(lesson), ...fresh]);
  } catch {
    refillAfter = Math.max(refillAfter, Date.now() + 90000);
  }
}
