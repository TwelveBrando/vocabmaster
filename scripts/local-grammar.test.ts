import assert from 'node:assert/strict';
import { GRAMMAR_A1_TOPICS } from '../src/data/grammarA1Data';
import { generateBatch } from '../src/services/grammarBatch';
import { GrammarService } from '../src/services/grammarService';
import { grammarRoute } from '../web/lib/grammar-api.js';

const values = new Map<string,string>();
Object.assign(globalThis, {localStorage:{
  getItem:(k:string) => values.get(k) ?? null,
  removeItem:(k:string) => values.delete(k),
  setItem:(k:string,v:string) => values.set(k,v),
}});
const lessons = GRAMMAR_A1_TOPICS.slice(1).flatMap(topic => topic.subtopics.map(subtopic => subtopic.lectureId));
let calls = 0;
let duplicate = false;
globalThis.fetch = async (_, opts) => {
  const payload = JSON.parse(String(opts?.body));
  const handler = grammarRoute(async () => {
    calls++;
    const rows = Array.from({length:24}, (_,i) =>
      'My ' + String.fromCharCode(97 + (duplicate ? 0 : i)) + String.fromCharCode(97 + calls % 26) + ' friend ___ here.|is|are|am|Укажите форму');
    return {rows};
  });
  let response:Response | undefined;
  await handler({body:payload}, {
    status(code:number) {throw Error(String(code))}, set(){},
    json(body:object){response = Response.json({...body, api:{model:'gpt-6.1-terra',ms:3,tokens:5}})}
  });
  return response!;
};
const signal = new AbortController().signal;
for(const lesson of lessons) {
  const before = calls;
  const {items} = await generateBatch(lesson, 'set', 'multiple_choice', signal);
  assert.equal(items.length,21);
  assert.equal(new Set(items.map(item=>item.id)).size,21);
  for(const item of items) {
    if(item.type === 'fill_blank') assert.equal(item.options, undefined);
    else assert.ok(item.options?.includes(item.correctAnswer));
  }
  const block = await generateBatch(lesson, 'block','fill_blank',signal,items.map(x=>x.id));
  assert.equal(block.items.length,7);
  assert.ok(block.items.every(item=>item.type==='fill_blank'));
  const one = await generateBatch(lesson,'item','find_mistake',signal);
  assert.equal(one.items.length,1);
  assert.equal(one.items[0].type,'find_mistake');
  assert.equal(calls,before+3);
}
duplicate = true;
await assert.rejects(generateBatch(lessons[0],'set','multiple_choice',signal));
const service = new GrammarService();
const score = service.recordExerciseScore('local-score', 7, 6, 5, 21).passedExercises['local-score'];
assert.equal(score.totalScore, 18);
assert.equal(score.maxPossible, 21);
assert.equal(service.recordExerciseScore('old-score', 5, 5, 5, 15).passedExercises['old-score'].maxPossible, 15);
assert.ok(service.getA1Topics().slice(1).every(topic => topic.subtopics.every(subtopic => subtopic.exercisesCount === 21)));
assert.ok(service.getA1Topics()[0].subtopics.every(subtopic => subtopic.exercisesCount === 48));
console.log('Terra grammar mock passed', lessons.length, 'lessons');
