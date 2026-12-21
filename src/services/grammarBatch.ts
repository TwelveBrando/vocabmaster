import type { GrammarExercise, GrammarExerciseType } from '../types/grammar';
import { grammarModel, request, type ApiInfo } from './pilotPractice';
import { grammarAnswersMatch } from './grammarService';

function shuffle(values: string[]) {
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}

function exercise(row: string[], type: GrammarExerciseType, id: string): GrammarExercise {
  const [sentence, answer, first, second, cue] = row;
  const [wrong, other] = shuffle([first, second]);
  const mistake = type === 'find_mistake';
  const correction = (word: string) => wrong + ' → ' + word;
  const alternatives: Record<string, string[]> = {
    "isn't": ['is not'], "aren't": ['are not'], "don't": ['do not'], "doesn't": ['does not'],
    "can't": ['cannot', 'can not'], "mustn't": ['must not'], "weren't": ['were not'],
    "don't have to": ['do not have to'], '—': ['-', 'нет артикля'],
  };
  return {
    id, type, question: sentence.replace('___', mistake ? wrong : '______'),
    prompt: mistake ? 'Исправьте «' + wrong + '». ' + cue : cue,
    correctAnswer: mistake ? correction(answer) : answer,
    options: type === 'fill_blank' ? undefined : shuffle(mistake
      ? [correction(answer), correction(other)] : [answer, wrong, other]),
    acceptableAnswers: type === 'fill_blank' ? alternatives[answer.toLowerCase()] : undefined,
    explanation: cue + ' · ' + sentence.replace('___', answer === '—' ? '' : answer),
    hint: cue,
  };
}

export type Scope = 'item' | 'block' | 'set';
const normalize = (s: string) => s.toLowerCase().replace(/[^a-z_ ]/g, '').replace(/ +/g, ' ').trim();
const memory = new Map<string, string[]>();

export async function generateBatch(lesson: string, scope: Scope, type: GrammarExerciseType,
  signal: AbortSignal, current: string[] = []) {
  const key = 'tw_recent_' + lesson;
  let previous = memory.get(lesson) || [];
  try {
    localStorage.removeItem('vocab_grammar_local_history_v1');
    const saved = JSON.parse(localStorage.getItem(key) || '[]');
    if (!previous.length && Array.isArray(saved)) previous = saved.filter(x => typeof x === 'string');
  } catch { /* use session history */ }
  const recent = [...new Set([...current, ...previous])].slice(0, 60);
  const response: { rows: string[][]; api: ApiInfo } = await request({
    action: 'generate', scope, lesson, slot: 0, recent: recent.map(x => x.slice(0, 90)),
  }, signal);
  signal.throwIfAborted();
  const used = new Set(recent);
  const items: GrammarExercise[] = [];
  const count = scope === 'set' ? 21 : scope === 'block' ? 7 : 1;
  if (!response?.api?.model || !Array.isArray(response.rows)) throw Error('Нет подтверждения от ' + grammarModel + '.');
  for (const row of response.rows) {
    const id = normalize(row[0]);
    const options = row.slice(1, 4);
    if (!id || used.has(id) || options.some((x, i) => options.slice(i + 1).some(y => grammarAnswersMatch(x, y)))) continue;
    used.add(id);
    const kind = scope !== 'set' ? type : items.length < 7 ? 'multiple_choice' : items.length < 14 ? 'fill_blank' : 'find_mistake';
    items.push(exercise(row, kind, id));
    if (items.length === count) break;
  }
  if (items.length !== count) throw Error(grammarModel + ' не дал достаточно разных заданий. Попробуйте ещё раз.');
  const history = [...items.map(x => x.id), ...recent].slice(0, 60);
  memory.set(lesson, history);
  try { localStorage.setItem(key, JSON.stringify(history)); } catch { /* use memory */ }
  return { items, api: response.api };
}
