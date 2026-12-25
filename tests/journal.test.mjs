import test from 'node:test';
import assert from 'node:assert/strict';
import { saveReadingToJournal, listJournalReadings, deleteJournalReading } from '../src/storage/ReadingJournal.ts';

const KEY='arcana_rtx_journal_fallback';
const report=(readingId,timestampIso='2026-01-01T10:00:00.000Z')=>({
  readingId,timestampIso,question:'Mon tirage',spreadId:'free_table',
  polaritySummary:{overallClimate:'équilibré'},drawnCards:[{card:{nameFr:'L’Étoile'}}],
});
function globals(t,{db,local}){
  for(const [name,value] of [['indexedDB',db],['localStorage',local]]){
    const original=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(()=>original?Object.defineProperty(globalThis,name,original):delete globalThis[name]);
  }
}
function memoryStorage(initial){
  const values=new Map(initial===undefined?[]:[[KEY,initial]]);
  return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
}
function fakeDb(initial=[]){
  const records=new Map(initial.map(r=>[r.readingId,r]));
  let closeCount=0;
  return {get closeCount(){return closeCount},open(){
    const req={};
    req.result={
      close(){closeCount++},
      transaction(){
        const tx={};
        const issue=(result)=>{queueMicrotask(()=>tx.oncomplete?.());return {result}};
        tx.objectStore=()=>({
          put(r){records.set(r.readingId,r);return issue(r.readingId)},
          getAll(){return issue([...records.values()])},
          delete(id){records.delete(id);return issue(undefined)},
        });
        return tx;
      }
    };
    queueMicrotask(()=>req.onsuccess?.());
    return req;
  }};
}

test('storage unavailable: consultation can complete without an unhandled rejection',async t=>{
  globals(t,{db:undefined,local:{getItem(){throw Error('denied')},setItem(){throw Error('quota')}}});
  assert.equal(await saveReadingToJournal(report('a')),false);
  assert.deepEqual(await listJournalReadings(),[]);
  assert.equal(await deleteJournalReading('a'),false);
});
test('blocked IndexedDB falls back, upserts stable IDs and deletes locally',async t=>{
  const local=memoryStorage();
  globals(t,{db:{open(){const req={};queueMicrotask(()=>req.onblocked());return req}},local});
  assert.equal(await saveReadingToJournal(report('a')),true);
  assert.equal(await saveReadingToJournal(report('a','2026-01-02T10:00:00.000Z')),true);
  assert.equal(await saveReadingToJournal(report('b')),true);
  assert.deepEqual((await listJournalReadings()).map(r=>r.readingId),['a','b']);
  assert.equal(await deleteJournalReading('a'),true);
  assert.deepEqual((await listJournalReadings()).map(r=>r.readingId),['b']);
});
test('recovers earlier fallback entries after IndexedDB returns; deletes both copies',async t=>{
  const older=report('a'),newer=report('a','2026-01-02T10:00:00.000Z');
  const db=fakeDb([older,report('b')]);
  const local=memoryStorage(JSON.stringify([newer,report('c'),null,{readingId:'invalid'}]));
  globals(t,{db,local});
  assert.deepEqual((await listJournalReadings()).map(r=>r.readingId),['a','c','b']);
  assert.equal((await listJournalReadings())[0].timestampIso,newer.timestampIso);
  assert.equal(await deleteJournalReading('a'),true);
  assert.deepEqual((await listJournalReadings()).map(r=>r.readingId),['c','b']);
  assert.equal(await saveReadingToJournal(report('d')),true);
  assert.ok((await listJournalReadings()).some(r=>r.readingId==='d'));
  assert.equal(db.closeCount,6);
});
test('malformed local fallback does not crash journal',async t=>{
  globals(t,{db:undefined,local:memoryStorage('{"not":"an array"}')});
  assert.deepEqual(await listJournalReadings(),[]);
  assert.equal(await saveReadingToJournal(report('a')),true);
  assert.equal((await listJournalReadings()).length,1);
});
