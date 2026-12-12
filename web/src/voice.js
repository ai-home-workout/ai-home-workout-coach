// 음성 안내 (D6). 브라우저에 내장된 음성 합성(Web Speech API)만 써요. 소리는 밖으로 보내지 않아요.
// 2~3m 떨어져 운동하면 화면을 보기 어려워서, 틀린 반복의 이유를 짧게 읽어 줘요.
import { errorLabels } from '../../shared/contracts.js';

const synth = globalThis.speechSynthesis;
let koreanVoice = null;

// 한국어 음성 중 덜 기계적인 것부터 골라요.
// Edge의 "Online (Natural)" 신경망 음성 > Chrome의 "Google 한국의" > Windows 기본(Heami 등)
function voiceScore(v) {
  const name = v.name ?? '';
  if (/natural/i.test(name)) return 3;
  if (/google/i.test(name)) return 2;
  if (!v.localService) return 1; // 그 밖의 온라인 음성
  return 0;
}

function pickVoice() {
  if (!synth) return null;
  const voices = synth.getVoices().filter((v) => v.lang?.replace('_', '-').startsWith('ko'));
  // 음성 목록은 늦게 채워져요. 더 좋은 음성이 나중에 오면 바꿔요.
  koreanVoice = voices.sort((a, b) => voiceScore(b) - voiceScore(a))[0] ?? koreanVoice;
  return koreanVoice;
}
synth?.addEventListener?.('voiceschanged', pickVoice);

/** 짧은 문장 하나를 읽어요. 앞 문장이 남아 있으면 끊고 새로 읽어요. */
export function speak(text) {
  if (!synth || !text) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ko-KR';
  const voice = koreanVoice ?? pickVoice();
  if (voice) u.voice = voice;
  // 기계음인 기본 음성은 조금 느리고 낮게 읽으면 덜 딱딱하게 들려요
  u.rate = voice && voiceScore(voice) >= 2 ? 1.05 : 0.95;
  u.pitch = voice && voiceScore(voice) >= 2 ? 1 : 0.95;
  synth.speak(u);
}

export const stopSpeaking = () => synth?.cancel();

/**
 * UI 이벤트 → 읽을 문장 (없으면 null)
 * 오류 반복의 이유만 읽어요. 정상 반복은 띵동, 세트 완료는 폭죽 소리(game/effects.js)로 알려요.
 */
export function phraseFor(event) {
  if (event.type === 'rep' && !event.held && !event.valid) return errorLabels(event.errorTypes);
  return null;
}
