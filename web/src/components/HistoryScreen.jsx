// 운동 기록 화면: 브라우저에 저장된 완료 기록(날짜 · 세트 · 정상/오류/보류 수)을 보여 줘요.
import { useMemo, useState } from 'react';
import { ERROR_TYPES } from '../../../shared/contracts.js';
import { appConfig } from '../appConfig.js';
import { EXERCISES } from '../guide.js';
import {
  clearWorkoutHistory,
  deleteWorkoutRecord,
  loadWorkoutHistory,
  summarizeHistory,
} from '../history/storage.js';

const exerciseLabel = (id) => EXERCISES.find((e) => e.id === id)?.label ?? id;

function formatDateTime(record) {
  if (!record.completedAt) return record.date ?? '';
  const d = new Date(record.completedAt);
  if (Number.isNaN(d.getTime())) return record.date ?? '';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${record.date} ${hh}:${mm}`;
}

function formatErrorBreakdown(errorCounts) {
  if (!errorCounts) return '';
  return Object.entries(errorCounts)
    .filter(([, count]) => count > 0)
    .map(([id, count]) => `${ERROR_TYPES[id]?.label ?? id} ${count}회`)
    .join(' · ');
}

export default function HistoryScreen() {
  const [records, setRecords] = useState(() => loadWorkoutHistory());
  const summary = useMemo(() => summarizeHistory(records), [records]);

  const handleDelete = (id) => {
    setRecords(deleteWorkoutRecord(id));
  };

  const handleClear = () => {
    if (!globalThis.confirm?.('저장된 운동 기록을 모두 지울까요?')) return;
    clearWorkoutHistory();
    setRecords([]);
  };

  return (
    <section className="history">
      <div className="card">
        <div className="history-header">
          <div>
            <h2>운동 기록</h2>
            <p className="note">
              기록은 이 브라우저에만 저장돼요. 영상과 관절 좌표는 저장하지 않아요.
            </p>
          </div>
          {records.length > 0 && <button onClick={handleClear}>기록 모두 지우기</button>}
        </div>

        {records.length === 0 ? (
          <p className="history-empty">
            아직 저장된 운동 기록이 없어요. 운동을 완료하면 날짜와 결과가 자동으로 기록돼요.
          </p>
        ) : (
          <>
            <div className="history-summary">
              <div className="stat">
                <span>완료한 운동</span>
                <strong>{summary.sessions}회</strong>
              </div>
              <div className="stat">
                <span>누적 세트</span>
                <strong>{summary.sets}세트</strong>
              </div>
              <div className="stat">
                <span>누적 정상</span>
                <strong>{summary.valid}회</strong>
              </div>
              <div className="stat">
                <span>오류 · 보류</span>
                <strong>
                  {summary.error} · {summary.held}회
                </strong>
              </div>
              {appConfig.gameEnabled && (
                <div className="stat">
                  <span>최고 콤보</span>
                  <strong>{summary.bestCombo}</strong>
                </div>
              )}
            </div>

            <ul className="history-list">
              {records.map((r) => {
                const errorText = formatErrorBreakdown(r.errorCounts);
                return (
                  <li key={r.id} className="history-item">
                    <div>
                      <div className="history-meta">
                        <strong>{exerciseLabel(r.exercise)}</strong>
                        <span>
                          {r.sets}세트 × {r.repsPerSet}회
                        </span>
                        <span className="note">{formatDateTime(r)}</span>
                      </div>
                      <p className="history-counts">
                        정상 <strong>{r.valid}</strong>회 · 오류 {r.error}회 · 판정 보류 {r.held}회
                        {appConfig.gameEnabled && r.bestCombo > 0 && ` · 최고 콤보 ${r.bestCombo}`}
                      </p>
                      {errorText && <p className="note">오류 내역: {errorText}</p>}
                    </div>
                    <button className="link" onClick={() => handleDelete(r.id)}>
                      삭제
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
