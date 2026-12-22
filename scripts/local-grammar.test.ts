import assert from 'node:assert/strict';
import { GrammarService } from '../src/services/grammarService';
import { grammarRoute, verifyReview } from '../web/lib/grammar-api.js';
import { units } from '../web/lib/course.js';
import { matchAnswer } from '../web/lib/pilot.js';
import { generateBlocks, request, readSession, regenerate, persist, resetEntries, overview } from '../src/services/pilotPractice';

const values = new Map<string,string>();
Object.assign(globalThis, {localStorage:{
  getItem:(k:string) => values.get(k) ?? null,
  removeItem:(k:string) => values.delete(k),
  setItem:(k:string,v:string) => values.set(k,v),
}});
const service = new GrammarService();
const topics = service.getA1Topics();
const lessons = topics.slice(1).flatMap(topic => topic.subtopics.map(subtopic => subtopic.lectureId));
assert.deepEqual(lessons.sort(), Object.keys(units).sort());
assert.equal(topics.length, 9);
for (const topic of topics) for (const sub of topic.subtopics) {
  const lecture = service.getLectureBySubtopicId(sub.id)!;
  assert.equal(sub.lectureId, lecture.id);
  assert.equal(lecture.topicId, topic.id);
  assert.equal(sub.readTimeMinutes, lecture.readTimeMinutes);
  assert.equal(sub.exercisesCount, 48);
  assert.ok(lecture.contentSections.length >= 2);
  assert.equal(lecture.contentSections.at(-1)?.examples?.length, 2);
}

let calls = 0;
let duplicate = false;
let repair = false;
let timeout = false;
function fixture(block:number, i:number) {
  const tag = 'Park ' + calls + ' ' + block + ' ' + (duplicate ? 0 : i);
  return [
    'She ___ in '+tag+'.|works|work|working|Каждый день|С she добавляем s.',
    'He ___ in '+tag+'.|runs|Поставьте run в нужную форму.|После he нужен глагол с s.',
    'She walks in '+tag+'.|Начните с подлежащего.|После she у глагола есть s.',
    'She jump in '+tag+'.|She jumps in '+tag+'.|После she нужна форма jumps.',
    'They sing in '+tag+'.|She sings in '+tag+'.|Замените they на she.|У sings есть окончание s.',
    'Она играет в '+tag+'.|She plays in '+tag+'.|После she у глагола есть s.',
    'Where does he eat near '+tag+'?|He eats near '+tag+'.|Он ест рядом с парком.|У eats есть окончание s.',
    'Опишите его прогулку в '+tag+'.|He walks in '+tag+'.|После he нужен глагол с s.',
    'Вы обсуждаете с друзьями прогулку в '+tag+'.',
  ][block];
}
globalThis.fetch = async (_, opts) => {
  const payload = JSON.parse(String(opts?.body));
  assert.equal(payload.action, 'generate');
  assert.ok(!String(opts?.body).includes('secret draft'));
  const handler = grammarRoute(async (system:string) => {
    calls++;
    assert.ok(system.includes(units[payload.lesson].topic));
    if (timeout && system.includes('b0 (')) throw new DOMException('slow', 'TimeoutError');
    if (repair && system.includes('b1 (') && !system.includes('b0 (')) {
      assert.ok(system.includes('b1 (2 strings)'));
      assert.ok(!system.includes('b2 ('));
      return {b1:[fixture(1,7)]};
    }
    const groups = payload.scope === 'set' ? (system.includes('b0 (') ? [0,1,2,3] : [4,5,6,7,8]) : [Math.floor(payload.slot / 6)];
    for (const b of groups) assert.ok(system.includes('b' + b + ' ('));
    return Object.fromEntries(groups.map(b => ['b'+b, Array.from({length:repair && b===1?5:b===8?2:8},(_,i)=>fixture(b,i))]));
  });
  let response:Response | undefined;
  let status = 200;
  await handler({body:payload}, {
    status(code:number) { status=code;return this; }, set(){},
    json(body:object){response = Response.json({...body, api:{model:'gpt-6.1-terra',ms:3,tokens:5}}, {status})}
  });
  return response!;
};
const signal = new AbortController().signal;
const all = Array.from({length:49}, (_,i)=>i);
for (const lesson of lessons) {
  const before = calls;
  const start = readSession(lesson);
  const writing = (await regenerate(start,lesson,[48],signal)).next;
  assert.equal(writing.tasks.filter(Boolean).length,1);
  assert.equal(writing.index,48);
  assert.equal(resetEntries(writing,false).index,48);
  for (const target of units[lesson].targets) assert.ok(writing.tasks[48]!.prompt.includes(target));
  writing.entries[48].text='secret draft';
  assert.ok(persist(lesson,writing));
  let session = readSession(lesson);
  assert.equal(session.entries[48].text,'secret draft');
  for(let b=7;b>=0;b--){
    const slots = all.slice(b*6,b*6+6);
    session = (await regenerate(session,lesson,slots,signal)).next;
    assert.equal(session.index,b*6);
    assert.ok(persist(lesson,session));
    session = readSession(lesson);
    assert.equal(session.entries[48].text,'secret draft');
    for (const n of slots) {
      const t=session.tasks[n]!;
      assert.equal(t.slot,n);
      assert.ok(matchAnswer(t,t.answer));
      assert.ok(!matchAnswer(t,'incorrect'));
      if (b===0) assert.equal(t.options.filter(s=>matchAnswer(t,s)).length,1);
      if (b===2) assert.ok(!matchAnswer(t,t.options.join(' ')));
    }
  }
  assert.equal(new Set(session.tasks.map(t=>t!.scene)).size,49);
  assert.equal(overview(lesson)?.done,0);
  session.entries[1]={text:'correct',correct:true};
  const item=(await regenerate(session,lesson,[0],signal)).next;
  assert.notEqual(item.tasks[0]!.scene, session.tasks[0]!.scene);
  assert.equal(item.entries[1].correct,true);
  assert.equal(item.entries[48].text,'secret draft');
  const whole=(await regenerate(item,lesson,all,signal)).next;
  assert.equal(whole.tasks.filter(Boolean).length,49);
  assert.equal(whole.entries[48].text,'');
  assert.ok(whole.tasks.every(t=>!item.tasks.some(old=>old?.scene===t?.scene)));
  assert.equal(calls,before+12);
  const targets=units[lesson].targets;
  const answer='I play tennis. She swims here. We walk home. I like sports.';
  const marked={onTopic:true,feedback:'Проверьте текст.',other:'',evidence:[]};
  const empty=verifyReview(lesson,48,answer,marked);
  assert.deepEqual(empty.missing,targets);
  assert.equal(empty.correct,false);
  assert.throws(()=>verifyReview(lesson,48,answer,{...marked,evidence:[{category:targets[0],quote:'Invented words',valid:true,reason:'Верно.',correction:''}]}));
}
const labels=units.lecture_a1_2_1.targets;
const correct=verifyReview('lecture_a1_2_1',48,'I play tennis. She swims here. We walk home. I like sports.', {
  onTopic:true, feedback:'Всё верно.',other:'',
  evidence:['I play tennis','She swims here'].map((quote,i)=>({category:labels[i],quote,valid:true,reason:'Верно.',correction:''})),
});
assert.equal(correct.correct,true);
assert.equal(correct.found,2);
repair=true;
const initialCalls = calls;
const repaired = await regenerate(readSession(lessons[0]), lessons[0], all, signal);
assert.equal(repaired.next.tasks.filter(Boolean).length,49);
assert.equal(calls,initialCalls+3);
repair=false;
timeout=true;
values.clear();
const partial = await regenerate(readSession('lecture_a1_2_1'), 'lecture_a1_2_1', all, signal);
assert.deepEqual(partial.api.missingBlocks, [0,1,2,3]);
assert.equal(partial.next.tasks.filter(Boolean).length,25);
assert.equal(partial.next.index,24);
repaired.next.entries[1].text='secret draft';
const preserved=await regenerate(repaired.next,lessons[0],all,signal);
assert.equal(preserved.next.entries[1].text,'secret draft');
assert.equal(preserved.next.tasks[1],repaired.next.tasks[1]);
timeout=false;
duplicate=true;
await assert.rejects(regenerate(readSession(lessons[0]),lessons[0],all,signal));
duplicate=false;
const originalFetch = globalThis.fetch;
let inFlight=0, peak=0;
const sequence:number[]=[];
const lessonId = 'lecture_a1_9_1';
const ids = Array.from({length:9},(_,i)=>i);
const wait = (ms:number) => new Promise(resolve=>setTimeout(resolve,ms));
let broken=true;
globalThis.fetch = async (url, opts) => {
  const {slot,scope} = JSON.parse(String(opts?.body));
  assert.equal(scope,slot===48 || (slot===0 && scope==='item')?'item':'block');
  sequence.push(slot);
  peak=Math.max(peak,++inFlight);
  await wait(slot===0 && sequence.length < 14 ? 32 : 2);
  inFlight--;
  if (slot===12 && broken) return Response.json({error:'other'},{status:400});
  return originalFetch(url,opts);
};
let live = readSession(lessonId);
const states:string[]=[];
const commit = (next:typeof live) => {
  live=next;
  if (!live.entries[6].text) live.entries[6].text='secret draft';
};
const report = (b:number,p:{status:string})=>{states[b]=p.status};
await generateBlocks(lessonId,ids,signal,()=>live,commit,report);
assert.equal(live.index,6);
assert.equal(peak,2);
assert.equal(sequence.length,10);
assert.equal(states[2],'failed');
assert.equal(live.tasks.filter(Boolean).length,43);
assert.equal(live.entries[6].text,'secret draft');
broken=false;
await generateBlocks(lessonId,[2],signal,()=>live,commit,report,false);
assert.equal(live.index,6);
assert.equal(sequence.length,11);
assert.equal(new Set(live.tasks.map(t=>t!.scene)).size,49);
assert.equal(live.entries[6].text,'secret draft');
const stop = new AbortController();
const job=generateBlocks(lessonId,ids,stop.signal,()=>live,()=>assert.fail('late commit'),report);
stop.abort();
await job;
assert.equal(sequence.length,13);
let fast=readSession(lessonId);
const interrupted = new AbortController();
const fastCommit = (next:typeof fast) => {
  fast=next;
  if(fast.starterPending) {
    fast.entries[0]={text:'correct',correct:true};
    persist(lessonId,fast);
    interrupted.abort();
  }
};
await generateBlocks(lessonId,ids,interrupted.signal,()=>fast,fastCommit,report);
fast=readSession(lessonId);
assert.equal(fast.starterPending,true);
assert.equal(fast.tasks[0]?.slot,0);
assert.equal(fast.tasks[1],null);
const original = fast.tasks[0];
await generateBlocks(lessonId,[0],signal,()=>fast,n=>{fast=n},report,false);
assert.equal(fast.starterPending,false);
assert.equal(fast.index,0);
assert.equal(fast.tasks[0],original);
assert.equal(fast.entries[0].correct,true);
assert.ok(fast.tasks.slice(0,6).every(Boolean));
let attempts=0;
globalThis.fetch=async()=> ++attempts===1 ? Response.json({error:'busy'},{status:503}) : Response.json({correct:true});
assert.ok((await request({action:'review'},signal)).correct);
assert.equal(attempts,2);
attempts=0;
globalThis.fetch=async()=>{attempts++;return Response.json({error:'quota',retryAfter:120},{status:429})};
await assert.rejects(request({action:'review'},signal));
assert.equal(attempts,1);
globalThis.fetch=originalFetch;
console.log('PASS out of order, draft, isolated failure, retry, abort, busy and quota');
const score = service.recordExerciseScore('local-score', 7, 6, 5, 21).passedExercises['local-score'];
assert.equal(score.totalScore, 18);
assert.equal(score.maxPossible, 21);
assert.equal(service.recordExerciseScore('old-score', 5, 5, 5, 15).passedExercises['old-score'].maxPossible, 15);
console.log('Terra course tests passed', lessons.length, 'expanded lessons, 9 formats, restore and regenerate');
