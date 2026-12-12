// 운동 설정 화면: 종목, 수준별 추천, 세트 · 횟수, 카메라 준비 안내
import { useMemo, useState } from 'react';
import { appConfig } from '../appConfig.js';
import { EXERCISES, LEVELS, LIMITS, clamp } from '../guide.js';
import { dateKey, profileOverview } from '../game/gameLogic.js';
import { loadProfile } from '../game/gameStorage.js';
import { GameOverview } from '../game/GameViews.jsx';
import { unlockAudio } from '../game/effects.js';
import { useSoundPrefs } from '../soundPrefs.js';
import SoundToggles, { hasSoundToggles } from './SoundToggles.jsx';

const SOURCES = [
  { id: 'camera', label: '웹캠' },
  { id: 'replay', label: '좌표 재생 (합성 데이터 · 시연 예비용)' },
  { id: 'fake', label: '가짜 이벤트 (화면 확인용)' },
];

export default function SetupScreen({ onStart }) {
  const [exercise, setExercise] = useState('squat');
  const [level, setLevel] = useState('beginner');
  const [sets, setSets] = useState(LEVELS.beginner.sets);
  const [reps, setReps] = useState(LEVELS.beginner.reps);
  const [source, setSource] = useState(appConfig.eventSource);
  const [sound, toggleSound] = useSoundPrefs();
  const overview = useMemo(
    () => (appConfig.gameEnabled ? profileOverview(loadProfile(), dateKey(new Date())) : null),
    [],
  );

  const chooseLevel = (id) => {
    setLevel(id);
    setSets(LEVELS[id].sets);
    setReps(LEVELS[id].reps);
  };

  const start = () => {
    unlockAudio(); // 이 클릭 덕분에 운동 중 효과음이 막히지 않아요
    onStart({
      exercise,
      view: 'side', // 정면 판정은 아직 준비 중이에요
      source,
      sets: clamp(sets, LIMITS.sets),
      reps: clamp(reps, LIMITS.reps),
    });
  };

  return (
    <div className="setup">
      <section className="card">
        <h2>운동 설정</h2>

        <fieldset>
          <legend>종목</legend>
          <div className="choices">
            {EXERCISES.map((ex) => (
              <label key={ex.id} className="choice">
                <input
                  type="radio"
                  name="exercise"
                  value={ex.id}
                  checked={exercise === ex.id}
                  disabled={!ex.ready}
                  onChange={() => setExercise(ex.id)}
                />
                <strong>{ex.label}</strong>
                {!ex.ready && <small>준비 중</small>}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>수준</legend>
          <div className="choices levels">
            {Object.entries(LEVELS).map(([id, lv]) => (
              <label key={id} className="choice">
                <input
                  type="radio"
                  name="level"
                  checked={level === id}
                  onChange={() => chooseLevel(id)}
                />
                <strong>{lv.label}</strong>
                <small>
                  추천 {lv.sets}세트 × {lv.reps}회
                </small>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>세트 · 횟수</legend>
          <div className="steppers">
            <label>
              세트 수
              <input
                type="number"
                inputMode="numeric"
                min={LIMITS.sets.min}
                max={LIMITS.sets.max}
                value={sets}
                onChange={(e) => setSets(e.target.value)}
                onBlur={() => setSets(clamp(sets, LIMITS.sets))}
              />
            </label>
            <label>
              세트당 횟수
              <input
                type="number"
                inputMode="numeric"
                min={LIMITS.reps.min}
                max={LIMITS.reps.max}
                value={reps}
                onChange={(e) => setReps(e.target.value)}
                onBlur={() => setReps(clamp(reps, LIMITS.reps))}
              />
            </label>
          </div>
        </fieldset>

        {hasSoundToggles && (
          <fieldset>
            <legend>소리</legend>
            <div className="sound-toggles">
              <SoundToggles sound={sound} onToggle={toggleSound} />
            </div>
          </fieldset>
        )}

        <div className="setup-start">
          <button className="primary" onClick={start}>
            운동 시작
          </button>
          <p className="note">추천 운동량은 일반적인 가이드예요. 의료적 처방이 아니에요.</p>
        </div>
      </section>

      <aside className="setup-side">
        {overview && (
          <section className="card side-card">
            <GameOverview overview={overview} />
          </section>
        )}

        <section className="card side-card">
          <h3>카메라 놓기</h3>
          <p>
            노트북을 몸 옆 2~3m, 골반 높이에 두고 머리부터 발끝까지 화면에 들어오게 서 주세요.
            측면에서 깊이와 상체 숙임을 봐요. 정면(무릎 모임)은 준비 중이에요.
          </p>
        </section>

        <details className="dev" open={appConfig.eventSource !== 'camera'}>
          <summary>개발용 입력</summary>
          <fieldset>
            {SOURCES.map((s) => (
              <label key={s.id}>
                <input
                  type="radio"
                  name="source"
                  checked={source === s.id}
                  onChange={() => setSource(s.id)}
                />
                {s.label}
              </label>
            ))}
          </fieldset>
        </details>
      </aside>
    </div>
  );
}
