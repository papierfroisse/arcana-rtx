import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BELLINE_1} from '../src/data/readings/belline1.ts';
import {BELLINE_2,BELLINE_PAIRS} from '../src/data/readings/belline2.ts';
import {BELLINE_DEPTH} from '../src/data/readings/belline3.ts';
import {WRITTEN,DEPTH,LINKS,PAIRS} from '../src/data/readings/index.ts';
import {BELLINE_PAIRS_MORE} from '../src/data/readings/belline4.ts';
import {closedQuestion,faceOf,lineAt,loadReadings,placeOf,themeOf} from '../src/engine/CardVoice.ts';
import {composeSeerReading} from '../src/engine/SeerNarratorLocal.ts';
import {analyzeReading} from '../src/engine/divination/EsotericAnalyzer.ts';
import {SPREAD_CATALOG} from '../src/engine/divination/SpreadDefinitions.ts';
import {cardReadingSections} from '../src/ui/ReadingContent.ts';

await loadReadings();
const deck=JSON.parse(fs.readFileSync(new URL('../src/data/decks/belline.json',import.meta.url)));
const all={...BELLINE_1,...BELLINE_2};
const card=n=>deck.cards.find(c=>c.id==='belline_'+String(n).padStart(2,'0'));
const draw=(spread,list,question='')=>{
  const drawnCards=list.map(([n,r],i)=>({slotIndex:i,slotLabel:SPREAD_CATALOG[spread].slots[i].labelFr,card:card(n),orientation:r?'reversed':'upright'}));
  return composeSeerReading(analyzeReading({readingId:'t',deckId:'belline',spreadId:spread,question,drawnCards}));
};
test('every Belline card is written on both sides, without repeats',()=>{
  const seen=new Map();
  for(const c of deck.cards){
    const entry=all[c.id];
    assert.equal(entry.length,c.id==='belline_00'?1:2,c.id);
    for(const face of entry){
      assert.equal(face.length,10,c.id);
      assert.ok(face[0]>=-2&&face[0]<=2);
      for(const text of face.slice(1)){
        assert.match(text,/^[A-ZÀÉÊÇ].{8,}[.?]$/,c.id+text);
        assert.doesNotMatch(text,/'|\bvotre\b|\bvos\b/,c.id+text);
        assert.ok(!seen.has(text),text);seen.set(text,c.id);
      }
    }
  }
  for(const c of deck.cards){
    const [trap,worst,signs]=BELLINE_DEPTH[c.id];
    for(const text of c.id==='belline_00'?[trap,signs]:[trap,worst,signs]){
      assert.match(text,/^[A-ZÀÉÊÇ].{20,}[.?]$/,c.id+text);
      assert.ok(!seen.has(text),text);seen.set(text,c.id);
    }
  }
  for(const key of Object.keys(BELLINE_PAIRS)){
    const [a,b]=key.split('-').map(Number);
    assert.ok(a<b&&card(a)&&card(b),key);
  }
});
const load=name=>JSON.parse(fs.readFileSync(new URL('../src/data/decks/'+name+'.json',import.meta.url))).cards;
const table=(name,spread,list,question='')=>{
  const cards=load(name);
  const drawnCards=list.map(([n,r],i)=>({slotIndex:i,slotLabel:SPREAD_CATALOG[spread].slots[i].labelFr,card:cards.find(c=>c.id===name+'_'+String(n).padStart(2,'0')),orientation:r?'reversed':'upright'}));
  return composeSeerReading(analyzeReading({readingId:'t',deckId:name,spreadId:spread,question,drawnCards}));
};
test('Lenormand and Marseille are fully written, without repeats, « vous » or a gendered player',()=>{
  const seen=new Map(),bad=[];
  const check=(text,id,min=8)=>{
    if(!new RegExp('^[A-ZÀÉÊÇ].{'+min+',}[.?]$').test(text))bad.push(id+' forme : '+text);
    if(/'|\b(vous|votre|vos)\b/i.test(text.replace(/rendez-vous/g,'').replace(/\b(vous vous|vous (déchirez|retrouvez|recommencez|deux|êtes)|entre vous|pour vous deux)\b/gi,'')))bad.push(id+' vous : '+text);
    if(/\b[Tt]u (es|seras|étais|te sens|restes) (?:très |trop |déjà )?(?:seul|prêt|perdu|épuisé|fatigué|bloqué|isolé|déçu|entouré|attaché|fort|sûr)\b/.test(text))bad.push(id+' genre : '+text);
    if(seen.has(text))bad.push(id+' doublon : '+text);seen.set(text,id);
  };
  for(const [name,written,sides] of [['lenormand',WRITTEN,1],['marseille',WRITTEN,2]])for(const c of load(name)){
    const entry=written[c.id];assert.equal(entry?.length,sides,c.id);
    for(const face of entry){assert.equal(face.length,10,c.id);assert.ok(face[0]>=-2&&face[0]<=2);face.slice(1).forEach(t=>check(t,c.id))}
    const [trap,worst,signs]=DEPTH[c.id];[trap,signs,...sides===2?[worst]:[]].forEach(t=>check(t,c.id));
    if(sides===1)check(LINKS[c.id][1],c.id);
    for(const key of Object.keys(PAIRS[name])){const [a,b]=key.split('-').map(Number);assert.ok(a<b&&b<=(sides===1?36:21),key)}
  }
  assert.deepEqual(bad,[]);
});
test('Lenormand cards act on their neighbour, whatever the pair',()=>{
  const three=table('lenormand','three_cards',[[24],[23],[8]]).act3Synergies;
  assert.deepEqual(three,['Le Cœur + Les Souris : L’amour s’use.','Les Souris + Le Cercueil : Une perte, un souci qui ronge. Cela s’arrête. Il n’y aura pas de retour.']);
  // Rows of three: the third and the fourth card do not touch.
  assert.equal(table('lenormand','box_of_nine',[1,2,3,4,5,6,7,8,9].map(n=>[n])).act3Synergies.length,6);
  const all=table('lenormand','grand_tableau',Array.from({length:36},(_,i)=>[i+1]));
  assert.deepEqual(all.story.map(s=>s.title),['Amour','Travail','Argent','Santé']);
  assert.ok(all.act3Synergies.length>=5&&!/undefined|null/.test(JSON.stringify(all)));
});
test('Marseille reads its reversed side and its dark pairs',()=>{
  assert.match(table('marseille','three_cards',[[13],[16],[9,true]]).act4Synthesis,/finit mal/);
  assert.ok(table('marseille','three_cards',[[13],[16],[9]]).act3Synergies.some(s=>/très dur/.test(s)));
});
test('hard cards stay hard: illness, loss and endings are named',()=>{
  assert.match(faceOf({card:card(17),orientation:'upright'}).health,/problème de santé/);
  for(const n of [11,17,21,32,34,35,38,46,47,48,50])assert.equal(faceOf({card:card(n),orientation:'upright'}).tone,-2);
  const n=draw('three_cards',[[48],[50],[46]]);
  assert.match(n.act1Opening,/mauvais/);
  assert.match(n.act4Synthesis,/finit mal/);
});
test('place and side both change what a card says',()=>{
  const at=(slotLabel,orientation='upright')=>lineAt({card:card(27),slotIndex:0,slotLabel,orientation});
  assert.equal(new Set([at('Passé récent'),at('Présent concret'),at('Issue concrète'),at('Issue concrète','reversed')]).size,4);
  const nine=SPREAD_CATALOG.box_of_nine.slots.map(s=>placeOf(s.labelFr));
  assert.deepEqual(nine,['past','now','next','past','now','next','past','now','next']);
  assert.deepEqual(SPREAD_CATALOG.french_cross.slots.map(s=>placeOf(s.labelFr)),['help','block','advice','next','now']);
  assert.deepEqual(SPREAD_CATALOG.celtic_cross.slots.map(s=>placeOf(s.labelFr)),['now','block','past','past','hope','next','self','others','hope','next']);
});
test('the question brings its own subject to the front',()=>{
  for(const [q,t] of [['Est-ce qu’il m’aime encore ?','love'],['Vais-je trouver un emploi ?','work'],['Ma santé va-t-elle s’améliorer ?','health'],['Vais-je rembourser mes dettes ?','money'],['Que dois-je savoir ?',null]])assert.equal(themeOf(q),t,q);
  const d={card:card(48),orientation:'reversed',slotIndex:8,slotLabel:'Issue concrète'};
  assert.deepEqual(cardReadingSections(d,'Ma santé ?').slice(0,4).map(s=>s.title),['Essentiel','À cette place : Issue concrète','Le pire','Santé']);
  assert.match(draw('three_cards',[[11],[29],[12]],'Est-ce qu’il m’aime ?').story[0].title,/amour/);
});
test('a disaster on the way is not hidden by a kind last card',()=>{
  assert.match(draw('box_of_nine',[[29],[27,true],[14],[11],[17],[48],[16],[39,true],[12]]).act4Synthesis,/sur le chemin il y a Fatalité/);
});
test('it is a game: no text sends the player to a doctor or a helpline',()=>{
  const all=JSON.stringify([WRITTEN,DEPTH,PAIRS,draw('three_cards',[[17],[5],[26]],'Ma santé ?')]).replace('On ne te consulte plus.','');
  assert.deepEqual(all.match(/.{30}(3114|\ble 15\b|(à|vois|voir|au) (un |ton )?médecin|\bconsulte( vite|r)?[,.]|fais-toi (aider|suivre|examiner)|parles-en|sans avis médical|appelle à l’aide).{0,20}/gi)??[],[]);
});
test('a pair is read only when both cards are upright',()=>{
  assert.ok(draw('three_cards',[[11],[27],[5]]).act3Synergies.some(s=>/infidélité/.test(s)));
  assert.ok(!draw('three_cards',[[11],[27,true],[5]]).act3Synergies.some(s=>/infidélité/.test(s)));
});
import {reactionToTone} from '../src/engine/DailyCard.ts';
test('Squiky rejoices at an upright Success, not at a reversed one',()=>{
  const react=orientation=>reactionToTone(faceOf({card:card(5),orientation}).tone);
  assert.equal(react('upright'),'delight');assert.equal(react('reversed'),'alert');
});
test('in the Grand Tableau the player may be The Woman',()=>{
  const cards=load('lenormand');
  const drawnCards=cards.map((card,i)=>({slotIndex:i,slotLabel:'Maison '+(i+1),card,orientation:'upright'}));
  const open=lenormandSignificator=>composeSeerReading(analyzeReading({readingId:'t',deckId:'lenormand',spreadId:'grand_tableau',question:'',drawnCards,lenormandSignificator})).act1Opening;
  assert.match(open(29),/ta carte, La Femme, tombe dans la Maison 29/);
  assert.match(open(28),/ta carte, L.Homme, tombe dans la Maison 28/);
});
test('extra Belline pairs add to the first ones, never twice, always addressed as « tu »',()=>{
  const seen=new Set(Object.values(BELLINE_PAIRS));
  for(const [key,text] of Object.entries(BELLINE_PAIRS_MORE)){
    const [a,b]=key.split('-').map(Number);
    assert.ok(/^\d\d-\d\d$/.test(key)&&a<b&&card(a)&&card(b)&&!(key in BELLINE_PAIRS),key);
    assert.match(text,/^[A-ZÀÉÊÇ].{8,}\.$/,key);
    assert.doesNotMatch(text,/'|\b(vous|votre|vos)\b/i,key);
    assert.ok(!seen.has(text),text);seen.add(text);
  }
});
test('closed questions get a straight answer, fears are turned round, life and health never are',()=>{
  for(const [q,kind] of [['Est-ce que je vais trouver ma voie dans le graphisme ?','wish'],['Vais-je avoir ce contrat ?','wish'],['Va-t-elle revenir ?','wish'],['M’aime-t-il ?','wish'],
    ['Est-ce qu’il me trompe ?','fear'],['Va-t-il me quitter ?','fear'],
    ['Dois-je le quitter ?',null],['Comment je peux avancer ?',null],['Où va-t-il ?',null],['Que dois-je savoir ?',null],['',null],
    ['Est-ce que je vais mourir ?',null],['Vais-je guérir ?',null],['Est-ce que j’ai un cancer ?',null]])assert.equal(closedQuestion(q),kind,q);
  assert.equal(themeOf('Est-ce que je vais trouver ma voie dans le graphisme ?'),'work');
  const first=(list,q)=>draw('three_cards',list,q).story[0].paragraphs[0];
  assert.equal(first([[5],[29],[45]],'Vais-je réussir ?'),'Oui.');
  assert.equal(first([[5],[51],[45]],'Vais-je réussir ?'),'Oui, mais plus tard que tu ne l’espères.');
  assert.equal(first([[11],[46],[50]],'Vais-je réussir ?'),'Non, pas comme ça.');
  assert.match(first([[5],[29],[45]],'Est-ce qu’il me trompe ?'),/^Non/);
  assert.match(first([[29],[27],[50]],'Est-ce qu’il me trompe ?'),/ta crainte/);
  // A card which speaks of a lie forbids « non »; already behind, it no longer does.
  assert.match(first([[29],[27],[11]],'Est-ce qu’il me trompe ?'),/^Je ne peux pas te dire non : il y a Trahison/);
  assert.match(first([[11],[29],[45]],'Est-ce qu’il me trompe ?'),/^Non/);
  // Nobody can tell which way this one is meant: neither yes nor no.
  for(const list of [[[5],[29],[45]],[[11],[46],[50]]])assert.match(first(list,'Est-ce que Paul va monter à Paris ?'),/^Les cartes sont/);
  const one=(n,r)=>draw('daily_single',[[n,r]],'Vais-je réussir ?').story[0].paragraphs[0];
  assert.match(one(12),/^Plutôt oui/);assert.match(one(5),/^Oui/);assert.match(one(51),/^Plutôt non/);assert.match(one(48),/^Non/);
});
test('a reversed card that announces a relief is no longer counted as a bad omen',()=>{
  for(const n of [17,21,32,34,35,38,46,50])assert.ok(faceOf({card:card(n),orientation:'reversed'}).tone>=0,String(n));
  assert.doesNotMatch(JSON.stringify(all),/mal au cœur|sans piège/);
  assert.doesNotMatch(JSON.stringify(deck),/réinterprétation|violence explicite/);
});
test('what a card is recognised by is only told on its written side',()=>{
  assert.ok(faceOf({card:card(46),orientation:'upright'}).signs);
  assert.equal(faceOf({card:card(46),orientation:'reversed'}).signs,undefined);
});
test('two arcana face each other only side by side, as drawn, and turn away when reversed',()=>{
  const gazes=(spread,list)=>table('marseille',spread,list).act3Synergies.filter(s=>/se font face|se tournent le dos/.test(s));
  // Le Mat looks right, L’Ermite looks left.
  assert.match(gazes('three_cards',[[0],[9],[8]])[0],/Le Mat.*L.Ermite.*se font face/);
  assert.match(gazes('three_cards',[[0,true],[9,true],[8]])[0],/se tournent le dos/);
  assert.deepEqual(gazes('box_of_nine',[[8],[1],[0],[9],[2],[3],[5],[6],[7]]),[]);
});
test('the opening tells which way the spread goes',()=>{
  assert.match(draw('three_cards',[[46],[50],[5]]).act1Opening,/La suite se dégage/);
  assert.match(draw('three_cards',[[5],[45],[50]]).act1Opening,/ce répit/);
});
test('a card drawn alone never sends the reader to neighbouring cards',()=>{
  let removed=0;
  for(const id of ['belline','marseille','lenormand']){
    const cards=JSON.parse(fs.readFileSync(new URL(`../src/data/decks/${id}.json`,import.meta.url))).cards;
    for(const c of cards)for(const orientation of ['upright','reversed']){
      const at=slotLabel=>cardReadingSections({slotIndex:0,slotLabel,card:c,orientation});
      const one=at('Conseil');
      assert.doesNotMatch(JSON.stringify(one),/voisine/i,c.id);
      assert.ok(one[0].title==='Essentiel'&&one[0].paragraphs[0].length>20,c.id);
      if(/voisine/i.test(JSON.stringify(at('Présent'))))removed++;
    }
  }
  assert.ok(removed>=4);
});
