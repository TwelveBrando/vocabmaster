import { useEffect, useRef, useState } from 'react';
import { RefreshMenu } from './RefreshMenu';
import { ArrowLeft, Check, ChevronRight, LoaderCircle, Clock3, RotateCw } from 'lucide-react';
import type { UITheme } from '../../types';
import type { GrammarLecture } from '../../types/grammar';
import { THEMES } from '../../styles/themes';
import { grammarService } from '../../services/grammarService';
import { blocks, matchAnswer } from '../../../web/lib/pilot.js';
import {
  grammarModel,
  generateBlocks,
  type BlockProgress,
  readSession,
  persist,
  regenerate,
  type ApiInfo,
  type Session,
  request,
  resetEntries,
  type Entry,
  type Review,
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
export function PilotPractice(props: Props) {
  return <LessonPractice key={props.lecture.id} {...props} />;
}
type Progress = Array<BlockProgress | undefined>;
const waiting = (p?: BlockProgress) => p && ['queued','loading','retry'].includes(p.status);
function blocked(progress: Progress, slot: number) {
  const item = progress[Math.floor(slot/6)];
  return !!waiting(item) && !(item?.partial && slot === 0);
}
function Indicator({item}: {item: BlockProgress}) {
  if (item.status === 'ready') return <Check size={15} aria-label="Готово" />;
  if (item.status === 'queued') return <Clock3 size={15} aria-label="В очереди" />;
  if (item.status === 'failed') return <RotateCw size={15} aria-label="Повторить загрузку" />;
  return <LoaderCircle size={16} className="motion-safe:animate-spin" aria-label={item.status === 'retry' ? 'Повторяем запрос' : 'Загружаем'} />;
}
interface LoadingProps {
  progress: Progress;
  running: boolean;
  begin: (ids: number[], focus?: boolean) => void;
  stop: () => void;
}
function GenerationStatus({progress, running, begin, stop, busy = false}: LoadingProps & {busy?:boolean}) {
  const [seconds, tick] = useState(0);
  useEffect(() => {
    if (!running) return;
    tick(0);
    const start = Date.now();
    const timer = setInterval(() => tick(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [running]);
  const ready = progress.filter(x => x?.status === 'ready');
  const failed = progress.flatMap((p,b) => p?.status === 'failed' ? [b] : []);
  const tokens = progress.reduce((sum,p) => sum + (p?.tokens ?? 0), 0);
  const retry = progress.some(x => x?.status === 'retry');
  const total = progress.filter(Boolean).length;
  if (!total) return null;
  return <div className="text-sm grid gap-2">
    <div role="status" className="flex flex-wrap gap-2 items-center">
      <span>{grammarModel} · {progress[0]?.partial && !ready.length ? 'Первый вопрос готов' : 'Готово блоков ' + ready.length + '/' + total}{running ? ' · ' + seconds + ' с' : ''}{retry ? ' · Повторяем запрос' : ''}</span>
      {tokens > 0 && <span>· {tokens} токенов за готовые задания</span>}
      {running && <button className="underline" onClick={stop}>Остановить загрузку</button>}
    </div>
    {!!failed.length && <div className="flex flex-wrap gap-2 items-center">
      <span>Не догрузились блоки {failed.map(b=>b+1).join(', ')}. {progress[failed[0]]?.message}</span>
      {!running && <button className="tw-button" disabled={busy} onClick={() => begin(failed, false)}>
        <RotateCw size={15}/> Повторить только эти блоки
      </button>}
    </div>}
  </div>;
}
function LessonPractice(props: Props) {
  const lesson = props.lecture.id;
  const [session, render] = useState(() => readSession(lesson));
  const live = useRef(session);
  const current = () => live.current;
  const [storage, stored] = useState(true);
  function set(next: Session) {
    live.current = next;
    stored(persist(lesson, next));
    render(next);
  }
  const [progress, update] = useState<Progress>(() => session.starterPending ?
    [{status:'failed', partial:true, message:'Первое задание сохранено.'}] : []);
  const controller = useRef<AbortController | null>(null);
  const [running, toggle] = useState(false);
  const [opening, cover] = useState(false);
  const theme = THEMES[props.currentTheme] || THEMES.cyber_oasis;
  function stop() {
    controller.current?.abort();
    controller.current = null;
    toggle(false);
    cover(false);
    update(items => items.map(p => waiting(p) ? {...p, status:'failed',message:'Загрузка остановлена.'} : p));
  }
  function begin(ids: number[], focus = true) {
    if (controller.current || !ids.length) return;
    const tail = !focus && live.current.starterPending;
    const replacingCurrent = ids.includes(Math.floor(live.current.index / 6)) && !(tail && live.current.index === 0);
    if (!focus && ids.some(b => live.current.entries.slice(tail && b === 0 ? 1 : b*6, b*6+6).some(e => e?.text || e?.correct !== undefined)) &&
        !window.confirm('Заменить задания и ответы в указанных блоках, когда придут новые задания?')) return;
    const c = new AbortController();
    controller.current = c;
    toggle(true);
    cover((focus && ids.length === 9) || (!focus && replacingCurrent));
    update(previous => blocks.map((_,b) => ids.includes(b) ? {status:'queued'} : focus ? undefined : previous[b]));
    const report = (b: number, p: BlockProgress) => {
      if (!c.signal.aborted) update(items => items.map((old,j) => j === b ? p : old));
    };
    void generateBlocks(lesson, ids, c.signal, current, next => {
      set(next);
      cover(false);
    }, report, focus).finally(() => {
      if (controller.current === c) {
        controller.current = null;
        toggle(false);
        cover(false);
      }
    });
  }
  useEffect(() => () => controller.current?.abort(), []);
  const generation = {progress, running, begin, stop};
  if (session.source === 'anywai' && !opening)
    return <Practice {...props} {...generation} s={session} set={set} current={current} storage={storage}/>;
  return (
    <div className={'tw-practice px-4 ' + (theme.isLight ? 'tw-light' : '')}>
      <section className={'tw-panel tw-reading ' + theme.cardBg + ' ' + theme.cardBorder + ' ' + theme.textPrimary}>
        <h1 className="text-xl font-bold">{props.lecture.title}</h1>
        <p>{running ? 'Откроем первое готовое задание. Остальные загрузятся, пока вы решаете.' :
          'С чего начнём? Каждый блок можно открыть отдельно. Задания и ответы сохраняются в этом браузере.'}</p>
        <div className="tw-grid">
          {blocks.map((name, j) => (
            <button type="button" className="tw-button" key={name} disabled={running}
              onClick={() => begin([j])}>
              <span>{name}</span><small>{progress[j] ? <Indicator item={progress[j]} /> : j === 8 ? '✎' : '6'}</small>
            </button>
          ))}
        </div>
        <GenerationStatus {...generation}/>
        <div className="flex flex-wrap gap-2">
          <button className="tw-button" onClick={props.onBackToLecture}><ArrowLeft size={15} /> К лекции</button>
          <button className="tw-button" disabled={running} onClick={() => begin(range(0,9))}>
            Создать весь комплект
          </button>
        </div>
      </section>
    </div>
  );
}
function receipt(action: string, api?: ApiInfo) {
  if (api?.missingBlocks?.length) {
    const ids = api.missingBlocks.map(b => b + 1).join(', ');
    return 'Готово блоков — ' + (9 - api.missingBlocks.length) + ' из 9. Блоки ' + ids +
      ' остались без изменений. Откройте их отдельно для генерации или обновите через меню.';
  }
  return api ? action + ' · ' + grammarModel + ' через AnyWAI · ' + (api.ms / 1000).toFixed(1) + ' с' +
    (api.tokens ? ' · ' + api.tokens + ' токенов API' : '') : '';
}
interface PracticeProps extends Props, LoadingProps {
  s: Session;
  set: (s:Session) => void;
  current: () => Session;
  storage: boolean;
}
function Practice({ lecture, currentTheme, onBackToLecture, onBackToHub, s, set, current, storage, ...generation }: PracticeProps) {
  const lesson = lecture.id,
    theme = THEMES[currentTheme] || THEMES.cyber_oasis;
  const {running, progress, begin} = generation;
  const [error, warn] = useState(''),
    [pending, loading] = useState(''),
    [notice, report] = useState(''),
    [elapsed, tick] = useState(0);
  const active = useRef<AbortController | null>(null);
  const busy = !!pending;
  function showResult(action: string, api?: ApiInfo) {
    report(receipt(action, api));
  }
  const index = s.index,
    b = Math.floor(index / 6),
    writing = index === 48,
    t = s.tasks[index]!,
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
    if (!pending) return;
    const start = Date.now();
    const timer = setInterval(() => tick(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [pending]);
  useEffect(
    () => () => {
      active.current?.abort();
    },
    [],
  );
  function navigate(n: number) {
    if (busy || blocked(progress,n)) return;
    if (n < 6 && n > 0 && s.starterPending && !s.tasks[n]) {
      if (!running) begin([0],false);
      return;
    }
    if (progress[Math.floor(n/6)]?.status === 'failed' && !s.tasks[n]) {
      if (!running) begin([Math.floor(n/6)], false);
      return;
    }
    if (!s.tasks[n]) {
      if (running) return;
      const group = Math.floor(n / 6);
      void run('Готовим блок «' + blocks[group] + '»', async signal => {
        const {next, api} = await regenerate(s, lesson, range(group * 6, group === 8 ? 1 : 6), signal);
        if (!signal.aborted) {
          set(next);
          showResult('Задания готовы', api);
          requestAnimationFrame(() => document.querySelector('.tw-question')?.scrollIntoView({block:'start'}));
        }
      });
      return;
    }
    active.current?.abort();
    active.current = null;
    loading('');
    report('');
    warn('');
    const positions = s.positions.slice();
    positions[Math.floor(n / 6)] = n % 6;
    set({ ...s, index: n, positions });
    if (Math.floor(n / 6) !== b && window.innerWidth < 670)
      requestAnimationFrame(() => document.querySelector('.tw-question')?.scrollIntoView({ block: 'start' }));
  }
  function edit(value: Entry) {
    const entries = current().entries.slice();
    entries[index] = value;
    report('');
    warn('');
    set({ ...current(), entries });
  }
  function save(correct: boolean, review?: Review) {
    const entries = current().entries.slice();
    entries[index] = { ...e, correct, review };
    const next = { ...current(), entries };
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
  async function run(label: string, fn: (signal: AbortSignal) => Promise<void>) {
    if (active.current) return;
    const c = new AbortController();
    active.current = c;
    tick(0);
    loading(label);
    report('');
    warn('');
    try {
      await fn(c.signal);
    } catch (err) {
      if (!c.signal.aborted) warn(err instanceof Error ? err.message : 'Попробуйте ещё раз.');
    } finally {
      if (active.current === c) {
        active.current = null;
        loading('');
      }
    }
  }
  function check() {
    if (!e.text.trim() || answered || busy) return;
    if (!needsReview) return save(matchAnswer(t, e.text));
    void run('Проверяем ответ', async (signal) => {
      const review = (await request(
        { action: 'review', lesson, slot: index, task: t.prompt + ' ' + t.question, answer: e.text, allowAnywai: true },
        signal,
        () => loading('Повторяем проверку'),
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
      showResult('Проверено', review.api);
    });
  }
  function renew(target: number[], same = false) {
    if (busy || active.current || running) return;
    if (
      target.some((i) => s.entries[i].text || s.entries[i].correct !== undefined) &&
      (target.length > 1 || !answered) &&
      !window.confirm(
        target.length === 49
          ? 'Сбросить ответы и черновики всего занятия? Завершённые результаты сохранятся.'
          : target.length === 1
            ? 'Заменить задание и удалить этот черновик?'
            : 'Заменить шесть заданий и сбросить их ответы?',
      )
    )
      return;
    if (same) {
      report('');
      warn('');
      set(resetEntries(s, false));
      return;
    }
    if (target.length === 49) {
      begin(range(0,9));
      return;
    }
    void run('Генерируем ' + (target.length === 1 ? 'задание' : target.length + ' заданий'), async (signal) => {
      const {next, api} = await regenerate(s, lesson, target, signal);
      if (signal.aborted) return;
      set(next);
      showResult('Обновлено · ' + target.length + ' из ' + target.length, api);
    });
  }
  function assemble(parts: number[]) {
    edit({ parts, text: parts.map((i) => t.options[i]).join(' ') });
  }
  const next = [...range(index + 1, 47 - index), ...range(0, index)].find(
    (i) => s.entries[i].correct === undefined && !blocked(progress,i) && (!running || !!s.tasks[i]),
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
                disabled={busy || blocked(progress,j*6) || (running && !s.tasks[j*6])}
                data-block={j}
                aria-pressed={b === j}
                className={button}
                onClick={() => navigate(j === 0 && progress[0]?.partial ? 0 : j * 6 + s.positions[j])}
              >
                <span>{name}</span>
                <small>
                  {waiting(progress[j]) ? <Indicator item={progress[j]!}/> : !s.tasks[j * 6] ? (progress[j]?.status === 'failed' ? 'Повторить' : 'Создать') : j === 8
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
          <GenerationStatus {...generation} busy={busy}/>
          {pending.startsWith('Готовим блок') && <p role="status" className="text-sm">{pending} · {elapsed} с</p>}
          {!storage && (
            <p role="alert">Браузер не сохраняет данные. Не закрывайте страницу до окончания занятия.</p>
          )}
        </div>
        <section className={`${panel} tw-question`} aria-label={blocks[b]}>
          <div className="flex flex-wrap gap-2 justify-between items-center">
            <h2 className="font-bold text-lg">
              {b + 1}. {blocks[b]}
            </h2>
          </div>
          {!writing && (
            <div className="flex flex-wrap gap-2">
              {slots.map((n) => (
                <button
                  className={button}
                  disabled={busy || blocked(progress,n) || !s.tasks[n]}
                  data-slot={n}
                  key={n}
                  aria-pressed={n === index}
                  onClick={() => navigate(n)}
                >
                  {blocked(progress,n) ? <LoaderCircle size={15} className="motion-safe:animate-spin" aria-label="Загружаем"/> : (n % 6) + 1}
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
                    disabled={busy || answered}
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
                    disabled={busy || answered || e.parts?.includes(j)}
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
              в {grammarModel} через AnyWAI. Не указывайте личные данные.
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
          {!pending.startsWith('Готовим блок') && <div role="status" className="text-xs empty:hidden">{busy ? pending + ' · ' + grammarModel + ' · ' + elapsed + ' с' : notice}</div>}
          <div className="flex flex-wrap gap-2 justify-between">
            <RefreshMenu
              light={!!theme.isLight}
              disabled={busy || running}
              writing={writing}
              total={49}
              onSelect={scope => renew(scope === 'set' ? range(0, 49) : scope === 'block' ? slots : [index])}
            />
            {!answered ? (
              <button
                className={primary}
                disabled={busy || !e.text.trim() || (b === 2 && e.parts?.length !== t.options.length)}
                onClick={check}
              >
                <Check size={16} />
                Проверить
              </button>
            ) : !writing && next !== undefined ? (
              <button disabled={busy} className={primary} onClick={() => navigate(next)}>
                {s.tasks[next] ? 'Дальше' : 'Создать следующий блок'}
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
          {(done > 0 || s.entries.some(entry => entry.text)) && (
            <div className="flex flex-wrap gap-4 text-sm">
              {score < done && (
                <button disabled={busy || running} onClick={() => { report(''); warn(''); set(resetEntries(s, true)); }}>
                  Повторить ошибки
                </button>
              )}
              <button disabled={busy || running} onClick={() => renew(range(0, 49), true)}>
                Очистить ответы без генерации
              </button>
            </div>
          )}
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
