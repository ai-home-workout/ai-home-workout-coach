// 음성 안내 (D6). 브라우저에 내장된 음성 합성(Web Speech API)만 써요. 소리는 밖으로 보내지 않아요.
// 2~3m 떨어져 운동하면 화면을 보기 어려워서, 카운트와 교정 문구를 짧게 읽어 줘요.
import { errorLabels } from '../../shared/contracts.js';

const synth = globalThis.speechSynthesis;
let koreanVoice = null;

function pickVoice() {
  if (!synth || koreanVoice) return koreanVoice;
  koreanVoice = synth.getVoices().find((v) => v.lang?.startsWith('ko')) ?? null;
  return koreanVoice;
}
synth?.addEventListener?.('voiceschanged', pickVoice);

/** 짧은 문장 하나를 읽어요. 앞 문장이 남아 있으면 끊고 새로 읽어요. */
export function speak(text) {
  if (!synth || !text) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ko-KR';
  u.rate = 1.1;
  const voice = pickVoice();
  if (voice) u.voice = voice;
  synth.speak(u);
}

export const stopSpeaking = () => synth?.cancel();

/** UI 이벤트 → 읽을 문장 (없으면 null) */
export function phraseFor(event) {
  if (event.type === 'rep') {
    if (event.held) return null; // 뒤따르는 hold 이벤트에서 안내해요
    if (event.valid) return String(event.count);
    return errorLabels(event.errorTypes);
  }
  if (event.type === 'hold') return '판정 보류. 몸 전체가 보이게 서 주세요';
  if (event.type === 'rest') return '잠깐 쉬어요';
  if (event.type === 'setDone') {
    return event.set >= event.totalSets ? '운동 완료' : `${event.set}세트 완료`;
  }
  return null;
}
