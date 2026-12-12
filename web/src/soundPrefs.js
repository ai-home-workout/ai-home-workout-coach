// 효과음 · 음성 안내 켜기/끄기 (D6). 운동 설정 화면과 운동 화면 버튼으로 바꾸고, 다음 운동에도 기억해요.
import { useState } from 'react';
import { stopSpeaking } from './voice.js';
import { appConfig } from './appConfig.js';

const KEY = 'sound:v1';
const DEFAULTS = { sfx: true, voice: true };

// 주소 옵션으로 꺼 두면(평가 비교 조건) 버튼도 보이지 않아요
export const voiceAllowed = appConfig.feedbackEnabled && appConfig.voiceEnabled;
// 효과음 · 폭죽은 게임 요소예요. ?game=0이면 같이 꺼져요
export const sfxAllowed = appConfig.gameEnabled && appConfig.sfxEnabled;

export function loadSoundPrefs() {
  try {
    return { ...DEFAULTS, ...JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}') };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSoundPrefs(prefs) {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // 저장이 막힌 브라우저(사생활 보호 모드 등)에서는 이번 화면에만 적용돼요
  }
}

/** [{ sfx, voice }, toggle(key)] — 바꾸면 바로 저장해요 */
export function useSoundPrefs() {
  const [sound, setSound] = useState(loadSoundPrefs);
  const toggle = (key) =>
    setSound((s) => {
      const next = { ...s, [key]: !s[key] };
      saveSoundPrefs(next);
      if (key === 'voice' && !next.voice) stopSpeaking();
      return next;
    });
  return [sound, toggle];
}
