import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {dailyCard,reactionFor} from '../src/engine/DailyCard.ts';
import {sampleTurn,TURN} from '../src/renderer/SquikyTurn.ts';
import {cardMetrics} from '../src/renderer/TableLayout.ts';
import deck from '../src/data/decks/belline.json' with {type:'json'};

test('local day remains stable through the clock change and cycles through 24 illustrations',()=>{
  const ids=new Set(),prompts=new Set(),reactions=new Set();
  for(let d=20;d<44;d++){
    const draw=dailyCard(new Date(2026,2,d));
    assert.deepEqual(draw,dailyCard(new Date(2026,2,d,23,59)));
    assert.ok(existsSync(new URL('../assets/oracle-art/'+draw.id+'_albedo.webp',import.meta.url)));
    reactions.add(reactionFor(deck.cards.find(c=>c.id===draw.id).correspondences.polarity));
    ids.add(draw.id);prompts.add(draw.prompt);
  }
  assert.equal(ids.size,24);assert.equal(prompts.size,24);assert.equal(reactions.size,3);
});
test('reactions leave the grip intact, then change posture and blink timing',()=>{
  const at=(t,r)=>sampleTurn(t,cardMetrics([58,98]),0,0,r).pose;
  for(let t=TURN.touch;t<=TURN.land;t+=.05){
    for(const r of ['study','alert'])assert.deepEqual(at(t,r),at(t,'delight'));
  }
  assert.ok(at(4,'delight').ruffle>0);
  assert.equal(at(4,'alert').ruffle,0);
  assert.ok(at(4,'alert').gripY>at(4,'study').gripY);
  assert.equal(at(4.24,'alert').blink,1);
});
