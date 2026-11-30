import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTIONS, createBattle, createLesson, findMatches, legalMoves, swapTiles, switchHero, useSkill } from '../src/index.ts';

const turnEffects = result => result.frames.filter(f => f.stage === 'action').flatMap(f => f.effects);
function pattern(cells, kind = 'attack') {
  const state = createBattle(1);
  state.board = Array.from({length:49}, (_,i) => ({id:i+1,kind:ACTIONS[(i%7+Math.floor(i/7)*2)%5],special:'none'}));
  cells.forEach(i => state.board[i].kind = kind);
  return state;
}

/** Older serialized boards may still contain activatable modifiers. */
function legacyLesson(kind) {
  const state = pattern([]);
  for (const cell of [22, 23, 31]) state.board[cell].kind = 'attack';
  state.board[24].kind = 'heal';
  if (kind === 'prism') {
    state.board[23].kind = state.board[23].special = 'prism';
    state.board[24].kind = 'mana';
    return {state, move: [23, 24]};
  }
  state.board[22].special = kind;
  return {state, move: [31, 24]};
}

test('100 seeded boards start stable, playable, unique, and reproducible', () => {
  for (let seed=0;seed<100;seed++) {
    const state=createBattle(seed);
    assert.deepEqual(state,createBattle(seed));
    assert.equal(findMatches(state.board).length,0);
    assert.ok(legalMoves(state.board).length>0);
    assert.equal(new Set(state.board.map(t=>t.id)).size,49);
  }
});
test('illegal swaps preserve state, turn and RNG without mutation', () => {
  const state=createBattle(12), saved=structuredClone(state);
  assert.equal(swapTiles(state,6,7).ok,false);
  assert.equal(swapTiles(state,-1,0).ok,false);
  const good=new Set(legalMoves(state.board).map(m=>m.join(',')));
  const a=Array.from({length:48},(_,i)=>i).find(i=>i%7!==6&&!good.has(`${i},${i+1}`));
  assert.equal(swapTiles(state,a,a+1).ok,false);
  assert.deepEqual(state,saved);
});
test('functional matches affect only selected hero and do not give automatic attack', () => {
  for (const kind of ['heal','guard','mana','rage']) {
    const {state,move}=createLesson(kind); state.actor=1;
    const saved=structuredClone(state), outcome=swapTiles(state,...move);
    assert.equal(outcome.ok,true); assert.deepEqual(state,saved);
    const clear=outcome.frames.find(f=>f.stage==='action' && f.effects[0].kind===kind);
    assert.ok(clear.effects.some(e=>e.kind===kind));
    if (!clear.effects.some(e=>e.kind==='attack')) assert.deepEqual(clear.state.enemies,state.enemies);
    if (kind==='heal') assert.equal(clear.state.heroes[1].hp-state.heroes[1].hp,48);
    if (kind==='guard') assert.equal(clear.state.heroes[1].guard,72);
    if (kind==='mana') assert.equal(clear.state.heroes[1].mana-state.heroes[1].mana,18);
    assert.equal(clear.state.heroes[0].mana,state.heroes[0].mana);
  }
});
test('HP, mana, rage and guard are capped and report actual gains', () => {
  for (const [kind,field,value] of [['heal','hp',999],['guard','guard',299],['mana','mana',99]]) {
    const {state,move}=createLesson(kind); state.heroes[0][field]=value;
    const effect=turnEffects(swapTiles(state,...move)).find(e=>e.kind===kind);
    assert.equal(effect.amount,1);
  }
  const {state,move}=createLesson('rage'); state.rage=99;
  assert.equal(turnEffects(swapTiles(state,...move)).find(e=>e.kind==='rage').amount,1);
});
test('full Rage stays reserved for Ultimate; swords keep normal damage', () => {
  const {state,move}=createLesson('attack');
  const normal=turnEffects(swapTiles(state,...move)).find(e=>e.kind==='attack').amount;
  state.rage=100;
  const result=swapTiles(state,...move);
  assert.equal(turnEffects(result).find(e=>e.kind==='attack').amount,normal);
  assert.equal(result.state.rage,100);
});
test('shield absorbs enemy damage then expires after the enemy phase', () => {
  const {state,move}=createLesson('guard');
  const result=swapTiles(state,...move);
  const pre=result.frames.filter(f=>f.stage==='action').at(-1).state;
  const enemy=result.frames.find(f=>f.stage==='enemy').state;
  const expected= Math.max(0,state.enemies.reduce((n,e)=>n+e.atk,0)-pre.heroes[0].guard);
  assert.equal(pre.heroes[0].hp-enemy.heroes[0].hp,expected);
  assert.equal(result.state.heroes[0].guard,0);
});
test('match detection recognizes four, five and L/T priorities', () => {
  assert.ok(findMatches(pattern([0,1,2,3]).board).some(m=>m.special==='row'));
  assert.ok(findMatches(pattern([0,7,14,21]).board).some(m=>m.special==='column'));
  assert.ok(findMatches(pattern([0,1,2,3,4]).board).some(m=>m.special==='prism'));
  assert.ok(findMatches(pattern([0,1,2,7,14]).board).some(m=>m.special==='burst'));
});
test('charge/burst collect mixed actions, intersections are counted only once', () => {
  for(const special of ['row','column','burst']) {
    const {state,move}=legacyLesson(special);
    state.board[23].special='burst';
    const result=swapTiles(state,...move);
    assert.equal(result.ok,true);
    const first=result.frames.find(f=>f.stage==='clear');
    assert.equal(new Set(first.removed).size,first.removed.length);
    assert.ok(first.collected.length>1);
    assert.ok(first.collected.some(([kind])=>['mana','heal','guard'].includes(kind)));
  }
});
test('prism clears the selected function, awarding mana without a color element requirement', () => {
  const {state,move}=legacyLesson('prism'); state.actor=2;
  const count=state.board.filter(t=>t.kind==='mana').length;
  const result=swapTiles(state,...move), first=result.frames.find(f=>f.stage==='clear');
  assert.equal(result.ok,true);
  assert.equal(first.removed.length,count+1);
  assert.equal(first.state.heroes[2].mana,state.heroes[2].mana);
  assert.equal(first.collected.find(([kind])=>kind==='mana')[1],count);
  assert.ok(turnEffects(result).some(effect=>effect.kind==='mana'));
  assert.deepEqual(first.state.enemies,state.enemies);
});
test('each detonated Burst adds one reward of its own kind at the center, edge or corner', () => {
  for (const [center, area] of [[16, 9], [2, 6], [0, 4]]) {
    const {state, move} = legacyLesson('prism');
    state.board[center].kind = 'mana';
    state.board[center].special = 'burst';
    const clear = swapTiles(state, ...move).frames.find(f => f.stage === 'clear');
    const expected = new Map();
    let inside = 0;
    for (const i of clear.removed) {
      const {kind} = clear.state.board[i];
      if (Math.abs(i % 7 - center % 7) <= 1 && Math.abs(Math.floor(i / 7) - Math.floor(center / 7)) <= 1) inside++;
      if (kind !== 'prism') expected.set(kind, (expected.get(kind) ?? 0) + 1);
    }
    assert.equal(inside, area);
    expected.set('mana', expected.get('mana') + 1);
    assert.deepEqual(new Map(clear.collected), expected);
  }
});
test('a line triggering two overlapping Bursts awards both centers once', () => {
  const {state, move} = legacyLesson('row');
  state.board[25].special = 'burst';
  state.board[26].special = 'burst';
  const clear = swapTiles(state, ...move).frames.find(f => f.stage === 'clear');
  const expected = new Map();
  for (const i of new Set(clear.removed)) {
    const {kind} = clear.state.board[i];
    expected.set(kind, (expected.get(kind) ?? 0) + 1);
  }
  for (const i of [25, 26]) {
    assert.ok(clear.removed.includes(i));
    const {kind} = clear.state.board[i];
    expected.set(kind, expected.get(kind) + 1);
  }
  assert.deepEqual(new Map(clear.collected), expected);
});
test('skills enforce 40 mana, one cast per hero per turn, dead and terminal rejection', () => {
  const state=createBattle(31); assert.equal(useSkill(state,0).ok,false);
  state.heroes[0].mana=80;
  const cast=useSkill(state,0); assert.equal(cast.ok,true); assert.equal(cast.state.heroes[0].mana,40);
  assert.equal(useSkill(cast.state,0).ok,false);
  state.heroes[0].hp=0; assert.equal(useSkill(state,0).ok,false);
  state.status='won'; assert.equal(swapTiles(state,0,1).ok,false);
});
test('winning sword prevents enemy retaliation, terminal states are stable', () => {
  const {state,move}=createLesson('attack'); state.enemies[0].hp=1; state.enemies[1].hp=0;
  const result=swapTiles(state,...move);
  assert.equal(result.state.status,'won'); assert.ok(!result.frames.some(f=>f.stage==='enemy'));
  assert.equal(result.state.heroes[0].hp,state.heroes[0].hp);
});

test('three waves pay one attack and one mana action, including mana after a lethal hit', () => {
  const state = createBattle(1);
  state.enemies[0].hp = 1;
  state.enemies[1].hp = 0;
  state.heroes[0].mana = 0;
  const result = swapTiles(state, 2, 3);
  const stages = result.frames.map(frame => frame.stage);
  assert.deepEqual(stages, ['swap', 'clear', 'fall', 'clear', 'fall', 'clear', 'fall', 'action', 'action', 'ready']);
  for (const frame of result.frames.slice(0, 7)) {
    assert.deepEqual(frame.effects, []);
    assert.deepEqual(frame.state.heroes, state.heroes);
    assert.deepEqual(frame.state.enemies, state.enemies);
  }
  assert.deepEqual(result.frames[5].collected, [['attack', 6], ['mana', 6]]);
  assert.deepEqual(turnEffects(result).map(e => [e.kind, e.amount]), [['attack', 1], ['mana', 36]]);
  assert.equal(result.state.status, 'won');
});
test('a knockout pauses retaliation and the selected reserve finishes the turn', () => {
  const {state,move}=createLesson('mana'); state.heroes[0].hp=1; state.heroes[0].guard=0;
  state.switchCooldown = 2;
  const result = swapTiles(state, ...move);
  assert.equal(result.state.heroes[0].hp, 0);
  assert.equal(result.state.pendingEnemyIndex, 1);
  assert.equal(swapTiles(result.state, ...move).ok, false);
  assert.equal(useSkill(result.state, 2).ok, false);
  assert.equal(switchHero(result.state, 0).ok, false);
  const next = switchHero(result.state, 2).state;
  assert.equal(next.pendingEnemyIndex, undefined);
  assert.equal(next.actor, 2);
  assert.equal(next.turn, state.turn + 1);
  assert.equal(next.switchCooldown, 3);
  assert.ok(next.heroes[2].hp < result.state.heroes[2].hp);
  assert.equal(next.heroes[1].hp, result.state.heroes[1].hp);
  state.heroes[2].hp = 0;
  const automatic = swapTiles(state, ...move).state;
  assert.equal(automatic.actor, 1);
  assert.equal(automatic.switchCooldown, 3);
  state.heroes[1].hp = 0;
  assert.equal(swapTiles(state, ...move).state.status, 'lost');
  const last=createLesson('mana'); last.state.turn=20;
  assert.equal(swapTiles(last.state,...last.move).state.status,'lost');
});
test('replay of 20 seeded choices has identical state and frames', () => {
  let a=createBattle(811), b=createBattle(811);
  for(let turn=0;turn<20&&a.status==='active';turn++) {
    const move=legalMoves(a.board)[0], ar=swapTiles(a,...move), br=swapTiles(b,...move);
    assert.deepEqual(ar,br); assert.equal(ar.ok,true);
    a=ar.state; b=br.state;
    if(a.status==='active') { assert.equal(findMatches(a.board).length,0); assert.ok(legalMoves(a.board).length); }
  }
});
