// 운동 기록 브라우저 저장(localStorage).
// 영상이나 관절 좌표는 저장하지 않고, 운동 완료 요약(날짜·세트·정상/오류/보류 수)만 보관해요.
// 게임 진행 저장(D3)에서 날짜별 기록을 함께 읽을 수 있도록 단순한 JSON 배열 형식을 써요.

export const HISTORY_STORAGE_KEY = 'workout:history';

function defaultStorage() {
  return globalThis.localStorage ?? null;
}

/** 로컬 시간 기준 YYYY-MM-DD */
export function formatLocalDate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * 저장된 운동 기록 목록을 최신순으로 불러와요.
 * @param {Storage|null} [storage]
 * @returns {object[]}
 */
export function loadWorkoutHistory(storage = defaultStorage()) {
  if (!storage) return [];
  try {
    const raw = storage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * 운동 완료 기록 1건을 저장하고 저장된 기록 객체를 반환해요.
 * @param {{
 *   exercise?: string,
 *   view?: 'side'|'front',
 *   sets: number,
 *   repsPerSet: number,
 *   valid: number,
 *   error: number,
 *   held: number,
 *   errorCounts?: Record<string, number>,
 *   bestCombo?: number,
 *   now?: Date,
 * }} entry
 * @param {Storage|null} [storage]
 */
export function saveWorkoutRecord(entry, storage = defaultStorage()) {
  const now = entry.now instanceof Date ? entry.now : new Date();
  const completedAt = now.toISOString();
  const record = {
    id: `${completedAt}-${Math.random().toString(36).slice(2, 8)}`,
    date: formatLocalDate(now),
    completedAt,
    exercise: entry.exercise ?? 'squat',
    view: entry.view ?? 'side',
    sets: Number(entry.sets) || 0,
    repsPerSet: Number(entry.repsPerSet) || 0,
    valid: Number(entry.valid) || 0,
    error: Number(entry.error) || 0,
    held: Number(entry.held) || 0,
    errorCounts: sanitizeErrorCounts(entry.errorCounts),
    bestCombo: Number(entry.bestCombo) || 0,
  };
  const next = [record, ...loadWorkoutHistory(storage)];
  writeHistory(next, storage);
  return record;
}

/** id에 해당하는 기록 1건을 지우고 남은 목록을 반환해요. */
export function deleteWorkoutRecord(id, storage = defaultStorage()) {
  const next = loadWorkoutHistory(storage).filter((r) => r.id !== id);
  writeHistory(next, storage);
  return next;
}

/** 모든 운동 기록을 지워요. */
export function clearWorkoutHistory(storage = defaultStorage()) {
  if (!storage) return;
  storage.removeItem(HISTORY_STORAGE_KEY);
}

/** 기록 목록의 누적 통계를 계산해요. */
export function summarizeHistory(records) {
  let sets = 0;
  let valid = 0;
  let error = 0;
  let held = 0;
  let bestCombo = 0;
  for (const r of records) {
    sets += Number(r.sets) || 0;
    valid += Number(r.valid) || 0;
    error += Number(r.error) || 0;
    held += Number(r.held) || 0;
    bestCombo = Math.max(bestCombo, Number(r.bestCombo) || 0);
  }
  return {
    sessions: records.length,
    sets,
    valid,
    error,
    held,
    bestCombo,
  };
}

function sanitizeErrorCounts(counts) {
  if (!counts || typeof counts !== 'object') return {};
  const clean = {};
  for (const [k, v] of Object.entries(counts)) {
    const n = Number(v);
    if (n > 0) clean[k] = n;
  }
  return clean;
}

function writeHistory(records, storage) {
  if (!storage) return;
  try {
    storage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // 저장 공간이 꽉 찼거나 사생활 보호 모드에서 막힌 경우 조용히 무시해요
  }
}
