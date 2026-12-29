import test from 'node:test';
import assert from 'node:assert/strict';
import {PhoneTrace} from '../src/renderer/PhoneTrace.ts';

test('phone report separates gestures, ignores idle and counts stalls without clamping',()=>{
  const t=new PhoneTrace();
  t.add(0,null,'',0);
  for(let i=1;i<=25;i++)t.add(i*20,'Mélange','portrait',900000);
  t.add(650,'Distribution','portrait',600000);
  t.add(700,null,'',0);
  t.add(5000,null,'',0);
  t.add(5020,'Tout révéler','portrait',600000);
  const s=t.describe();
  assert.match(s,/Mélange · portrait\n900–900 kpx · 25 intervalles · 0.5 s\n50 FPS · p95 20 ms · 0 pauses/);
  assert.match(s,/Distribution · portrait\n.*\n7 FPS · p95 150 ms · 1 pauses/);
  assert.match(s,/Tout révéler · portrait/);
  assert.doesNotMatch(s,/4300 ms/);
});
test('pause excludes long background gaps, profiles split and reset clears the trace',()=>{
  const t=new PhoneTrace();
  t.add(10,null,'',0);
  t.add(40,'Lecture','portrait',300000);
  t.pause();
  t.add(10000,'Lecture','paysage',900000);
  t.add(10040,'Lecture','paysage',800000);
  t.add(10080,'Lecture','paysage',600000);
  assert.match(t.describe(),/Lecture · portrait/);
  assert.match(t.describe(),/Lecture · paysage\n600–800 kpx.*\n25 FPS · p95 40 ms · 0 pauses/);
  t.reset();
  assert.doesNotMatch(t.describe(),/Lecture/);
});
