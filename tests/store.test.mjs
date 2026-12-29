import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSeedData } from '../src/data/exercises.js';

const bench = 'barbell-bench-press';
let instance = 0;

async function boot(t, raw = null) {
  const storage = { raw, writes: 0, fail: false,
    getItem() { return this.raw; },
    setItem(key, value) {
      assert.equal(key, 'kinetic_fitness_v1');
      if (this.fail) throw new Error('disk full');
      this.raw = value;
      this.writes++;
    },
  };
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  const store = await import(`../src/core/store.js?test=${++instance}`);
  return { store, storage };
}

function start(store, ...weights) {
  store.startWorkout({ exercises: weights.map(() => bench) });
  return weights.map((weight, i) => {
    store.updateSet(i, 0, { weight, reps: 8 });
    return store.toggleSetComplete(i, 0);
  });
}

test('only a missing key seeds the store; raw snapshots and v1 exports round-trip', async t => {
  const { store, storage } = await boot(t);
  assert.equal(storage.writes, 1);
  const seed = storage.raw;
  store.clearAllData();
  assert.equal(store.importDataJSON(seed).workoutsCount, 36);
  store.saveCustomTemplate({ name: 'A', exercises: [{ exerciseId: bench, targetSets: 2.5 }] });
  start(store, 65);
  const backup = store.exportDataJSON();
  store.clearAllData();
  assert.ok(store.importDataJSON(backup).ok);
  assert.deepEqual(store.getState(), JSON.parse(backup).data);
  assert.deepEqual(JSON.parse(storage.raw), store.getState());
});

for (const raw of ['', '{broken', '{"version":1,"settings":{}}']) {
  test(`unreadable storage is not overwritten: ${JSON.stringify(raw)}`, async t => {
    const { store, storage } = await boot(t, raw);
    store.updateSettings({ theme: 'dark' });
    assert.equal(storage.writes, 0);
    assert.equal(storage.raw, raw);
    assert.equal(store.getState().workouts.length, 0);
    assert.ok(store.getSaveError());
    storage.fail = true;
    assert.equal(store.importDataJSON(createSeedData()).ok, false);
    storage.fail = false;
    store.checkInToday();
    assert.equal(storage.raw, raw);
    assert.ok(store.importDataJSON(createSeedData()).ok);
    assert.equal(store.getSaveError(), '');
    assert.equal(storage.writes, 1);
  });
}

test('invalid restores and failed writes never publish or replace data or PR baselines', async t => {
  const { store, storage } = await boot(t);
  store.clearAllData();
  start(store, 60);
  store.finishActiveWorkout();
  const before = storage.raw;
  let changes = 0;
  store.subscribe(() => changes++);
  for (const mutate of [s => delete s.workouts, s => s.version++, s => s.workouts.push(null),
    s => s.workouts.push(s.workouts[0]), s => s.workouts[0].date = '2026-02-30',
    s => s.workouts[0].exercises[0].sets[0].weight = 'wrong', s => s.templates[0].exercises[0].targetSets = 1e9]) {
    const bad = JSON.parse(before);
    mutate(bad);
    assert.equal(store.importDataJSON(bad).ok, false);
  }
  assert.equal(store.importDataJSON({ version: 2, data: JSON.parse(before) }).ok, false);
  storage.fail = true;
  assert.equal(store.importDataJSON(createSeedData()).ok, false);
  assert.equal(store.clearAllData(), null);
  assert.equal(store.resetDemoData(), null);
  assert.equal(storage.raw, before);
  assert.deepEqual(store.getState(), JSON.parse(before));
  assert.equal(changes, 0);
  assert.ok(start(store, 65)[0].isPR);
  assert.ok(store.getSaveError());
  storage.fail = false;
  store.finishActiveWorkout();
  assert.equal(store.getSaveError(), '');
  assert.equal(JSON.parse(storage.raw).workouts.length, 2);
});

test('minimized sessions survive new launches until replacement is explicit', async t => {
  const { store, storage } = await boot(t);
  start(store, 50);
  const before = storage.raw;
  assert.equal(store.startWorkout('push-upper').id, JSON.parse(before).activeWorkout.id);
  assert.equal(storage.raw, before);
  assert.equal(store.startWorkout('push-upper', { replace: true }).templateId, 'push-upper');
});

test('one PR per movement across blocks; previous sets and deletion use all blocks', async t => {
  const { store } = await boot(t);
  store.clearAllData();
  start(store, 60);
  const baseline = store.finishActiveWorkout();
  assert.deepEqual(baseline.prs, []);
  start(store, 70, 90);
  const best = store.finishActiveWorkout();
  assert.deepEqual(best.prs.map(pr => pr.weight), [90]);
  assert.deepEqual(best.exercises.map(ex => ex.sets[0].isPR), [false, true]);
  assert.deepEqual(store.getPreviousExercisePerformance(bench).sets.map(s => s.weight), [70, 90]);
  assert.equal(start(store, 80)[0].isPR, false);
  assert.deepEqual(store.finishActiveWorkout().prs, []);
  store.deleteWorkoutLog(best.id);
  assert.equal(store.getState().workouts[0].prs[0].weight, 80);
  store.deleteWorkoutLog(baseline.id);
  assert.deepEqual(store.getState().workouts[0].prs, []);
});

test('editing, unchecking or removing the winning set transfers the live badge', async t => {
  const { store } = await boot(t);
  store.clearAllData();
  start(store, 60);
  store.finishActiveWorkout();
  start(store, 70, 90);
  const flags = () => store.getActiveWorkout().exercises.map(ex => ex.sets[0].isPR);
  store.updateSet(1, 0, { weight: 50 });
  assert.deepEqual(flags(), [true, false]);
  store.updateSet(1, 0, { weight: 90 });
  assert.deepEqual(flags(), [false, true]);
  store.toggleSetComplete(1, 0);
  assert.deepEqual(flags(), [true, false]);
  store.toggleSetComplete(1, 0);
  store.removeExerciseFromActive(1);
  assert.deepEqual(flags(), [true]);
  assert.equal(store.finishActiveWorkout().prs[0].weight, 70);
});

test('weight, estimated 1RM and single-set volume have independent strict thresholds', async t => {
  const { store } = await boot(t);
  store.clearAllData();
  function record(weight, reps) {
    store.startWorkout({ exercises: [bench] });
    store.updateSet(0, 0, { weight, reps });
    const live = store.toggleSetComplete(0, 0);
    const { prs } = store.finishActiveWorkout();
    assert.equal(live.isPR, prs.length === 1);
    return prs[0]?.kind;
  }
  assert.equal(record(100, 10), undefined);
  assert.equal(record(105, 1), 'maxWeight');
  assert.equal(record(80, 13), 'maxVolume');
  assert.equal(record(105, 9), 'est1RM');
  assert.equal(record(105, 9), undefined);
});

test('zero rest disables automatic timers; cardio intensity and timed holds are not loads', async t => {
  const { store } = await boot(t);
  store.clearAllData();
  const walk = 'incline-treadmill-walk';
  store.startWorkout({ exercises: [{ exerciseId: walk, restSec: 0 }, 'plank'] });
  store.updateSet(0, 0, { weight: 5, reps: 15 });
  assert.equal(store.toggleSetComplete(0, 0).restSec, 0);
  store.updateSet(1, 0, { reps: 35 });
  store.toggleSetComplete(1, 0);
  assert.equal(store.finishActiveWorkout().totalVolumeKg, 0);
  assert.equal(store.getPreviousExercisePerformance(walk).summaryText, '15分');
  assert.equal(store.getPreviousExercisePerformance('plank').summaryText, '35秒');
  assert.deepEqual(store.getPersonalRecords(), []);
});

test('imported warmups cannot inflate records, previous sets or muscle counts', async t => {
  const { store } = await boot(t);
  store.clearAllData();
  start(store, 150, 55);
  store.finishActiveWorkout();
  const snapshot = JSON.parse(store.exportDataJSON());
  snapshot.data.workouts[0].exercises[0].sets[0].setType = 'warmup';
  assert.ok(store.importDataJSON(snapshot).ok);
  assert.equal(store.getMuscleRecoveryMap().chest.recentSets, 1);
  assert.equal(store.getPreviousExercisePerformance(bench).bestWeight, 55);
  assert.equal(store.getPersonalRecords()[0].maxWeight, 55);
  assert.equal(start(store, 65)[0].isPR, true);
});
