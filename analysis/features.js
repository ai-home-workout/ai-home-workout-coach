// 반복별 수치 저장 (A8)
// 사용법:
//   npm run features -- data/coords                       → analysis/features.csv (자동 분할한 반복마다)
//   npm run features -- data/coords -o out.csv
//   npm run features -- data/coords --labels labels/final.csv  → analysis/features_labeled.csv
//     (사람이 라벨링한 구간마다 같은 수치 + valid · error_type, A9 비교용)
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { parseLabelsCsv } from '../eval/src/labels.js';
import { FEATURE_COLUMNS, extractFeatures, featuresForLabels, toCsv } from './src/features.js';

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  if (i < 0) return null;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const labelsPath = opt('--labels');
const outPath =
  opt('-o') ?? (labelsPath ? 'analysis/features_labeled.csv' : 'analysis/features.csv');
const input = args[0];
if (!input) {
  console.error(
    '사용법: npm run features -- <좌표 JSON 폴더 또는 파일> [-o 출력.csv] [--labels 라벨.csv]',
  );
  process.exit(1);
}

const config = JSON.parse(readFileSync('core/config/squat.json', 'utf8'));
const files = statSync(input).isDirectory()
  ? readdirSync(input)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .map((f) => join(input, f))
  : [input];

const labels = labelsPath ? parseLabelsCsv(readFileSync(labelsPath, 'utf8')) : null;
const rows = [];
for (const file of files) {
  const doc = JSON.parse(readFileSync(file, 'utf8'));
  if ((doc.view ?? 'side') !== 'side') continue; // 이번엔 측면만 (정면은 확장용)
  doc.video ??= basename(file, '.json');
  const out = labels
    ? featuresForLabels(
        doc,
        labels.filter((l) => l.video === doc.video),
        config,
      )
    : extractFeatures(doc, config);
  rows.push(...out);
  console.log(`${basename(file)}: 반복 ${out.length}개`);
}

const columns = labels ? [...FEATURE_COLUMNS, 'valid', 'error_type'] : FEATURE_COLUMNS;
writeFileSync(outPath, toCsv(rows, columns));
console.log(`→ ${outPath} (반복 ${rows.length}개)`);
