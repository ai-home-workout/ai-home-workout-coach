// 반복별 수치 계산 (A8). 판정 로직(core)과 같은 방식으로 반복을 나누고,
// 판정에 쓰는 수치를 반복마다 뽑아요. 사람 라벨과 비교(A9)할 때 써요.
import { createRepSegmenter, kneeAngle, torsoLeanDeg } from '../../core/index.js';
import { LM } from '../../shared/contracts.js';

/** CSV 열 순서 (tasks.md A8) */
export const FEATURE_COLUMNS = [
  'video',
  'rep_index',
  'start_sec',
  'end_sec',
  'bottom_knee_deg',
  'max_torso_lean_deg',
  'duration_ms',
  'visible_ratio',
];

const SIDE_SMOOTHING = 0.1; // core/src/squat/judge.js와 같은 값
const SIDE_JOINTS = {
  left: [LM.LEFT_SHOULDER, LM.LEFT_HIP, LM.LEFT_KNEE, LM.LEFT_ANKLE],
  right: [LM.RIGHT_SHOULDER, LM.RIGHT_HIP, LM.RIGHT_KNEE, LM.RIGHT_ANKLE],
};

/**
 * 구간 안 프레임들의 수치. 판정 규칙(core/src/squat/rules.js)과 같은 방식으로 계산해요.
 * - max_torso_lean_deg: 구간 안 상체 기울기 최댓값
 * - visible_ratio: 카메라 쪽(구간 visibility 합이 큰 쪽) 어깨·엉덩이·무릎·발목이
 *   모두 minVisibility 이상인 프레임 비율 (판정 보류 기준과 같아요)
 * @param {object[]} frames 구간 안 프레임
 * @param {object} config core/config/squat.json
 * @param {number} aspect 화면 너비 ÷ 높이
 */
export function segmentStats(frames, config, aspect = 1) {
  if (frames.length === 0) return { maxTorsoLeanDeg: NaN, visibleRatio: 0 };
  const score = (ids) =>
    frames.reduce((s, f) => s + ids.reduce((a, i) => a + f.landmarks[i].visibility, 0), 0);
  const ids =
    score(SIDE_JOINTS.left) >= score(SIDE_JOINTS.right) ? SIDE_JOINTS.left : SIDE_JOINTS.right;
  const ok = frames.filter((f) =>
    ids.every((i) => f.landmarks[i].visibility >= config.minVisibility),
  );
  return {
    maxTorsoLeanDeg: Math.max(...frames.map((f) => torsoLeanDeg(f.landmarks, aspect))),
    visibleRatio: ok.length / frames.length,
  };
}

/**
 * 좌표 JSON 하나 → 반복별 수치. 반복은 판정 로직과 같은 분할기(createRepSegmenter)로 나눠요.
 * (core/src/squat/judge.js의 createSquatJudge와 같은 순서로 무릎 각도·보이는지를 넣어요)
 * @param {{ video: string, aspect?: number, frames: object[] }} doc
 * @param {object} config core/config/squat.json
 * @returns {object[]} FEATURE_COLUMNS 키를 가진 행
 */
export function extractFeatures(doc, config) {
  const aspect = doc.aspect ?? 1;
  const segmenter = createRepSegmenter(config);
  let visLeft = 0;
  let visRight = 0;
  const rows = [];
  for (const frame of doc.frames) {
    const left = kneeAngle(frame.landmarks, 'left', aspect);
    const right = kneeAngle(frame.landmarks, 'right', aspect);
    visLeft += SIDE_SMOOTHING * (left.visibility - visLeft);
    visRight += SIDE_SMOOTHING * (right.visibility - visRight);
    const k = visLeft >= visRight ? left : right;
    const seg = segmenter.push(frame.t, k.angle, k.visibility >= config.minVisibility);
    if (!seg) continue;
    const inSeg = doc.frames.filter((f) => f.t >= seg.start && f.t <= seg.end);
    const { maxTorsoLeanDeg, visibleRatio } = segmentStats(inSeg, config, aspect);
    rows.push({
      video: doc.video,
      rep_index: rows.length + 1,
      start_sec: seg.start / 1000,
      end_sec: seg.end / 1000,
      bottom_knee_deg: seg.bottomKneeDeg,
      max_torso_lean_deg: maxTorsoLeanDeg,
      duration_ms: seg.end - seg.start,
      visible_ratio: visibleRatio,
    });
  }
  return rows;
}

/**
 * 사람이 라벨링한 구간(start_sec~end_sec)마다 같은 수치를 계산해요 (A9 비교용).
 * 자동 분할과 사람 구간이 달라도 사람 라벨과 1:1로 맞춰 볼 수 있어요.
 * bottom_knee_deg는 보이는 프레임의 무릎 각도(3프레임 중앙값) 최솟값이에요.
 * @param {{ video: string, aspect?: number, frames: object[] }} doc
 * @param {{ repIndex: number, startSec: number, endSec: number, valid: boolean, errorTypes: string[] }[]} labels 이 영상의 라벨
 * @param {object} config
 */
export function featuresForLabels(doc, labels, config) {
  const aspect = doc.aspect ?? 1;
  const win = config.segment.medianWindow ?? 1;
  return labels.map((l) => {
    const inSeg = doc.frames.filter((f) => f.t >= l.startSec * 1000 && f.t <= l.endSec * 1000);
    const { maxTorsoLeanDeg, visibleRatio } = segmentStats(inSeg, config, aspect);
    const side = inSeg.length ? pickSide(inSeg) : 'left';
    const recent = [];
    let bottom = Infinity;
    for (const f of inSeg) {
      const k = kneeAngle(f.landmarks, side, aspect);
      if (k.visibility < config.minVisibility) continue;
      recent.push(k.angle);
      if (recent.length > win) recent.shift();
      const med = [...recent].sort((a, b) => a - b)[Math.floor(recent.length / 2)];
      bottom = Math.min(bottom, med);
    }
    return {
      video: doc.video,
      rep_index: l.repIndex,
      start_sec: l.startSec,
      end_sec: l.endSec,
      bottom_knee_deg: Number.isFinite(bottom) ? bottom : NaN,
      max_torso_lean_deg: maxTorsoLeanDeg,
      duration_ms: Math.round((l.endSec - l.startSec) * 1000),
      visible_ratio: visibleRatio,
      valid: l.valid ? 1 : 0,
      error_type: l.errorTypes.join('|'),
    };
  });
}

function pickSide(frames) {
  const sum = (ids) =>
    frames.reduce((s, f) => s + ids.reduce((a, i) => a + f.landmarks[i].visibility, 0), 0);
  return sum(SIDE_JOINTS.left) >= sum(SIDE_JOINTS.right) ? 'left' : 'right';
}

/** 행 배열 → CSV 문자열. 숫자는 각도·초 소수 2자리, 비율 소수 3자리 */
export function toCsv(rows, columns) {
  const fmt = (key, v) => {
    if (typeof v !== 'number') return v ?? '';
    if (!Number.isFinite(v)) return '';
    if (key === 'rep_index' || key === 'duration_ms' || key === 'valid')
      return String(Math.round(v));
    if (key === 'visible_ratio') return v.toFixed(3);
    return v.toFixed(2);
  };
  return (
    [columns.join(','), ...rows.map((r) => columns.map((c) => fmt(c, r[c])).join(','))].join('\n') +
    '\n'
  );
}
