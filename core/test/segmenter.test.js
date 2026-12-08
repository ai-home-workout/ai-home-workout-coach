import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRepSegmenter, kneeAngle } from '../index.js';
import { loadConfig, loadExpected, loadFixture } from '../../shared/test/fixtures.js';

const config = loadConfig();

// 무릎 각도 곡선을 직접 만들어 넣어요 (B1과 상관없이 테스트할 수 있게)
function run(curve, stepMs = 1000 / 30) {
  const seg = createRepSegmenter(config);
  const out = [];
  curve.forEach((deg, i) => {
    const s = seg.push(i * stepMs, deg);
    if (s) out.push(s);
  });
  return out;
}
const rep = (min, n = 60) =>
  Array.from({ length: n }, (_, i) => 175 - (175 - min) * Math.sin((Math.PI * i) / (n - 1)));
const stand = (n = 15) => Array(n).fill(175);

test('반복 3회를 3개 구간으로 나눠요', () => {
  const curve = [
    ...stand(),
    ...rep(80),
    ...stand(),
    ...rep(85),
    ...stand(),
    ...rep(88),
    ...stand(),
  ];
  const segs = run(curve);
  assert.equal(segs.length, 3);
  for (const s of segs) {
    assert.ok(s.end > s.start);
    assert.ok(s.bottomKneeDeg <= 90);
    assert.ok(s.bottomT > s.start && s.bottomT < s.end);
  }
});

test('바닥 근처 흔들림(히스테리시스 안쪽)으로 반복이 쪼개지지 않아요', () => {
  const wobble = rep(80).map((d, i) => d + (i % 2 ? 4 : -4));
  assert.equal(run([...stand(), ...wobble, ...stand()]).length, 1);
});

test('경계값 근처에서 잠깐 내려갔다 오는 노이즈는 반복이 아니에요', () => {
  const blip = [...stand(), 158, 158, 166, ...stand()];
  assert.equal(run(blip).length, 0);
});

test('깊이 부족(125도) 반복도 구간으로는 잡아요', () => {
  assert.equal(run([...stand(), ...rep(125), ...stand()]).length, 1);
});

test('픽스처 영상마다 expected.json과 반복 수가 같아요', () => {
  for (const [name, reps] of Object.entries(loadExpected())) {
    const seg = createRepSegmenter(config);
    let n = 0;
    for (const f of loadFixture(name).frames) if (seg.push(f.t, kneeAngle(f.landmarks).angle)) n++;
    assert.equal(n, reps.length, name);
  }
});

// B10 스무딩: 3프레임 중앙값
test('한 프레임씩 튀는 노이즈로 반복이 쪼개지지 않아요', () => {
  const noisy = rep(80);
  noisy[10] = 178; // 내려가는 중에 서 있는 것처럼 튐
  noisy[45] = 178; // 올라오는 중에 튐
  const segs = run([...stand(), ...noisy, ...stand()]);
  assert.equal(segs.length, 1);
});

test('한 프레임짜리 낮은 값은 가장 깊은 각도로 치지 않아요', () => {
  const spiky = rep(110);
  spiky[30] = 40;
  const [s] = run([...stand(), ...spiky, ...stand()]);
  assert.ok(s.bottomKneeDeg > 100);
});

test('각도를 알 수 없는 프레임(NaN)은 중앙값 창에 넣지 않아요', () => {
  const gappy = rep(80).map((d, i) => (i % 3 === 0 ? NaN : d));
  const segs = run([...stand(), ...gappy, ...stand()]);
  assert.equal(segs.length, 1);
  assert.ok(segs[0].bottomKneeDeg <= 90);
});

test('안 보이는 프레임의 값은 중앙값 창에 섞이지 않아요', () => {
  // 짧은 구간으로 창의 상태만 확인해요
  const seg = createRepSegmenter({ ...config, segment: { ...config.segment, minSegmentMs: 200 } });
  const out = [];
  let t = 0;
  const push = (deg, visible) => {
    const s = seg.push((t += 100), deg, visible);
    if (s) out.push(s);
  };
  for (let i = 0; i < 5; i++) push(175, true);
  for (const d of [140, 100, 80, 80, 100, 140]) push(d, true);
  for (let i = 0; i < 3; i++) push(175, true); // 반복 1 끝
  push(30, false); // 안 보이는 30도는 원래 값 그대로 분할에 쓰여요
  push(30, false);
  push(175, true); // 30도가 창에 남지 않아서 보이는 첫 프레임에 바로 끝나요
  assert.equal(out.length, 2);
  assert.equal(out[1].bottomKneeDeg, 30);
  assert.equal(out[1].end - out[1].start, 200);
});

test('0.3초 안팎의 짧은 흔들림은 반복으로 세지 않고, 0.8초 안팎의 빠른 반복은 구간으로 잡아요', () => {
  assert.equal(run([...stand(), ...rep(90, 12), ...stand()]).length, 0);
  assert.equal(run([...stand(), ...rep(80, 24), ...stand()]).length, 1);
});

test('가장 깊은 각도는 보이는 프레임에서 골라요', () => {
  const seg = createRepSegmenter(config);
  const frames = [
    [175, true],
    [60, false], // 구간 시작이 안 보여도
    ...Array(8).fill([110, true]),
    [40, false], // 중간에 튀어도
    ...Array(8).fill([112, true]),
    ...Array(3).fill([175, true]),
  ];
  const out = frames.map(([d, v], i) => seg.push(i * 50, d, v)).filter(Boolean);
  assert.equal(out.length, 1);
  assert.equal(out[0].bottomKneeDeg, 110);
});
