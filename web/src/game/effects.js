// 게임 효과음 (D6). 음원 파일 없이 브라우저 Web Audio로 직접 합성해요(라이선스 걱정 없음).
// 정상 반복(띵동)과 세트 완료(팡파르 + 폭죽)에만 보상 소리를 내요. 오류는 음성 안내(voice.js)가 이유만 읽어요.
// 브라우저는 사용자가 한 번 누른 뒤에만 소리를 낼 수 있어서, "운동 시작" 버튼에서 unlockAudio()를 불러요.

let ctx = null;

function audio() {
  if (!ctx) {
    const Ctx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

/** 사용자 클릭 안에서 불러 두면 이후 효과음이 막히지 않아요 */
export function unlockAudio() {
  audio();
}

/** 짧은 음 하나: 빠르게 올라갔다 천천히 사라지는 종소리 모양 */
function tone(a, { freq, start, dur = 0.35, type = 'sine', gain = 0.16 }) {
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g).connect(a.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

/** 폭죽 터지는 소리: 짧은 잡음을 고음 필터로 걸러요 */
function pop(a, start, gain = 0.12) {
  const len = Math.floor(a.sampleRate * 0.18);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  const src = a.createBufferSource();
  src.buffer = buf;
  const filter = a.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 1200;
  const g = a.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(a.destination);
  src.start(start);
}

/** 정상 반복: 띵동 (높은 음 → 조금 낮은 음) */
export function playDing() {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + 0.01;
  tone(a, { freq: 1318.5, start: t, dur: 0.28, gain: 0.14 }); // E6
  tone(a, { freq: 1046.5, start: t + 0.12, dur: 0.45, gain: 0.12 }); // C6
}

/** 폭죽이 올라가는 휘파람 소리 */
function whistle(a, start, dur = 0.45) {
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(700, start);
  osc.frequency.exponentialRampToValueAtTime(2400, start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(0.05, start + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g).connect(a.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

/** 폭죽 한 발: 쿵 하는 낮은 소리 + 터지는 잡음 + 뒤따르는 타닥타닥 */
function firework(a, start) {
  whistle(a, start);
  const boom = start + 0.45;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.frequency.setValueAtTime(140, boom);
  osc.frequency.exponentialRampToValueAtTime(40, boom + 0.35);
  g.gain.setValueAtTime(0.25, boom);
  g.gain.exponentialRampToValueAtTime(0.0001, boom + 0.4);
  osc.connect(g).connect(a.destination);
  osc.start(boom);
  osc.stop(boom + 0.42);
  pop(a, boom, 0.22);
  for (let i = 0; i < 6; i += 1) pop(a, boom + 0.15 + Math.random() * 0.5, 0.04);
}

/** 세트 완료: 팡파르(도미솔도) + 폭죽 세 발. 팡파르가 끝날 즈음 첫 폭죽이 터져요(화면 폭죽과 같은 간격) */
export function playSetClear() {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + 0.02;
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
    tone(a, { freq, start: t + i * 0.09, dur: 0.5, type: 'triangle', gain: 0.12 }); // C5 E5 G5 C6
  });
  tone(a, { freq: 1567.98, start: t + 0.38, dur: 0.7, gain: 0.08 }); // 마지막 반짝임 G6
  [0, 0.18, 0.36].forEach((d) => firework(a, t + d));
}
