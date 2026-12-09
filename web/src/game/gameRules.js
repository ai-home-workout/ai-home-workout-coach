// 게임 요소 숫자 · 뱃지 목록. 규칙 설명은 docs/game-design.md. 숫자는 여기 한 곳에서 바꿔요.

export const GAME_RULES = Object.freeze({
  xpPerValidRep: 10, // 정상 반복 1회당 경험치 (보너스 없음)
  levelBaseXp: 100, // Lv1 → Lv2에 필요한 경험치
  levelStepXp: 50, // 레벨이 하나 오를 때마다 필요한 경험치가 늘어나는 양
  comboShowFrom: 2, // 이 콤보부터 화면에 보여요
  workoutDayMinValid: 10, // 그날 정상 반복 합계가 이 이상이면 "운동한 날"
  streakMaxGapDays: 1, // 운동한 날 사이에 이만큼까지 쉬어도 스트릭 유지 (휴식일 보호)
  weeklyGoalDays: 3, // 주간 목표: 월~일 중 운동한 날 수
  keepDays: 60, // 날짜별 기록을 이만큼만 보관
});

/**
 * 도전 뱃지 (한 번만 받아요). 모두 정상 반복 기준이에요.
 * check(profile, ctx): profile은 이번 운동을 반영한 뒤의 진행 상황, ctx는 { streak, weekDays }
 */
export const BADGES = Object.freeze([
  { id: 'first_set', label: '첫 세트 완료', check: (p) => p.setsCompleted >= 1 },
  { id: 'first_clean_set', label: '첫 클린 세트', check: (p) => p.cleanSets >= 1 },
  { id: 'combo_10', label: '콤보 10', check: (p) => p.bestCombo >= 10 },
  { id: 'valid_100', label: '정자세 100회', check: (p) => p.totalValid >= 100 },
  { id: 'valid_500', label: '정자세 500회', check: (p) => p.totalValid >= 500 },
  { id: 'streak_3', label: '3일 연속', check: (_, c) => c.streak >= 3 },
  { id: 'streak_7', label: '7일 연속', check: (_, c) => c.streak >= 7 },
  {
    id: 'weekly_goal',
    label: '주간 목표 달성',
    check: (_, c) => c.weekDays >= GAME_RULES.weeklyGoalDays,
  },
]);

export const badgeLabel = (id) => BADGES.find((b) => b.id === id)?.label ?? id;
