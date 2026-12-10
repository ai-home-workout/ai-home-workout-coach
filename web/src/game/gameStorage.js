// 게임 진행을 브라우저(localStorage)에 저장해요. 영상 · 좌표는 저장하지 않아요.
import { emptyProfile } from './gameLogic.js';

const KEY = 'game:v1';

export function loadProfile() {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (!raw) return emptyProfile();
    const saved = JSON.parse(raw);
    return { ...emptyProfile(), ...saved };
  } catch {
    return emptyProfile(); // 깨진 기록은 무시하고 새로 시작해요
  }
}

export function saveProfile(profile) {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(profile));
  } catch {
    // 저장 공간이 없거나 막혀 있으면 조용히 넘어가요 (운동 · 판정에는 영향 없음)
  }
}

/** 개발 · 사용자 평가용: 게임 진행 초기화 */
export function resetProfile() {
  globalThis.localStorage?.removeItem(KEY);
}
