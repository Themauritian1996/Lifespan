// Tests du moteur des récompenses (G1) et de son intégration dans gamify.js / habits.js.
// Usage : node --test tests/rewards.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const jsDir = join(rootDir, 'app', 'js');

function loadRewardsOnly() {
  const ctx = { console };
  ctx.window = ctx; ctx.globalThis = ctx; ctx.LS = {};
  vm.createContext(ctx);
  vm.runInContext(readFileSync(join(jsDir, 'rewards.js'), 'utf8'), ctx, { filename: 'rewards.js' });
  return ctx.LS.Rewards;
}

function loadIntegrated(todayStr = '2026-06-10') {
  const events = [];
  const toasts = [];
  const handlers = {};
  const ctx = {
    console,
    setTimeout: () => 0,
    document: { documentElement: { getAttribute: () => null } }
  };
  ctx.window = ctx; ctx.globalThis = ctx;
  const APP = {
    LOC: 'fr-FR',
    esc: (s) => String(s == null ? '' : s),
    store: { saved: 0, save() { this.saved++; } },
    $: () => null,
    active: () => null,
    icon: () => '',
    toast: (m) => toasts.push(m),
    todayKey: (d) => {
      if (!d) return todayStr;
      const x = new Date(d);
      return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
    },
    word: (k, fr) => fr,
    universe: () => ({ id: 'classic', metaphor: 'classic', name: 'Classique' }),
    ctxFor: () => ({ lev: { list: [{ id: 'steps' }, { id: 'sleep' }, { id: 'mvpa' }] } }),
    slot: () => {},
    on: (name, fn) => { (handlers[name] = handlers[name] || []).push(fn); },
    emit: (name, data) => {
      events.push({ name, data });
      (handlers[name] || []).slice().forEach((fn) => fn(data));
    }
  };
  ctx.LS = { app: APP, i18n: { lang: 'fr' } };
  vm.createContext(ctx);
  vm.runInContext(readFileSync(join(jsDir, 'rewards.js'), 'utf8'), ctx, { filename: 'rewards.js' });
  vm.runInContext(readFileSync(join(jsDir, 'i18n', 'en-rewards.js'), 'utf8'), ctx, { filename: 'en-rewards.js' });
  vm.runInContext(readFileSync(join(jsDir, 'app', 'gamify.js'), 'utf8'), ctx, { filename: 'gamify.js' });
  vm.runInContext(readFileSync(join(jsDir, 'app', 'habits.js'), 'utf8'), ctx, { filename: 'habits.js' });
  return { R: ctx.LS.Rewards, APP, events, toasts, EN: ctx.LS.I18N_EN, PAT: ctx.LS.I18N_EN_PATTERNS };
}

const R = loadRewardsOnly();
const D = (s) => new Date(s + 'T12:00:00');
const makeProf = (patch = {}) => Object.assign({ id: 'p1', xp: 0, xpLog: {}, checkins: {}, quests: [], badges: {} }, patch);

test('LS.Rewards se charge sous Node sans DOM et expose le catalogue boutique complet', () => {
  assert.ok(R);
  assert.ok(Array.isArray(R.SHOP));
  assert.ok(R.SHOP.length >= 24, `boutique >= 24 objets (${R.SHOP.length})`);
  const ids = new Set(R.SHOP.map((x) => x.id));
  assert.equal(ids.size, R.SHOP.length, 'identifiants uniques');
  const kinds = new Set(R.SHOP.map((x) => x.kind));
  for (const k of ['outfit', 'deco', 'companion', 'freeze', 'skin']) assert.ok(kinds.has(k), `catégorie ${k}`);
  const unis = new Set(R.SHOP.map((x) => x.universe));
  for (const u of ['classic', 'tower', 'trail', 'space', 'garden', null]) assert.ok(unis.has(u), `univers ${u}`);
  for (const it of R.SHOP) {
    assert.equal(typeof it.id, 'string');
    assert.equal(typeof it.name, 'string');
    assert.ok(it.name.length > 0);
    assert.ok(Number.isInteger(it.price) && it.price > 0);
    assert.ok(Number.isInteger(it.minRank) && it.minRank >= 0);
  }
});

test('pièces : gain et retrait exact (cocher, modifier, décocher, recocher : pas de pièces infinies)', () => {
  const prof = makeProf();
  const day = '2026-06-10';
  // 1. Cocher à 10 pièces
  assert.equal(R.actionCoin(prof, day, 'q:1', 10, true), 10);
  assert.equal(prof.game.wallet.coins, 10);
  // 2. Cocher une seconde fois sans décocher → 0
  assert.equal(R.actionCoin(prof, day, 'q:1', 10, true), 0);
  assert.equal(prof.game.wallet.coins, 10);
  // 3. Modifier la récompense vers le haut (20) puis décocher → retire exactement 10
  assert.equal(R.actionCoin(prof, day, 'q:1', 20, false), -10);
  assert.equal(prof.game.wallet.coins, 0);
  // 4. Recocher à 20 puis modifier vers le bas (5) puis décocher → retire exactement 20 (pas 5 !)
  assert.equal(R.actionCoin(prof, day, 'q:1', 20, true), 20);
  assert.equal(prof.game.wallet.coins, 20);
  assert.equal(R.actionCoin(prof, day, 'q:1', 5, false), -20);
  assert.equal(prof.game.wallet.coins, 0);
  // 5. Anti-abus : cocher (+15), dépenser 15 pièces (solde 0), décocher, recocher → 0 pièce gratuite !
  assert.equal(R.actionCoin(prof, day, 'q:2', 15, true), 15);
  prof.game.wallet.coins = 0; // dépensées en boutique
  assert.equal(R.actionCoin(prof, day, 'q:2', 15, false), 0); // jamais négatif
  assert.equal(prof.game.wallet.coins, 0);
  assert.equal(R.actionCoin(prof, day, 'q:2', 15, true), 0, 'pas de pièces infinies après dépense');
  assert.equal(prof.game.wallet.coins, 0);
  // Clés interdites ignorées
  assert.equal(R.actionCoin(prof, day, '__proto__', 10, true), 0);
  assert.equal(R.actionCoin(prof, day, 'constructor', 10, true), 0);
});

test('pièces : plafond quotidien respecté tous changements confondus', () => {
  const prof = makeProf();
  const day = '2026-06-10';
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += R.actionCoin(prof, day, 'm:' + i, 15, true);
  assert.equal(sum, R.DAILY_COIN_CAP);
  assert.equal(prof.game.wallet.coins, R.DAILY_COIN_CAP);
  // Décocher une action qui a payé 0 ne retire rien ; décocher une qui a payé 15 libère 15 dans le plafond
  assert.equal(R.actionCoin(prof, day, 'm:11', 0, false), 0);
  assert.equal(prof.game.wallet.coins, R.DAILY_COIN_CAP);
  assert.equal(R.actionCoin(prof, day, 'm:0', 0, false), -15);
  assert.equal(prof.game.wallet.coins, R.DAILY_COIN_CAP - 15);
  // Le lendemain, nouveau plafond complet
  assert.equal(R.actionCoin(prof, '2026-06-11', 'm:0', 15, true), 15);
  assert.equal(prof.game.wallet.coins, R.DAILY_COIN_CAP);
});

test('boutique : achat (prix, rang minimal, déjà possédé, solde insuffisant, max 2 gels)', () => {
  const prof = makeProf({ xp: 0 });
  const w = R.ensureWallet(prof);
  w.coins = 40;
  // Objet inconnu
  assert.equal(R.buy(prof, 'inexistant').reason, 'unknown');
  // Solde insuffisant (Blouse de chercheur = 60, rang 0)
  let res = R.buy(prof, 'outfit_lab_coat');
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'coins');
  assert.equal(w.coins, 40);
  // Rang minimal insuffisant (Sphère d'analyse = rang 1)
  w.coins = 500;
  res = R.buy(prof, 'deco_holo_desk');
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'rank');
  assert.equal(w.coins, 500);
  // Achat réussi (rang 0)
  res = R.buy(prof, 'outfit_lab_coat');
  assert.equal(res.ok, true);
  assert.equal(w.coins, 440);
  assert.ok(w.owned.includes('outfit_lab_coat'));
  // Déjà possédé → refusé sans retirer de pièces
  res = R.buy(prof, 'outfit_lab_coat');
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'owned');
  assert.equal(w.coins, 440);
  // Rang suffisant (niveau 3 = xp 240 → rang 1) → achat réussi
  prof.xp = 240;
  res = R.buy(prof, 'deco_holo_desk');
  assert.equal(res.ok, true);
  assert.equal(w.coins, 350);
  // Gel de série : max 2 en réserve
  assert.equal(R.buy(prof, 'freeze_1').ok, true);
  assert.equal(w.freezes, 1);
  assert.equal(R.buy(prof, 'freeze_1').ok, true);
  assert.equal(w.freezes, 2);
  res = R.buy(prof, 'freeze_1');
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'max_freezes');
  assert.equal(w.freezes, 2);
  assert.equal(w.coins, 250);
});

test('équipement : seuls les objets possédés et équipables peuvent être équipés', () => {
  const prof = makeProf({ xp: 1000 });
  const w = R.ensureWallet(prof);
  w.coins = 500;
  // Non possédé
  assert.equal(R.equip(prof, 'outfit_lab_coat').reason, 'not_owned');
  // Achat puis équipement
  assert.equal(R.buy(prof, 'outfit_lab_coat').ok, true);
  assert.equal(R.buy(prof, 'deco_holo_desk').ok, true);
  assert.equal(R.buy(prof, 'comp_owl_amber').ok, true);
  assert.equal(R.buy(prof, 'skin_aurora').ok, true);
  assert.equal(R.buy(prof, 'freeze_1').ok, true);
  // Gel non équipable
  assert.equal(R.equip(prof, 'freeze_1').reason, 'not_equippable');
  // Équipement de chaque emplacement
  assert.equal(R.equip(prof, 'outfit_lab_coat').ok, true);
  assert.equal(R.equip(prof, 'deco_holo_desk').ok, true);
  assert.equal(R.equip(prof, 'comp_owl_amber').ok, true);
  assert.equal(R.equip(prof, 'skin_aurora').ok, true);
  assert.deepEqual({ ...w.equipped }, {
    outfit: 'outfit_lab_coat',
    deco: 'deco_holo_desk',
    companion: 'comp_owl_amber',
    skin: 'skin_aurora'
  });
  // Déséquipement propre
  assert.equal(R.unequip(prof, 'deco').ok, true);
  assert.equal(w.equipped.deco, null);
});

test('gel de série : consommé une seule fois, max 2, jamais le jour même, série continue', () => {
  const prof = makeProf({
    checkins: { '2026-06-07': { steps: 8000 }, '2026-06-08': { steps: 8000 } }
  });
  const w = R.ensureWallet(prof);
  w.freezes = 2;

  // Jamais de gel le jour même ni dans le futur
  assert.equal(R.useFreeze(prof, '2026-06-10', D('2026-06-10')).reason, 'today_or_future');
  assert.equal(R.useFreeze(prof, '2026-06-11', D('2026-06-10')).reason, 'today_or_future');
  assert.equal(w.freezes, 2);

  // Jour manqué : 2026-06-09 (hier) ; aujourd'hui = 2026-06-10
  // Sans auto-gel, la série serait 0 ; avec auto-gel, 1 gel est consommé pour 06-09 et la série vaut 2
  const fr1 = R.applyAutoFreezes(prof, D('2026-06-10'));
  assert.deepEqual([...fr1.applied], ['2026-06-09']);
  assert.equal(w.freezes, 1);
  assert.equal(w.frozenDays['2026-06-09'], true);
  assert.equal(R.streak(prof, D('2026-06-10')), 2);

  // Appeler à nouveau le même jour ne consomme PAS un second gel !
  const fr2 = R.applyAutoFreezes(prof, D('2026-06-10'));
  assert.deepEqual([...fr2.applied], []);
  assert.equal(w.freezes, 1);

  // Manuel sur un jour déjà gelé ou actif → refusé
  assert.equal(R.useFreeze(prof, '2026-06-09', D('2026-06-10')).reason, 'already_frozen');
  assert.equal(R.useFreeze(prof, '2026-06-08', D('2026-06-10')).reason, 'day_active');

  // Reprise aujourd'hui (2026-06-10) : la série passe à 3 !
  prof.checkins['2026-06-10'] = { steps: 9000 };
  assert.equal(R.streak(prof, D('2026-06-10')), 3);

  // Deux jours manqués consécutifs avec 2 gels : les 2 gels sauvent la série
  const p2 = makeProf({ checkins: { '2026-06-06': {}, '2026-06-07': {} } });
  R.ensureWallet(p2).freezes = 2;
  const fr3 = R.applyAutoFreezes(p2, D('2026-06-10'));
  assert.deepEqual([...fr3.applied], ['2026-06-08', '2026-06-09']);
  assert.equal(p2.game.wallet.freezes, 0);
  assert.equal(R.streak(p2, D('2026-06-10')), 2);

  // 3 jours manqués avec seulement 2 gels : série déjà cassée → ne gaspille pas les gels !
  const p3 = makeProf({ checkins: { '2026-06-05': {}, '2026-06-06': {} } });
  R.ensureWallet(p3).freezes = 2;
  const fr4 = R.applyAutoFreezes(p3, D('2026-06-10'));
  assert.deepEqual([...fr4.applied], []);
  assert.equal(p3.game.wallet.freezes, 2);
  assert.equal(R.streak(p3, D('2026-06-10')), 0);

  // Même si frozenDays[today] était forcé manuellement, jamais pris en compte le jour même
  const p4 = makeProf({ checkins: { '2026-06-08': {} } });
  R.ensureWallet(p4).frozenDays['2026-06-10'] = true;
  assert.equal(R.streak(p4, D('2026-06-10')), 0);
});

test('3 quêtes du jour et coffre : une fois par jour, récompense déterministe', () => {
  const day = '2026-06-10';
  const profA = makeProf({ id: 'hero-1' });
  const profB = makeProf({ id: 'hero-1' });
  const dq0 = R.dailyQuests(profA, day);
  assert.equal(dq0.list.length, 3);
  assert.equal(dq0.done, 0);
  assert.equal(dq0.chestReady, false);

  // Impossible d'ouvrir le coffre avant les 3 quêtes faites
  assert.equal(R.openChest(profA, day).reason, 'incomplete');

  // Compléter 2 quêtes → toujours pas prêt
  profA.game = { days: { [day]: [dq0.list[0].key, dq0.list[1].key] } };
  assert.equal(R.dailyQuests(profA, day).done, 2);
  assert.equal(R.openChest(profA, day).reason, 'incomplete');

  // Compléter les 3 quêtes → coffre prêt et ouvrable une seule fois
  profA.game.days[day].push(dq0.list[2].key);
  profB.game = { days: { [day]: dq0.list.map((q) => q.key) } };
  assert.equal(R.dailyQuests(profA, day).chestReady, true);

  const openA = R.openChest(profA, day);
  const openB = R.openChest(profB, day);
  assert.equal(openA.ok, true);
  assert.equal(openB.ok, true);
  assert.deepEqual(openA.reward, openB.reward, 'récompense déterministe pour le même profil et le même jour');
  assert.ok(openA.reward.coins >= 20 && openA.reward.xp >= 15);
  assert.equal(profA.game.wallet.chests[day], true);
  assert.equal(profA.game.wallet.coins, openA.reward.coins);

  // Seconde ouverture le même jour refusée
  const again = R.openChest(profA, day);
  assert.equal(again.ok, false);
  assert.equal(again.reason, 'already_opened');
  assert.equal(profA.game.wallet.coins, openA.reward.coins);

  // Varie selon le jour
  const rewards = new Set();
  for (let i = 1; i <= 15; i++) rewards.add(JSON.stringify(R.chestReward('hero-1', '2026-06-' + String(i).padStart(2, '0'), 0)));
  assert.ok(rewards.size > 5, 'récompenses variées selon les jours');
});

test('boss de la semaine : PV baissent à chaque action, victoire unique et nouveau boss la semaine suivante', () => {
  const prof = makeProf({ id: 'boss-hero' });
  const monday = '2026-06-08';
  // Boss planifié à 5 actions pour le test
  let res = R.syncBoss(prof, D(monday), { planned: 5 });
  assert.equal(res.boss.week, monday);
  assert.equal(res.boss.max, 5);
  assert.equal(res.boss.hp, 5);
  assert.equal(res.boss.won, false);
  assert.equal(res.defeatedNow, false);

  // 3 actions cochées → PV passent à 2
  prof.game.days = { '2026-06-08': ['lv:a', 'lv:b', 'lv:c'] };
  res = R.syncBoss(prof, D('2026-06-09'), { planned: 5 });
  assert.equal(res.boss.hp, 2);
  assert.equal(res.boss.won, false);

  // 2 actions supplémentaires → PV = 0 → victoire + récompense + badge
  prof.game.days['2026-06-09'] = ['lv:a', 'lv:b'];
  res = R.syncBoss(prof, D('2026-06-09'), { planned: 5 });
  assert.equal(res.boss.hp, 0);
  assert.equal(res.boss.won, true);
  assert.equal(res.defeatedNow, true);
  assert.equal(res.badge, 'boss_slayer');
  assert.ok(res.reward.coins >= 75);
  const coinsAfterWin = prof.game.wallet.coins;

  // Décocher puis recocher la même semaine : victoire unique, jamais de seconde récompense !
  prof.game.days['2026-06-09'] = ['lv:a'];
  let res2 = R.syncBoss(prof, D('2026-06-09'), { planned: 5 });
  assert.equal(res2.boss.won, true);
  assert.equal(res2.boss.hp, 0);
  assert.equal(res2.defeatedNow, false);

  prof.game.days['2026-06-09'] = ['lv:a', 'lv:b', 'lv:c'];
  let res3 = R.syncBoss(prof, D('2026-06-10'), { planned: 5 });
  assert.equal(res3.defeatedNow, false);
  assert.equal(prof.game.wallet.coins, coinsAfterWin);

  // Semaine suivante (lundi 2026-06-15) : nouveau boss tout frais
  const nextWk = R.syncBoss(prof, D('2026-06-15'), { planned: 5 });
  assert.equal(nextWk.boss.week, '2026-06-15');
  assert.equal(nextWk.boss.hp, 5);
  assert.equal(nextWk.boss.won, false);
});

test('quête de rattrapage « ne jamais manquer 2 fois » le lendemain d\'un jour manqué', () => {
  // Profil neuf sans historique : pas de rattrapage
  const fresh = makeProf();
  assert.equal(R.syncRecovery(fresh, D('2026-06-10')).active, false);

  // Profil actif hier (06-09) : pas de rattrapage aujourd'hui (06-10)
  const regular = makeProf({ checkins: { '2026-06-09': {} } });
  assert.equal(R.syncRecovery(regular, D('2026-06-10')).active, false);

  // Profil actif avant-hier (06-08), manqué hier (06-09) : rattrapage actif aujourd'hui (06-10) !
  const prof = makeProf({ checkins: { '2026-06-08': {} } });
  const r1 = R.syncRecovery(prof, D('2026-06-10'));
  assert.equal(r1.active, true);
  assert.equal(r1.day, '2026-06-10');
  assert.equal(r1.done, false);
  assert.equal(r1.completedNow, false);

  // Une action aujourd'hui (06-10) → rattrapage réussi + bonus versé une seule fois
  prof.game.days = { '2026-06-10': ['lv:steps'] };
  const r2 = R.syncRecovery(prof, D('2026-06-10'));
  assert.equal(r2.done, true);
  assert.equal(r2.claimed, true);
  assert.equal(r2.completedNow, true);
  assert.equal(r2.reward.coins, R.RECOVERY_COINS);
  assert.equal(prof.game.wallet.coins, R.RECOVERY_COINS);

  // Recocher le même jour : pas de double bonus
  const r3 = R.syncRecovery(prof, D('2026-06-10'));
  assert.equal(r3.completedNow, false);
  assert.equal(prof.game.wallet.coins, R.RECOVERY_COINS);
});

test('semaine parfaite : bonus accordé une seule fois pour 7 jours parfaits', () => {
  const prof = makeProf({
    game: {
      perfect: {
        '2026-06-08': 1, '2026-06-09': 1, '2026-06-10': 1,
        '2026-06-11': 1, '2026-06-12': 1, '2026-06-13': 1
      }
    }
  });
  let pw = R.syncPerfectWeek(prof, D('2026-06-14'));
  assert.equal(pw.days, 6);
  assert.equal(pw.completedNow, false);

  prof.game.perfect['2026-06-14'] = 1;
  pw = R.syncPerfectWeek(prof, D('2026-06-14'));
  assert.equal(pw.days, 7);
  assert.equal(pw.done, true);
  assert.equal(pw.completedNow, true);
  assert.equal(prof.game.wallet.coins, R.PERFECT_WEEK_COINS);

  // Pas de double versement la même semaine
  const pw2 = R.syncPerfectWeek(prof, D('2026-06-14'));
  assert.equal(pw2.completedNow, false);
  assert.equal(prof.game.wallet.coins, R.PERFECT_WEEK_COINS);
});

test('compagnon : espèce selon l\'univers, 5 stades selon série + XP, soin = actions du jour', () => {
  const expected = { classic: 'owl', knight: 'dragon', tower: 'dragon', cowboy: 'fox', trail: 'fox', space: 'bot', garden: 'sprout' };
  for (const [u, sp] of Object.entries(expected)) {
    const c = R.companionState(makeProf(), D('2026-06-10'), { universe: u });
    assert.equal(c.species, sp, `univers ${u} → ${sp}`);
  }
  // 5 stades croissants selon XP et série
  assert.equal(R.companionStageFor(0, 0).stage, 1);
  assert.equal(R.companionStageFor(120, 0).stage, 2);
  assert.equal(R.companionStageFor(0, 3).stage, 2);
  assert.equal(R.companionStageFor(200, 5).stage, 3); // 200 + 200 = 400
  assert.equal(R.companionStageFor(600, 10).stage, 4); // 600 + 400 = 1000
  assert.equal(R.companionStageFor(1000, 30).stage, 5); // 1000 + 1200 = 2200

  // Soin = actions du jour (0 → 33 → 67 → 100)
  const prof = makeProf({ xp: 500, game: { days: { '2026-06-10': ['lv:a', 'lv:b'] } } });
  const c1 = R.companionState(prof, D('2026-06-10'), { universe: 'garden', mutate: true });
  assert.equal(c1.species, 'sprout');
  assert.equal(c1.stage, 3);
  assert.equal(c1.care, 67);
  assert.equal(prof.game.companion.stage, 3);
  assert.equal(prof.game.companion.species, 'sprout');
  prof.game.days['2026-06-10'].push('lv:c');
  const c2 = R.companionState(prof, D('2026-06-10'), { universe: 'garden' });
  assert.equal(c2.care, 100);
  assert.equal(c2.mood, 'radiant');
});

test('profil ancien (sans game, sans wallet, sans companion) toléré sans erreur', () => {
  const legacy = { id: 'legacy-1', name: 'Ancien', xp: 300, checkins: { '2026-06-09': { steps: 7000 } }, quests: [] };
  const st = R.state(legacy, D('2026-06-10'));
  assert.equal(legacy.game, undefined, 'state() ne mute pas un ancien profil sans gel');
  assert.equal(st.coins, 0);
  assert.equal(st.freezes, 0);
  assert.equal(st.streak, 1);
  assert.equal(st.rank, 1);
  assert.equal(st.dailyQuests.list.length, 3);
  assert.equal(st.boss.won, false);
  assert.ok(st.boss.max >= 21);
  assert.equal(st.companion.species, 'owl');
  assert.equal(st.companion.stage, 2);
  // Même un profil vide ou null ne plante jamais
  assert.doesNotThrow(() => R.state({}, D('2026-06-10')));
  assert.doesNotThrow(() => R.state(null, D('2026-06-10')));
});

test('intégration gamify.js + habits.js : APP.rewards, APP.streak avec gel, événements et traductions EN', () => {
  const { R: R2, APP, events, EN } = loadIntegrated('2026-06-10');
  assert.ok(APP.rewards);
  for (const fn of ['state', 'buy', 'equip', 'openChest', 'useFreeze']) assert.equal(typeof APP.rewards[fn], 'function');
  assert.ok(APP.BADGES.some((b) => b.id === 'boss_slayer'), 'badge boss_slayer présent');

  // 1. Streak avec gel via APP.streak
  const prof = makeProf({
    xp: 300,
    checkins: { '2026-06-07': {}, '2026-06-08': {} },
    game: { wallet: { v: 1, coins: 200, earned: 200, freezes: 1, frozenDays: {}, owned: [], equipped: {}, chests: {}, boss: {}, recovery: {} } }
  });
  assert.equal(APP.streak(prof, D('2026-06-10')), 2);
  assert.equal(prof.game.wallet.freezes, 0);
  assert.ok(events.some((e) => e.name === 'rewards' && e.data.kind === 'freeze'));

  // 2. Coches via toggleDaily : gain et retrait exact de pièces + événement rewards
  const qs = APP.dailyQuests(prof, APP.ctxFor(prof).lev, D('2026-06-10'));
  assert.equal(qs.length, 3);
  assert.equal(typeof qs[0].pct, 'number');
  const before = prof.game.wallet.coins;
  APP.toggleDaily(prof, qs[0], null);
  const afterCheck = prof.game.wallet.coins;
  assert.ok(afterCheck > before);
  assert.ok(events.some((e) => e.name === 'rewards' && e.data.kind === 'earn'));
  // Décocher → retrait exact des pièces gagnées pour cette coche (hors bonus rattrapage unique)
  const expectedDrop = R2.coinsForXp(15);
  APP.toggleDaily(prof, qs[0], null);
  assert.equal(prof.game.wallet.coins, afterCheck - expectedDrop);
  assert.ok(events.some((e) => e.name === 'rewards' && e.data.kind === 'revert'));

  // 3. Achat + équipement via APP.rewards
  const buyRes = APP.rewards.buy(prof, 'outfit_lab_coat');
  assert.equal(buyRes.ok, true);
  assert.ok(events.some((e) => e.name === 'rewards' && e.data.kind === 'buy'));
  const eqRes = APP.rewards.equip(prof, 'outfit_lab_coat');
  assert.equal(eqRes.ok, true);
  assert.ok(events.some((e) => e.name === 'rewards' && e.data.kind === 'equip'));

  // 4. Ouvrir le coffre après les 3 quêtes du jour
  qs.forEach((q) => APP.toggleDaily(prof, q, null));
  const chestRes = APP.rewards.openChest(prof, '2026-06-10');
  assert.equal(chestRes.ok, true);
  assert.ok(events.some((e) => e.name === 'rewards' && e.data.kind === 'chest'));
  assert.equal(APP.rewards.openChest(prof, '2026-06-10').reason, 'already_opened');

  // 5. Mission : cocher, modifier son XP, décocher → retrait exact de pièces (sans pièces infinies)
  const mission = { key: 'm:walk', title: 'Marcher', xp: 20 };
  const coinsBeforeM = prof.game.wallet.coins;
  APP.toggleMission(prof, mission, null);
  const gainedM = prof.game.wallet.coins - coinsBeforeM;
  assert.equal(gainedM, R2.coinsForXp(20));
  mission.xp = 50; // modification après coche
  APP.toggleMission(prof, mission, null);
  assert.equal(prof.game.wallet.coins, coinsBeforeM, 'retrait exact même après modification de la mission');

  // 6. État consolidé APP.rewards.state
  const st = APP.rewards.state(prof, D('2026-06-10'));
  assert.equal(st.equipped.outfit, 'outfit_lab_coat');
  assert.equal(st.chest.opened, true);
  assert.equal(st.companion.species, 'owl');
  assert.ok(st.companion.care > 0);

  // 7. Traductions EN G1 : tous les objets de la boutique, boss et espèces sont traduits
  for (const it of R2.SHOP) assert.ok(EN[it.name], `traduction EN manquante pour boutique : ${it.name}`);
  for (const bn of R2.BOSS_NAMES) assert.ok(EN[bn], `traduction EN manquante pour boss : ${bn}`);
  for (const sp of Object.values(R2.COMPANION_SPECIES)) assert.ok(EN[sp.label], `traduction EN manquante pour compagnon : ${sp.label}`);
  assert.ok(EN['Boss vaincu'], 'traduction EN manquante pour badge Boss vaincu');
  assert.ok(EN['Ne jamais manquer 2 fois'], 'traduction EN manquante pour rattrapage');
});

test('mode Repos : la série attend, sans dépenser de gel ni compter les jours de repos', () => {
  const Rewards = loadRewardsOnly();
  const act = { steps: 5000 }, prof = { checkins: { '2026-12-10': act, '2026-12-11': act, '2026-12-16': act }, game: { adv: { rest: { from: '2026-12-12', until: '2026-12-15' } } } }, now = new Date(2026, 11, 16, 12);
  assert.equal(Rewards.streak(prof, now), 3);
  prof.game.wallet = { v: 1, freezes: 2, frozenDays: {} }; assert.equal(Rewards.applyAutoFreezes(prof, now).applied.length, 0);
  delete prof.game.adv.rest; assert.equal(Rewards.streak(prof, now), 1);
});
