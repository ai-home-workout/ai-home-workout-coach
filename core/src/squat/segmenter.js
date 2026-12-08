// 반복 구간 분할. 무릎 각도 시계열을 하나씩 받아 반복 하나가 끝나면 구간을 돌려줘요.

/**
 * @typedef {{ start: number, end: number, bottomT: number, bottomKneeDeg: number }} Segment
 *   start/end: 반복 시작·끝 시각(ms), bottomT: 가장 깊이 앉은 시각, bottomKneeDeg: 그때 무릎 각도
 */

/**
 * 히스테리시스 분할기.
 * - 서 있는 상태에서 무릎 각도가 config.segment.startBelowKneeDeg 아래로 내려가면 반복 시작
 * - 그 뒤 config.segment.endAboveKneeDeg 위로 올라오면 반복 끝 → Segment 반환
 *   (시작 기준과 끝 기준을 다르게 둬서, 경계 근처에서 흔들려도 반복이 쪼개지지 않아요)
 * - 길이가 config.segment.minSegmentMs보다 짧으면 노이즈로 보고 버려요(null)
 * - 무릎 각도는 최근 config.segment.medianWindow개의 중앙값으로 바꿔서 봐요(1이면 끔).
 *   각도를 알 수 없는 프레임(NaN)은 창에 넣지 않고 건너뛰어요
 * - push의 visible이 false인 프레임(관절 visibility 낮음)은 창에 넣지 않고 원래 값으로 분할해요.
 *   가려진 반복도 구간이 잡혀야 판정 보류를 알려 줄 수 있어요
 * - 가장 깊은 각도(bottomT, bottomKneeDeg)는 보이는 프레임에서 골라요.
 *   반복 내내 안 보였을 때만 원래 값을 써요
 * @param {object} config core/config/squat.json
 * @returns {{ push(t: number, kneeDeg: number, visible?: boolean): Segment|null, reset(): void }}
 */
export function createRepSegmenter(config) {
  const { startBelowKneeDeg, endAboveKneeDeg, minSegmentMs, medianWindow = 1 } = config.segment;
  if (endAboveKneeDeg <= startBelowKneeDeg) {
    throw new Error('segment.endAboveKneeDeg는 startBelowKneeDeg보다 커야 해요(히스테리시스)');
  }
  /** @type {Segment|null} */
  let current = null;
  /** 지금 구간의 가장 깊은 각도가 보이는 프레임에서 나왔는지 */
  let bottomSeen = false;
  /** 최근 무릎 각도 (중앙값 필터 창) */
  let recent = [];

  // 창이 아직 짝수 개면 더 편 쪽(큰 값)을 골라, 값 하나만 보고 앉았다고 판단하지 않아요
  function smooth(deg) {
    recent.push(deg);
    if (recent.length > medianWindow) recent.shift();
    return [...recent].sort((a, b) => a - b)[Math.floor(recent.length / 2)];
  }

  return {
    push(t, rawKneeDeg, visible = true) {
      if (!Number.isFinite(rawKneeDeg)) return null;
      const kneeDeg = visible ? smooth(rawKneeDeg) : rawKneeDeg;
      if (!current) {
        if (kneeDeg < startBelowKneeDeg) {
          current = { start: t, end: t, bottomT: t, bottomKneeDeg: kneeDeg };
          bottomSeen = visible;
        }
        return null;
      }
      if (kneeDeg <= endAboveKneeDeg) {
        // 처음 보이는 프레임은 앞의 안 보이는 값을 대신해요
        const firstSeen = visible && !bottomSeen;
        if (firstSeen || (visible === bottomSeen && kneeDeg < current.bottomKneeDeg)) {
          current.bottomKneeDeg = kneeDeg;
          current.bottomT = t;
          bottomSeen = visible;
        }
      } else {
        const seg = { ...current, end: t };
        current = null;
        return seg.end - seg.start >= minSegmentMs ? seg : null;
      }
      return null;
    },
    reset() {
      current = null;
      recent = [];
    },
  };
}
