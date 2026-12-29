import test from 'node:test';
import assert from 'node:assert/strict';
import {cabinClock,cabinHours} from '../src/renderer/CabinHours.ts';

test('local daylight wraps through midnight and preserves the blue-hour reference',()=>{
  assert.deepEqual(cabinHours(0),cabinHours(24));
  assert.deepEqual(cabinHours(20),{forest:[1,1,1],light:[1,1,1],power:1});
  assert.ok(cabinHours(10).power>cabinHours(18).power);
  assert.ok(cabinHours(18).forest[0]>cabinHours(10).forest[0]);
  assert.ok(cabinHours(23).forest[2]>cabinHours(23).forest[0]);
  let last=cabinHours(0);
  for(let m=1;m<=1440;m++){
    const p=cabinHours(m/60);
    assert.ok(p.power>=.63&&p.power<=1.16);
    p.forest.forEach((v,i)=>assert.ok(v>0&&Math.abs(v-last.forest[i])<.05));
    last=p;
  }
});

test('one lighting update per local minute, including resume and clock changes',()=>{
  const seen=[],clock=cabinClock(p=>seen.push(p));
  const local=(hour,minute=0)=>new Date(2026,11,29,hour,minute).getTime();
  clock(local(8));clock(local(8)+59999);
  clock(local(8,1));clock(local(22));clock(local(7));
  assert.deepEqual(seen,[8,8+1/60,22,7].map(cabinHours));
});
