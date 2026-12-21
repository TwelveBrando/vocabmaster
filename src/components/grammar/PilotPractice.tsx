import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, RefreshCw, ChevronRight, RotateCcw } from 'lucide-react';
import type { UITheme } from '../../types';
import type { GrammarLecture } from '../../types/grammar';
import { THEMES } from '../../styles/themes';
import { grammarService } from '../../services/grammarService';
import { blocks, matchAnswer } from '../../../web/lib/pilot.js';
import {
  readSession,
  persist,
  replace,
  refill,
  request,
  resetEntries,
  type Entry,
  type Review,
  type Session,
} from '../../services/pilotPractice';
import './pilot.css';

interface Props {
  lecture: GrammarLecture;
  currentTheme: UITheme;
  onBackToLecture: () => void;
  onBackToHub: () => void;
}
const range = (start: number, n: number) => Array.from({ length: n }, (_, i) => start + i);
const names: Record<string, string> = { question: 'вопрос', negative: 'отрицание' };
function Feedback({ review: r }: { review: Review }) {
  return (
    <div className="grid gap-2 text-sm">
      <strong>
        Зачтено {r.found} из {r.total} · {r.onTopic ? 'Тема раскрыта' : 'Проверьте тему'}
      </strong>
      {!r.lengthOK && <p>Нужно 4–6 связанных предложений без копий.</p>}
      {r.missing.length > 0 && <p>Не хватает — {r.missing.map((x) => names[x] || x).join(', ')}</p>}
      {r.evidence.map((e, i) => (
        <div className="border-l-2 pl-3" key={i}>
          <strong>
            {e.valid ? '✓' : '×'} «{e.quote}»
          </strong>{' '}
          {e.reason}
          {e.correction && <p>Правка → {e.correction}</p>}
        </div>
      ))}
      <p>{r.feedback}</p>
      {r.other && <p>Другие замечания · {r.other}</p>}
    </div>
  );
}
export function PilotPractice({ lecture, currentTheme, onBackToLecture, onBackToHub }: Props) {
  const lesson = lecture.id,
    theme = THEMES[currentTheme] || THEMES.cyber_oasis;
  const [s, set] = useState(() => readSession(lesson));
  const [error, warn] = useState(''),
    [busy, loading] = useState(false),
    [storage, stored] = useState(true);
  const active = useRef<AbortController | null>(null),
    refillTask = useRef<Session['tasks'][number] | null>(null),
    last = useRef(0);
  const index = s.index,
    b = Math.floor(index / 6),
    writing = index === 48,
    t = s.tasks[index],
    e = s.entries[index];
  const answered = e.correct !== undefined,
    short = s.entries.slice(0, 48);
  const done = short.filter((x) => x.correct !== undefined).length,
    score = short.filter((x) => x.correct).length;
  const panel = `tw-panel tw-reading ${theme.cardBg} ${theme.cardBorder} ${theme.textPrimary}`;
  const button = 'tw-button',
    primary = button + ' ' + theme.primaryButton;
  const slots = range(b * 6, writing ? 1 : 6);
  const free = b === 5 || b === 7 || (b === 6 && lesson !== 'lecture_a1_1_3');
  const needsReview = writing || (free && !matchAnswer(t, e.text));
  useEffect(() => {
    document.querySelector('.vocabmaster-scroll')?.scrollTo(0, 0);
  }, []);
  useEffect(() => {
    stored(persist(lesson, s));
  }, [lesson, s]);
  useEffect(() => {
    // Reserve paid background requests for learners actually replacing tasks.
    if (refillTask.current !== t) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      refillTask.current = null;
      void refill(s, lesson, controller.signal);
    }, 1400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [lesson, t]);
  useEffect(
    () => () => {
      active.current?.abort();
    },
    [],
  );
  function navigate(n: number) {
    active.current?.abort();
    active.current = null;
    loading(false);
    warn('');
    const positions = s.positions.slice();
    positions[Math.floor(n / 6)] = n % 6;
    set({ ...s, index: n, positions });
    if (Math.floor(n / 6) !== b && window.innerWidth < 670)
      requestAnimationFrame(() => document.querySelector('.tw-question')?.scrollIntoView({ block: 'start' }));
  }
  function edit(value: Entry) {
    const entries = s.entries.slice();
    entries[index] = value;
    warn('');
    set({ ...s, entries });
  }
  function save(correct: boolean, review?: Review) {
    const entries = s.entries.slice();
    entries[index] = { ...e, correct, review };
    const next = { ...s, entries };
    if (writing && review) {
      next.writing = [...s.writing, { at: Date.now(), correct, found: review.found, total: review.total }];
    } else if (!s.completed && entries.slice(0, 48).every((x) => x.correct !== undefined)) {
      const total = entries.slice(0, 48).filter((x) => x.correct).length;
      next.attempts = [...s.attempts, { at: Date.now(), score: total }];
      next.completed = true;
      if (total >= 29) grammarService.markSubtopicCompleted(lecture.subtopicId);
    }
    set(next);
  }
  async function run(fn: (signal: AbortSignal) => Promise<void>) {
    if (active.current) return;
    const c = new AbortController();
    active.current = c;
    loading(true);
    warn('');
    try {
      await fn(c.signal);
    } catch (err) {
      if (!c.signal.aborted) warn(err instanceof Error ? err.message : 'Попробуйте ещё раз.');
    } finally {
      if (active.current === c) {
        active.current = null;
        loading(false);
      }
    }
  }
  function check() {
    if (!e.text.trim() || answered || busy) return;
    if (!needsReview) return save(matchAnswer(t, e.text));
    void run(async (signal) => {
      const review = (await request(
        { action: 'review', lesson, slot: index, task: t.prompt + ' ' + t.question, answer: e.text, allowAnywai: true },
        signal,
      )) as Review;
      if (signal.aborted) return;
      if (
        typeof review?.correct !== 'boolean' ||
        !Array.isArray(review.evidence) ||
        !Array.isArray(review.missing) ||
        !review.evidence.every((x) => e.text.includes(x.quote))
      )
        throw Error('Не удалось подтвердить разбор. Попробуйте позже.');
      save(review.correct, review);
    });
  }
  function renew(target: number[], same = false) {
    if (busy || Date.now() - last.current < 450) return;
    if (
      target.some((i) => s.entries[i].text || s.entries[i].correct !== undefined) &&
      (target.length > 1 || (writing && !answered)) &&
      !window.confirm(
        target.length === 49
          ? 'Сбросить ответы и черновики всего занятия? Завершённые результаты сохранятся.'
          : writing
            ? 'Заменить тему и удалить этот черновик?'
            : 'Заменить шесть заданий и сбросить их ответы?',
      )
    )
      return;
    last.current = Date.now();
    void run(async (signal) => {
      let next: Session | null = same ? resetEntries(s, false) : replace(s, lesson, target);
      if (!next && target.length === 1) {
        await refill(s, lesson, signal, true);
        if (!signal.aborted) next = replace(s, lesson, target);
      }
      if (signal.aborted) return;
      if (!next) throw Error('Новый вариант пока недоступен. Ваши ответы на месте. Повторите позже.');
      if (!same) refillTask.current = next.tasks[next.index];
      set(next);
    });
  }
  function assemble(parts: number[]) {
    edit({ parts, text: parts.map((i) => t.options[i]).join(' ') });
  }
  const next = [...range(index + 1, 47 - index), ...range(0, index)].find(
    (i) => s.entries[i].correct === undefined,
  );
  return (
    <div className="tw-scroll w-full overflow-y-auto min-h-0 flex-1 px-3 py-5">
      <div className={'tw-practice ' + (theme.isLight ? 'tw-light' : '')}>
        <div className="flex flex-wrap gap-2 items-center justify-between">
          <button className={button} onClick={onBackToLecture}>
            <ArrowLeft size={15} />К лекции
          </button>
          <button className={button} onClick={onBackToHub}>
            Оглавление A1
          </button>
        </div>
        <div className={panel}>
          <div className="flex flex-wrap justify-between items-center gap-2">
            <h1 className="text-xl font-extrabold">{lecture.title}</h1>
            <span className="text-sm font-bold">
              {done}/48 решено · {score} верно
            </span>
          </div>
          <div className="h-1 rounded bg-current/10 overflow-hidden">
            <div className="h-full bg-emerald-500" style={{ width: (done / 48) * 100 + '%' }} />
          </div>
          <nav className="tw-grid" aria-label="Блоки практики">
            {blocks.map((name, j) => (
              <button
                key={name}
                data-block={j}
                aria-pressed={b === j}
                className={button}
                onClick={() => navigate(j * 6 + s.positions[j])}
              >
                <span>{name}</span>
                <small>
                  {j === 8
                    ? s.entries[48].correct === undefined
                      ? '✎'
                      : s.entries[48].correct
                        ? '✓'
                        : '↻'
                    : s.entries.slice(j * 6, j * 6 + 6).filter((x) => x.correct !== undefined).length + '/6'}
                </small>
              </button>
            ))}
          </nav>
          {!storage && (
            <p role="alert">Браузер не сохраняет данные. Не закрывайте страницу до окончания занятия.</p>
          )}
        </div>
        <section className={`${panel} tw-question`} aria-label={blocks[b]}>
          <div className="flex flex-wrap gap-2 justify-between items-center">
            <h2 className="font-bold text-lg">
              {b + 1}. {blocks[b]}
            </h2>
            {!writing && (
              <button className={button} disabled={busy} onClick={() => renew(slots)}>
                Новый блок
              </button>
            )}
          </div>
          {!writing && (
            <div className="flex flex-wrap gap-2">
              {slots.map((n) => (
                <button
                  className={button}
                  data-slot={n}
                  key={n}
                  aria-pressed={n === index}
                  onClick={() => navigate(n)}
                >
                  {(n % 6) + 1}
                  {s.entries[n].correct === undefined
                    ? s.entries[n].text
                      ? ' •'
                      : ''
                    : s.entries[n].correct
                      ? ' ✓'
                      : ' ×'}
                </button>
              ))}
            </div>
          )}
          <p className="text-sm">{t.prompt}</p>
          {t.question && <p className="font-semibold text-lg sm:text-xl">{t.question}</p>}
          {b === 0 ? (
            <div className="grid grid-cols-2 gap-2">
              {t.options.map((opt) => (
                <button
                  key={opt}
                  className={button}
                  aria-pressed={e.text === opt}
                  disabled={busy || answered}
                  onClick={() => edit({ text: opt })}
                >
                  {opt}
                </button>
              ))}
            </div>
          ) : b === 2 ? (
            <>
              <div className="flex flex-wrap gap-2 min-h-12 border-b pb-2">
                {(e.parts || []).map((part, k) => (
                  <button
                    key={part}
                    className={button}
                    disabled={answered}
                    onClick={() => assemble(e.parts!.filter((_, j) => j !== k))}
                  >
                    {t.options[part]}
                  </button>
                ))}
                {!e.text && (
                  <span className="text-sm">Нажимайте на слова. Повторное нажатие убирает слово.</span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {t.options.map((opt, j) => (
                  <button
                    key={j}
                    className={button}
                    disabled={answered || e.parts?.includes(j)}
                    onClick={() => assemble([...(e.parts || []), j])}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </>
          ) : writing ? (
            <textarea
              aria-label="Мини-текст"
              rows={6}
              placeholder="Ваш текст на английском…"
              maxLength={1200}
              disabled={busy}
              value={e.text}
              onChange={(ev) => edit({ text: ev.target.value })}
            />
          ) : (
            <input
              aria-label="Ответ"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder="Ответ на английском"
              value={e.text}
              maxLength={260}
              disabled={answered || busy}
              onKeyDown={(ev) => {
                if (ev.key === 'Enter' && !ev.nativeEvent.isComposing) check();
              }}
              onChange={(ev) => edit({ text: ev.target.value })}
            />
          )}
          {(writing || free) && !answered && (
            <p className="text-xs">
              Для проверки {writing ? 'текста' : 'другого варианта ответа'} отправим условие и ответ
              в DeepSeek через AnyWAI. Не указывайте личные данные.
            </p>
          )}
          {answered && (
            <div
              role="status"
              className={'rounded-xl p-4 grid gap-2 ' + (e.correct ? 'bg-emerald-500/15' : 'bg-amber-500/15')}
            >
              <strong>{e.correct ? 'Верно' : 'Нужно исправить'}</strong>
              {!writing && (
                <p>
                  Возможный ответ — <b>{t.answer}</b>. {t.explanation}
                </p>
              )}
              {e.review &&
                (writing ? (
                  <Feedback review={e.review} />
                ) : (
                  <p>
                    {e.review.feedback} {e.review.evidence[0]?.reason} {e.review.evidence[0]?.correction}
                  </p>
                ))}
              {writing && <p>Отредактируйте текст выше, чтобы отправить его ещё раз.</p>}
            </div>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="flex flex-wrap gap-2 justify-between">
            <button className={button} disabled={busy} onClick={() => renew([index])}>
              <RefreshCw size={15} />
              Новый вариант
            </button>
            {!answered ? (
              <button
                className={primary}
                disabled={busy || !e.text.trim() || (b === 2 && e.parts?.length !== t.options.length)}
                onClick={check}
              >
                <Check size={16} />
                {busy ? 'Подождите…' : 'Проверить'}
              </button>
            ) : !writing && next !== undefined ? (
              <button className={primary} onClick={() => navigate(next)}>
                Дальше
                <ChevronRight size={16} />
              </button>
            ) : null}
          </div>
        </section>
        <section className={panel}>
          <h2 className="font-bold">
            {done === 48 ? 'Результат' : 'Прогресс'} · {score}/48 баллов
          </h2>
          <p className="text-sm">
            Мини-текст ·{' '}
            {s.entries[48].review
              ? (s.entries[48].correct ? 'зачтён' : 'нужна правка') +
                ' · ' +
                s.entries[48].review!.found +
                '/' +
                s.entries[48].review!.total
              : s.entries[48].text
                ? 'черновик'
                : 'не начат'}
          </p>
          <div className="flex flex-wrap gap-2">
            {score < done && (
              <button disabled={busy} className={button} onClick={() => set(resetEntries(s, true))}>
                Повторить ошибки
              </button>
            )}
            <button disabled={busy} className={button} onClick={() => renew(range(0, 49), true)}>
              <RotateCcw size={14} />
              Повторить тот же комплект
            </button>
            <button disabled={busy} className={button} onClick={() => renew(range(0, 49))}>
              Новый комплект
            </button>
          </div>
          {!!(s.attempts.length + s.writing.length) && (
            <details>
              <summary>Завершённые попытки</summary>
              {s.attempts.map((a, i) => (
                <p key={i}>
                  {new Date(a.at).toLocaleString('ru')} · {a.score}/48
                </p>
              ))}
              {s.writing.map((a, i) => (
                <p key={i}>
                  {new Date(a.at).toLocaleString('ru')} · Письмо · {a.found}/{a.total} ·{' '}
                  {a.correct ? 'зачтено' : 'нужна правка'}
                </p>
              ))}
            </details>
          )}
        </section>
      </div>
    </div>
  );
}
