// 관절을 막대 인형으로 그려요. 운동 화면, 좌표 재생, 녹화, 라벨링 화면이 같이 써요.
import { DrawingUtils, PoseLandmarker } from '@mediapipe/tasks-vision';
import { LM } from '../../../shared/contracts.js';

const drawers = new WeakMap();

/** 오류 유형별로 빨갛게 강조할 뼈대 (양쪽 모두) */
const ERROR_SEGMENTS = {
  shallow_depth: [
    [LM.LEFT_HIP, LM.LEFT_KNEE],
    [LM.RIGHT_HIP, LM.RIGHT_KNEE],
  ],
  excessive_lean: [
    [LM.LEFT_SHOULDER, LM.LEFT_HIP],
    [LM.RIGHT_SHOULDER, LM.RIGHT_HIP],
  ],
  knee_valgus: [
    [LM.LEFT_KNEE, LM.LEFT_ANKLE],
    [LM.RIGHT_KNEE, LM.RIGHT_ANKLE],
  ],
  too_fast: [
    [LM.LEFT_HIP, LM.LEFT_KNEE],
    [LM.LEFT_KNEE, LM.LEFT_ANKLE],
    [LM.RIGHT_HIP, LM.RIGHT_KNEE],
    [LM.RIGHT_KNEE, LM.RIGHT_ANKLE],
  ],
};

/** 강조할 관절 번호 → 오류 유형 목록에서 */
const highlightJoints = (errorTypes) =>
  new Set(errorTypes.flatMap((e) => (ERROR_SEGMENTS[e] ?? []).flat()));

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number,y:number,z?:number,visibility?:number}[]} landmarks 0~1 정규화 좌표 33개
 * @param {{ minVisibility?: number, errorTypes?: string[] }} [options]
 *   minVisibility: 이보다 visibility가 낮은 관절은 주황색으로 그려요
 *   errorTypes: 방금 틀린 오류 유형. 해당 부위를 빨갛고 굵게 그려요
 */
export function drawPose(ctx, landmarks, { minVisibility = 0.5, errorTypes = [] } = {}) {
  let drawer = drawers.get(ctx);
  if (!drawer) {
    drawer = new DrawingUtils(ctx);
    drawers.set(ctx, drawer);
  }
  drawer.drawConnectors(landmarks, PoseLandmarker.POSE_CONNECTIONS, {
    color: 'rgba(237, 237, 237, 0.75)',
    lineWidth: 3,
  });
  const segments = errorTypes.flatMap((e) => ERROR_SEGMENTS[e] ?? []);
  if (segments.length) {
    drawer.drawConnectors(
      landmarks,
      segments.map(([start, end]) => ({ start, end })),
      { color: '#e5484d', lineWidth: 9 },
    );
  }
  const hot = highlightJoints(errorTypes);
  drawer.drawLandmarks(landmarks, {
    color: (data) =>
      hot.has(data.index)
        ? '#e5484d'
        : (data.from?.visibility ?? 1) < minVisibility
          ? '#e2a83e'
          : '#ededed',
    radius: (data) => (hot.has(data.index) ? 8 : 4),
  });
}

/**
 * 오류가 나면 잠깐(기본 1.5초) 강조하도록 기억해 두는 도우미.
 * note(event)로 UI 이벤트를 넣고, current()로 지금 강조할 오류 유형을 받아요.
 */
export function createErrorHighlighter(durationMs = 1500) {
  let types = [];
  let until = 0;
  return {
    note(event) {
      if (event.type === 'rep' && !event.held) {
        types = event.valid ? [] : event.errorTypes;
        until = event.valid ? 0 : performance.now() + durationMs;
      }
    },
    current() {
      return performance.now() < until ? types : [];
    },
  };
}
