// 게임 요소 계산 (할 일 D2). 순수 함수만 둬요: DOM, localStorage, React에 의존하지 않아요.
// 입력은 판정 로직의 UI 이벤트(shared/README.md ③)뿐이에요. 규칙은 docs/game-design.md.
import { BADGES, GAME_RULES } from './gameRules.js';

// ───────────── 운동 한 번(세션) ─────────────

/** 운동 시작할 때의 세션 상태 */
export function initialSession() {
  return {
    combo: 0,
    bestCombo: 0,
    valid: 0,
    errors: 0,
    held: 0,
    xp: 0,
    setsCompleted: 0,
    cleanSets: 0,
    setErrors: 0, // 지금 세트에서 나온 오류 반복 수
  };
}

/**
 * UI 이벤트 하나를 반영한 새 세션 상태를 돌려줘요 (원본은 그대로).
 * - 정상 반복: 콤보 +1, 경험치 +10
 * - 오류 반복: 콤보 0 (그 밖의 페널티 없음)
 * - 판정 보류 · hold · rest: 콤보를 끊지 않아요
 * - setDone: 세트 스탬프 +1, 세트 안 오류가 0이면 클린 세트 +1
 */
export function reduceSession(state, event) {
  const s = { ...state };
  if (event.type === 'rep') {
    if (event.held) {
      s.held += 1;
    } else if (event.valid) {
      s.valid += 1;
      s.combo += 1;
      s.bestCombo = Math.max(s.bestCombo, s.combo);
      s.xp += GAME_RULES.xpPerValidRep;
    } else {
      s.errors += 1;
      s.setErrors += 1;
      s.combo = 0;
    }
  } else if (event.type === 'setDone') {
    s.setsCompleted += 1;
    if (s.setErrors === 0) s.cleanSets += 1;
    s.setErrors = 0;
  }
  return s;
}

/** 화면에 콤보를 보여 줄지 */
export const shouldShowCombo = (combo) => combo >= GAME_RULES.comboShowFrom;

// ───────────── 레벨 ─────────────

/** 레벨 n → n+1에 필요한 경험치 */
export const xpToNextLevel = (level) =>
  GAME_RULES.levelBaseXp + GAME_RULES.levelStepXp * (level - 1);

/**
 * 누적 경험치 → 레벨과 진행 상황
 * @returns {{ level: number, xpInLevel: number, xpForNext: number, progress: number }} progress는 0~1
 */
export function levelFromXp(totalXp) {
  let level = 1;
  let rest = Math.max(0, Math.floor(totalXp));
  while (rest >= xpToNextLevel(level)) {
    rest -= xpToNextLevel(level);
    level += 1;
  }
  const xpForNext = xpToNextLevel(level);
  return { level, xpInLevel: rest, xpForNext, progress: rest / xpForNext };
}

// ───────────── 날짜 · 스트릭 ─────────────

/** Date → 'YYYY-MM-DD' (사용자 기기의 현지 날짜) */
export function dateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const keyToDayNumber = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
};

/** 두 날짜 키 사이의 일수 (b − a) */
export const daysBetween = (a, b) => keyToDayNumber(b) - keyToDayNumber(a);

/** 날짜별 정상 반복 수 → "운동한 날" 키 목록 (오름차순) */
export function workoutDays(days) {
  return Object.entries(days ?? {})
    .filter(([, valid]) => valid >= GAME_RULES.workoutDayMinValid)
    .map(([key]) => key)
    .sort();
}

/**
 * 스트릭: 오늘 기준으로 이어지는 연속 운동일 수.
 * 운동한 날 사이에 streakMaxGapDays일까지 쉬어도 이어져요(휴식일 보호).
 * 오늘 아직 운동 안 했어도, 마지막 운동일이 보호 범위 안이면 유지돼요.
 */
export function computeStreak(days, today) {
  const list = workoutDays(days).filter((k) => daysBetween(k, today) >= 0);
  if (list.length === 0) return 0;
  const maxStep = GAME_RULES.streakMaxGapDays + 1;
  if (daysBetween(list.at(-1), today) > maxStep) return 0;
  let streak = 1;
  for (let i = list.length - 1; i > 0; i -= 1) {
    if (daysBetween(list[i - 1], list[i]) > maxStep) break;
    streak += 1;
  }
  return streak;
}

/** 이번 주(월~일)에 운동한 날 수 */
export function weekWorkoutDays(days, today) {
  const [y, m, d] = today.split('-').map(Number);
  const weekday = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; // 월요일 0
  return workoutDays(days).filter((k) => {
    const diff = daysBetween(k, today);
    return diff >= 0 && diff <= weekday;
  }).length;
}

// ───────────── 누적 진행 (프로필) ─────────────

/** 처음 쓰는 사람의 진행 상황 */
export function emptyProfile() {
  return {
    version: 1,
    xp: 0,
    totalValid: 0,
    setsCompleted: 0,
    cleanSets: 0,
    bestCombo: 0,
    badges: [], // { id, earnedOn }
    days: {}, // 'YYYY-MM-DD' → 그날 정상 반복 수
  };
}

/** 오래된 날짜 기록을 지워요 */
function trimDays(days, today) {
  return Object.fromEntries(
    Object.entries(days).filter(([k]) => daysBetween(k, today) < GAME_RULES.keepDays),
  );
}

/** 설정 화면 등에 보여 줄 요약 */
export function profileOverview(profile, today) {
  return {
    ...levelFromXp(profile.xp),
    streak: computeStreak(profile.days, today),
    weekDays: weekWorkoutDays(profile.days, today),
    weeklyGoal: GAME_RULES.weeklyGoalDays,
    badgeCount: profile.badges.length,
  };
}

/**
 * 운동 한 번을 누적 진행에 반영해요 (원본은 그대로).
 * @param {ReturnType<typeof emptyProfile>} profile
 * @param {ReturnType<typeof initialSession>} session
 * @param {string} today 'YYYY-MM-DD'
 * @returns {{ profile: object, summary: object }}
 */
export function applySession(profile, session, today) {
  const before = levelFromXp(profile.xp);
  const days = trimDays(
    { ...profile.days, [today]: (profile.days[today] ?? 0) + session.valid },
    today,
  );
  const next = {
    ...profile,
    xp: profile.xp + session.xp,
    totalValid: profile.totalValid + session.valid,
    setsCompleted: profile.setsCompleted + session.setsCompleted,
    cleanSets: profile.cleanSets + session.cleanSets,
    bestCombo: Math.max(profile.bestCombo, session.bestCombo),
    days,
  };
  const ctx = { streak: computeStreak(days, today), weekDays: weekWorkoutDays(days, today) };
  const owned = new Set(profile.badges.map((b) => b.id));
  const newBadges = BADGES.filter((b) => !owned.has(b.id) && b.check(next, ctx)).map((b) => b.id);
  next.badges = [...profile.badges, ...newBadges.map((id) => ({ id, earnedOn: today }))];

  const after = levelFromXp(next.xp);
  return {
    profile: next,
    summary: {
      xpGained: session.xp,
      levelBefore: before.level,
      level: after.level,
      leveledUp: after.level > before.level,
      progress: after.progress,
      xpInLevel: after.xpInLevel,
      xpForNext: after.xpForNext,
      bestCombo: session.bestCombo,
      setsCompleted: session.setsCompleted,
      cleanSets: session.cleanSets,
      newBadges,
      streak: ctx.streak,
      weekDays: ctx.weekDays,
      weeklyGoal: GAME_RULES.weeklyGoalDays,
      countsAsWorkoutDay: days[today] >= GAME_RULES.workoutDayMinValid,
    },
  };
}
