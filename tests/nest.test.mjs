import {test} from 'node:test';
import assert from 'node:assert/strict';
import {visitNest,paintNest} from '../src/storage/Nest.ts';

test('daily nest survives refresh, calendar boundaries and skipped days',()=>{
  let saved=null;
  const store={getItem:()=>saved,setItem:(_,v)=>saved=v};
  const day=d=>visitNest(new Date(2026,11,d,23,59),store);
  assert.deepEqual([31,31,32,36,37,42,45].map(day),[1,1,2,3,4,5,5]);
  assert.deepEqual(Object.keys(JSON.parse(saved)),['day','count']);
});
test('blocked storage and invalid stages cannot break the room',()=>{
  for(const entry of ['INVALID','{"day":20261229,"count":-1}','{"day":20261229,"count":100}']){
    assert.equal(visitNest(new Date(),{getItem:()=>entry,setItem(){throw Error()}}),1);
  }
  assert.equal(visitNest(new Date(),{getItem(){throw Error()},setItem(){throw Error()}}),1);
});
test('one atlas crop per plate, correct aspect at both orientations',()=>{
  for(const portrait of [true,false])for(let n=1;n<=5;n++){
    const draws=[];
    paintNest({save(){},restore(){},drawImage(...a){draws.push(a)}},{},n,portrait,-10,-20,800,900);
    assert.equal(draws.length,1);
    const [,sx,sy,sw,sh,x,y,w,h]=draws[0];
    assert.deepEqual([sx,sy,sw,sh],[0,200*(n-1),360,200]);
    assert.ok(Math.abs(w/h-1.8)<.001&&x>0&&x+w<790&&y>0&&y+h<300);
  }
});
