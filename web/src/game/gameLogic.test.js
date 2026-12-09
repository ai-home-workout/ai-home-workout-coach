import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applySession,
  computeStreak,
  dateKey,
  emptyProfile,
  initialSession,
  levelFromXp,
  reduceSession,
  shouldShowCombo,
  weekWorkoutDays,
} from './gameLogic.js';

const ok = { type: 'rep', count: 1, valid: true, errorTypes: [], held: false, reason: '' };
const bad = { ...ok, valid: false, errorTypes: ['shallow_depth'], reason: '더 앉아요' };
const held = { ...ok, valid: false, held: true, reason: '무릎이 가려졌어요' };
const setDone = { type: 'setDone', set: 1, totalSets: 2 };
const run = (events) => events.reduce(reduceSession, initialSession());

test('콤보: 정상이면 +1, 판정 보류 · 휴식 권유는 끊지 않고, 오류면 0', () => {
  const s = run([ok, ok, held, { type: 'hold', reason: '' }, { type: 'rest', reason: '' }, ok]);
  assert.equal(s.combo, 3);
  assert.equal(s.held, 1);
  const s2 = reduceSession(s, bad);
  assert.equal(s2.combo, 0);
  assert.equal(s2.bestCombo, 3);
});

test('경험치는 정상 반복에만 쌓이고, 오류여도 깎이지 않아요', () => {
  const s = run([ok, bad, bad, ok, held]);
  assert.equal(s.xp, 20);
  assert.equal(s.errors, 2);
});

test('세트 스탬프와 클린 세트(세트 안 오류 0, 보류는 오류 아님)', () => {
  const s = run([ok, bad, ok, setDone, ok, held, ok, setDone]);
  assert.equal(s.setsCompleted, 2);
  assert.equal(s.cleanSets, 1);
});

test('reduceSession은 원본을 바꾸지 않아요', () => {
  const s = initialSession();
  reduceSession(s, ok);
  assert.equal(s.valid, 0);
});

test('콤보는 2부터 보여요', () => {
  assert.equal(shouldShowCombo(1), false);
  assert.equal(shouldShowCombo(2), true);
});

test('레벨: Lv1→2는 100 XP, Lv2→3은 150 XP', () => {
  assert.deepEqual(levelFromXp(0), { level: 1, xpInLevel: 0, xpForNext: 100, progress: 0 });
  assert.equal(levelFromXp(99).level, 1);
  assert.equal(levelFromXp(100).level, 2);
  assert.equal(levelFromXp(249).level, 2);
  assert.equal(levelFromXp(250).level, 3);
  assert.equal(levelFromXp(260).xpInLevel, 10);
});

test('스트릭: 하루 쉬는 건 유지, 이틀 연속 쉬면 끊겨요, 10회 미만인 날은 안 쳐요', () => {
  const days = { '2026-12-01': 10, '2026-12-02': 12, '2026-12-03': 5, '2026-12-04': 10 };
  assert.equal(computeStreak(days, '2026-12-04'), 3); // 12-03은 5회라 쉰 날, 그래도 이어짐
  assert.equal(computeStreak(days, '2026-12-05'), 3); // 오늘 아직 안 해도 하루 쉼은 유지
  assert.equal(computeStreak(days, '2026-12-06'), 3); // 12-04 다음 이틀째: 아직 하루만 비었음
  assert.equal(computeStreak(days, '2026-12-07'), 0); // 12-05 · 12-06 이틀 쉬어서 끊김
  assert.equal(computeStreak({ '2026-11-20': 10, '2026-11-23': 10 }, '2026-11-23'), 1);
  assert.equal(computeStreak({}, '2026-12-01'), 0);
});

test('주간 목표: 월~일 중 운동한 날 수', () => {
  // 2026-11-30이 월요일, 12-03은 목요일
  const days = { '2026-11-29': 10, '2026-11-30': 10, '2026-12-02': 15, '2026-12-03': 3 };
  assert.equal(weekWorkoutDays(days, '2026-12-03'), 2);
  assert.equal(weekWorkoutDays(days, '2026-11-29'), 1); // 일요일은 그 전 주
});

test('applySession: 경험치 · 레벨 업 · 뱃지 · 스트릭을 반영해요', () => {
  let s = initialSession();
  for (let i = 0; i < 12; i += 1) s = reduceSession(s, ok);
  s = reduceSession(s, setDone);
  const { profile, summary } = applySession(emptyProfile(), s, '2026-12-01');

  assert.equal(profile.xp, 120);
  assert.equal(profile.totalValid, 12);
  assert.equal(profile.days['2026-12-01'], 12);
  assert.equal(summary.leveledUp, true);
  assert.equal(summary.level, 2);
  assert.equal(summary.xpInLevel, 20);
  assert.deepEqual(summary.newBadges, ['first_set', 'first_clean_set', 'combo_10']);
  assert.equal(summary.streak, 1);
  assert.equal(summary.weekDays, 1);
  assert.equal(summary.countsAsWorkoutDay, true);

  // 같은 뱃지는 두 번 주지 않아요
  const again = applySession(profile, s, '2026-12-01');
  assert.deepEqual(again.summary.newBadges, []);
  assert.equal(again.profile.days['2026-12-01'], 24);
});

test('applySession: 같은 날 여러 번 나눠 해도 합쳐서 운동한 날로 쳐요', () => {
  const five = run([ok, ok, ok, ok, ok]);
  const first = applySession(emptyProfile(), five, '2026-12-01');
  assert.equal(first.summary.countsAsWorkoutDay, false);
  const second = applySession(first.profile, five, '2026-12-01');
  assert.equal(second.summary.countsAsWorkoutDay, true);
  assert.equal(second.summary.streak, 1);
});

test('오래된 날짜 기록은 60일만 보관해요', () => {
  const p = { ...emptyProfile(), days: { '2026-09-01': 10, '2026-11-30': 10 } };
  const { profile } = applySession(p, initialSession(), '2026-12-01');
  assert.deepEqual(Object.keys(profile.days).sort(), ['2026-11-30', '2026-12-01']);
});

test('dateKey는 현지 날짜를 YYYY-MM-DD로', () => {
  assert.equal(dateKey(new Date(2026, 11, 1, 23, 59)), '2026-12-01');
});
