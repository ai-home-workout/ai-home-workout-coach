import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HISTORY_STORAGE_KEY,
  clearWorkoutHistory,
  deleteWorkoutRecord,
  formatLocalDate,
  loadWorkoutHistory,
  saveWorkoutRecord,
  summarizeHistory,
} from './storage.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

test('빈 저장소나 깨진 JSON에서도 빈 배열을 돌려줘요', () => {
  const s = createMemoryStorage();
  assert.deepEqual(loadWorkoutHistory(s), []);
  s.setItem(HISTORY_STORAGE_KEY, '{not-json');
  assert.deepEqual(loadWorkoutHistory(s), []);
  s.setItem(HISTORY_STORAGE_KEY, '{"a":1}');
  assert.deepEqual(loadWorkoutHistory(s), []);
});

test('운동 기록을 최신순으로 저장하고 영상·좌표는 담지 않아요', () => {
  const s = createMemoryStorage();
  const first = saveWorkoutRecord(
    {
      exercise: 'squat',
      view: 'side',
      sets: 2,
      repsPerSet: 10,
      valid: 20,
      error: 3,
      held: 1,
      errorCounts: { shallow_depth: 2, excessive_lean: 1, ignored: 0 },
      bestCombo: 9,
      now: new Date(2026, 11, 7, 20, 30),
    },
    s,
  );
  const second = saveWorkoutRecord(
    {
      exercise: 'squat',
      view: 'side',
      sets: 3,
      repsPerSet: 10,
      valid: 30,
      error: 0,
      held: 0,
      bestCombo: 30,
      now: new Date(2026, 11, 8, 19, 10),
    },
    s,
  );

  const list = loadWorkoutHistory(s);
  assert.equal(list.length, 2);
  assert.equal(list[0].id, second.id);
  assert.equal(list[1].id, first.id);
  assert.equal(list[1].date, '2026-12-07');
  assert.deepEqual(list[1].errorCounts, { shallow_depth: 2, excessive_lean: 1 });
  assert.equal('frames' in list[0], false);
  assert.equal('landmarks' in list[0], false);
});

test('개별 삭제와 전체 삭제가 동작해요', () => {
  const s = createMemoryStorage();
  const a = saveWorkoutRecord({ sets: 1, repsPerSet: 5, valid: 5, error: 0, held: 0 }, s);
  const b = saveWorkoutRecord({ sets: 1, repsPerSet: 5, valid: 5, error: 1, held: 0 }, s);

  const afterOne = deleteWorkoutRecord(a.id, s);
  assert.equal(afterOne.length, 1);
  assert.equal(afterOne[0].id, b.id);

  clearWorkoutHistory(s);
  assert.deepEqual(loadWorkoutHistory(s), []);
});

test('누적 통계를 정확히 합산해요', () => {
  const summary = summarizeHistory([
    { sets: 2, valid: 20, error: 3, held: 1, bestCombo: 8 },
    { sets: 3, valid: 30, error: 1, held: 2, bestCombo: 15 },
  ]);
  assert.deepEqual(summary, {
    sessions: 2,
    sets: 5,
    valid: 50,
    error: 4,
    held: 3,
    bestCombo: 15,
  });
});

test('formatLocalDate는 YYYY-MM-DD 형식이에요', () => {
  assert.equal(formatLocalDate(new Date(2026, 0, 5)), '2026-01-05');
});
