// Le choix du but s'appuie sur le moteur : chaque but proposé donne des objectifs et démarre une chasse.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const g = {};
['model.js', 'engine.js', 'plan.js', 'quest.js'].forEach((f) => {
  new Function('window', 'globalThis', readFileSync(new URL('../app/js/' + f, import.meta.url), 'utf8'))(g, g);
});
const LS = g.LS;
const prof = () => ({ id: 'p', sex: 'F', birth: '1992-01-01T00:00:00.000Z', country: 'CA', height: 165, values: LS.defaultValues(), history: [], checkins: {}, xpLog: {}, quests: [], xp: 0, badges: {} });

test('chaque but proposé donne 1 à 3 objectifs et un monstre', () => {
  [...LS.Quest.goals().map((x) => x.id), 'long'].forEach((goal) => {
    const p = LS.Quest.propose(prof(), { goal, weeks: 4 });
    assert.ok(p.items.length >= 1 && p.items.length <= 3, goal);
    assert.ok(LS.Quest.MONSTERS[p.mon], goal);
  });
});

test('un objectif renommé puis démarré est gardé', () => {
  const p = prof(), proposal = LS.Quest.propose(p, { goal: 'move', weeks: 2 });
  proposal.items[0].title = 'Marcher au parc';
  proposal.items[0].edited = true;
  assert.ok(LS.Quest.start(p, proposal));
  assert.equal(p.game.hunt.goal, 'move');
  assert.ok(JSON.stringify(p.game).includes('Marcher au parc'));
});
