import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FEATURE_COLUMNS, extractFeatures, featuresForLabels, toCsv } from '../src/features.js';
import { judgeVideo } from '../../core/index.js';
import {
  loadConfig,
  loadExpected,
  loadFixture,
  FIXTURE_NAMES,
} from '../../shared/test/fixtures.js';

const config = loadConfig();

test('픽스처마다 판정 로직과 같은 개수 · 같은 구간으로 반복을 나눠요', () => {
  for (const name of FIXTURE_NAMES) {
    const doc = loadFixture(name);
    const rows = extractFeatures(doc, config);
    const judged = judgeVideo(doc, config);
    assert.equal(rows.length, judged.length, name);
    rows.forEach((r, i) => {
      assert.equal(r.start_sec * 1000, judged[i].start, `${name} #${i + 1} start`);
      assert.equal(r.end_sec * 1000, judged[i].end, `${name} #${i + 1} end`);
      assert.equal(r.rep_index, i + 1);
    });
  }
});

test('수치가 판정 결과와 맞아요 (깊이 · 상체 · 빠르기)', () => {
  const { rules } = config;
  for (const name of FIXTURE_NAMES) {
    const doc = loadFixture(name);
    const rows = extractFeatures(doc, config);
    const judged = judgeVideo(doc, config);
    rows.forEach((r, i) => {
      const j = judged[i];
      if (j.held) return;
      assert.equal(
        j.errorTypes.includes('shallow_depth'),
        r.bottom_knee_deg > rules.shallow_depth.maxBottomKneeDeg,
        `${name} #${i + 1} 깊이`,
      );
      assert.equal(
        j.errorTypes.includes('excessive_lean'),
        r.max_torso_lean_deg > rules.excessive_lean.maxTorsoLeanDeg,
        `${name} #${i + 1} 상체`,
      );
      assert.equal(
        j.errorTypes.includes('too_fast'),
        r.duration_ms < rules.too_fast.minRepMs,
        `${name} #${i + 1} 빠르기`,
      );
      assert.ok(r.visible_ratio >= 0 && r.visible_ratio <= 1);
    });
  }
});

test('정상 픽스처는 깊이 부족 픽스처보다 깊이 앉아요', () => {
  const deg = (name) => extractFeatures(loadFixture(name), config).map((r) => r.bottom_knee_deg);
  assert.ok(Math.max(...deg('side_good')) < Math.min(...deg('side_shallow')));
});

test('라벨 구간마다 수치를 계산하고 라벨을 붙여요', () => {
  const doc = loadFixture('side_good');
  const [first] = extractFeatures(doc, config);
  const rows = featuresForLabels(
    doc,
    [
      {
        repIndex: 1,
        startSec: first.start_sec,
        endSec: first.end_sec,
        valid: true,
        errorTypes: [],
      },
    ],
    config,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].valid, 1);
  assert.ok(Math.abs(rows[0].bottom_knee_deg - first.bottom_knee_deg) < 1e-9);
});

test('CSV 헤더가 tasks.md A8 열 순서와 같아요', () => {
  const csv = toCsv([], FEATURE_COLUMNS);
  assert.equal(
    csv.trim(),
    'video,rep_index,start_sec,end_sec,bottom_knee_deg,max_torso_lean_deg,duration_ms,visible_ratio',
  );
});
