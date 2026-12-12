// 운동 화면: UI 이벤트(shared/README.md ③)만 받아서 그려요.
import { useEffect, useRef, useState } from 'react';
import { errorLabels } from '../../../shared/contracts.js';
import { appConfig } from '../appConfig.js';
import { createFakeEventSource } from '../fakeEvents.js';
import { saveWorkoutRecord } from '../history/storage.js';
import { createCameraEventSource } from '../pose/cameraEvents.js';
import { createReplayEventSource } from '../pose/replayEvents.js';
import {
  applySession,
  dateKey,
  initialSession,
  reduceSession,
  shouldShowCombo,
} from '../game/gameLogic.js';
import { loadProfile, saveProfile } from '../game/gameStorage.js';
import { GameSummary } from '../game/GameViews.jsx';
import { phraseFor, speak, stopSpeaking } from '../voice.js';
import { playDing, playSetClear } from '../game/effects.js';
import Celebration from '../game/Celebration.jsx';
import { sfxAllowed, useSoundPrefs, voiceAllowed } from '../soundPrefs.js';
import SoundToggles from './SoundToggles.jsx';

/** 게임 요소가 켜져 있으면 이번 운동을 누적 진행에 저장하고 요약을 돌려줘요 */
function saveGame(session) {
  if (!appConfig.gameEnabled) return null;
  const { profile, summary } = applySession(loadProfile(), session, dateKey(new Date()));
  saveProfile(profile);
  return summary;
}

export default function WorkoutScreen({ plan, onExit, onOpenHistory }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [source, setSource] = useState(plan.source ?? appConfig.eventSource);
  const [status, setStatus] = useState(source === 'camera' ? 'loading' : 'ready'); // loading | ready | error
  const [errorText, setErrorText] = useState(null);
  const [stats, setStats] = useState(null); // { fps, latencyMs, kneeDeg, person }
  const [set, setSet] = useState(1);
  const [count, setCount] = useState(0);
  const [totals, setTotals] = useState({ valid: 0, error: 0, held: 0 });
  const gameRef = useRef(initialSession()); // 게임 요소 세션 (web/src/game/)
  const savedRef = useRef(false);
  const [combo, setCombo] = useState(0);
  const [flash, setFlash] = useState({ key: 0, kind: '' }); // 반복마다 카운트를 색으로 번쩍
  const [gameSummary, setGameSummary] = useState(null);
  const [burst, setBurst] = useState(0); // 세트 완료 폭죽
  const [message, setMessage] = useState(null); // { kind: 'good'|'error'|'hold', text }
  const [rest, setRest] = useState(null);
  const [finished, setFinished] = useState(false);
  const [sound, toggleSound] = useSoundPrefs(); // { sfx, voice } 설정 화면에서 고른 값으로 시작해요
  const soundRef = useRef(sound);
  soundRef.current = sound;

  useEffect(() => {
    const options = { repsPerSet: plan.reps, sets: plan.sets, view: plan.view };
    const smooth = appConfig.smoothEnabled;
    const eventSource =
      source === 'camera'
        ? createCameraEventSource({
            ...options,
            smooth,
            video: videoRef.current,
            canvas: canvasRef.current,
            modelUrl: appConfig.modelUrl,
            highlightErrors: appConfig.feedbackEnabled,
            onReady: () => setStatus('ready'),
            onError: (text) => {
              setErrorText(text);
              setStatus('error');
            },
            onStats: setStats,
          })
        : source === 'replay'
          ? createReplayEventSource({
              ...options,
              smooth,
              canvas: canvasRef.current,
              highlightErrors: appConfig.feedbackEnabled,
              onStats: setStats,
            })
          : createFakeEventSource(options);

    // 운동 기록(web/src/history/)에 남길 이번 운동의 합계
    const totalsNow = { valid: 0, error: 0, held: 0 };
    const errorCountsNow = {};
    let savedRecord = false;
    const onEvent = (e) => {
      const voiceOn = voiceAllowed && soundRef.current.voice;
      const sfxOn = sfxAllowed && soundRef.current.sfx;
      if (voiceOn) speak(phraseFor(e));
      gameRef.current = reduceSession(gameRef.current, e);
      setCombo(gameRef.current.combo);
      if (e.type === 'rep') {
        setCount(e.count);
        if (appConfig.feedbackEnabled) {
          setFlash((f) => ({ key: f.key + 1, kind: e.held ? 'hold' : e.valid ? 'good' : 'error' }));
        }
        if (e.held) {
          totalsNow.held += 1;
          setTotals((s) => ({ ...s, held: s.held + 1 }));
          return; // 보류는 콤보를 끊지 않아요 (안내는 뒤따르는 hold 이벤트로)
        }
        if (e.valid) {
          if (sfxOn) playDing();
          totalsNow.valid += 1;
          setTotals((s) => ({ ...s, valid: s.valid + 1 }));
          setMessage({ kind: 'good', text: '좋아요 · 정확한 자세예요' });
        } else {
          totalsNow.error += 1;
          for (const type of e.errorTypes ?? []) {
            errorCountsNow[type] = (errorCountsNow[type] ?? 0) + 1;
          }
          setTotals((s) => ({ ...s, error: s.error + 1 }));
          setMessage({ kind: 'error', text: `${errorLabels(e.errorTypes)} · ${e.reason}` });
        }
      } else if (e.type === 'hold') {
        setMessage({ kind: 'hold', text: `판정 보류 · ${e.reason}` });
      } else if (e.type === 'rest') {
        setRest(e.reason);
      } else if (e.type === 'setDone') {
        if (sfxOn) {
          // 띵동 뒤에 폭죽이 올라가고(휘파람), 0.45초 뒤 터지는 순간에 화면 폭죽도 터져요
          setTimeout(playSetClear, 250);
          setTimeout(() => setBurst((b) => b + 1), 700);
        }
        if (e.set >= e.totalSets) {
          if (!savedRecord) {
            savedRecord = true;
            saveWorkoutRecord({
              exercise: plan.exercise,
              view: plan.view,
              sets: plan.sets,
              repsPerSet: plan.reps,
              ...totalsNow,
              errorCounts: errorCountsNow,
              bestCombo: gameRef.current.bestCombo,
            });
          }
          setFinished(true);
        } else {
          setSet(e.set + 1);
        }
        setCount(0);
      }
    };

    const stop = eventSource.start(onEvent);
    return () => {
      stop?.();
      stopSpeaking();
    };
  }, [plan, source]);

  // 운동을 다 끝내면 게임 진행을 한 번 저장해요
  useEffect(() => {
    if (!finished || savedRef.current) return;
    savedRef.current = true;
    setGameSummary(saveGame(gameRef.current));
  }, [finished]);

  // 중간에 그만둬도 그때까지의 정상 반복은 인정해요
  const exit = () => {
    if (!savedRef.current && gameRef.current.valid > 0) {
      savedRef.current = true;
      saveGame(gameRef.current);
    }
    onExit();
  };

  if (finished) {
    return (
      <section className="card finish">
        <Celebration burst={burst} />
        <h2>운동 완료</h2>
        <ul className="finish-stats">
          <li className="valid">
            <span>정상</span>
            <strong>{totals.valid}회</strong>
          </li>
          <li>
            <span>오류</span>
            <strong>{totals.error}회</strong>
          </li>
          <li>
            <span>판정 보류</span>
            <strong>{totals.held}회</strong>
          </li>
        </ul>
        {appConfig.gameEnabled && gameSummary && <GameSummary summary={gameSummary} />}
        <p className="note">운동 기록이 이 브라우저에 저장되었어요.</p>
        <div className="actions">
          {onOpenHistory && (
            <button className="primary" onClick={onOpenHistory}>
              운동 기록 보기
            </button>
          )}
          <button className={onOpenHistory ? '' : 'primary'} onClick={onExit}>
            처음으로
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="workout">
      <Celebration burst={burst} />
      <div className="camera">
        <video ref={videoRef} playsInline muted />
        <canvas ref={canvasRef} />
        {source === 'fake' && <span className="badge">가짜 이벤트</span>}
        {source === 'replay' && <span className="badge">좌표 재생 · 합성 데이터</span>}
        {source === 'camera' && status === 'loading' && (
          <div className="camera-status">카메라와 자세 인식 모델을 준비하고 있어요…</div>
        )}
        {source === 'camera' && status === 'error' && (
          <div className="camera-status">
            <p>{errorText}</p>
            <button onClick={() => setSource('replay')}>좌표 재생으로 시연하기</button>
          </div>
        )}
        {source !== 'fake' && appConfig.debug && stats && (
          <span className="debug">
            {stats.fps.toFixed(0)} FPS
            {source === 'camera' && ` · 지연 ${stats.latencyMs.toFixed(0)}ms`}
            {stats.kneeDeg !== null && ` · 무릎 ${stats.kneeDeg.toFixed(0)}°`}
            {` · 스무딩 ${appConfig.smoothEnabled ? '켜짐' : '꺼짐'}`}
          </span>
        )}
      </div>

      <div className="hud">
        <p className="set">
          {set}세트 / {plan.sets}
        </p>
        <p key={flash.key} className={`count ${flash.kind && `flash-${flash.kind}`}`}>
          {count}
          <small> / {plan.reps}</small>
        </p>
        <div>
          <ol className="tape" aria-label={`이번 세트 정상 반복 ${count} / ${plan.reps}`}>
            {Array.from({ length: plan.reps }, (_, i) => (
              <li key={i} className={i < count ? 'on' : ''} />
            ))}
          </ol>
        </div>
        <p className="note">정확한 자세로 한 반복만 세요</p>
        {appConfig.gameEnabled && shouldShowCombo(combo) && (
          <p className="combo">
            콤보 <strong>{combo}</strong>
          </p>
        )}
        {appConfig.feedbackEnabled && message && (
          <p className={`message ${message.kind}`}>{message.text}</p>
        )}
        <div className="hud-actions">
          <SoundToggles sound={sound} onToggle={toggleSound} />
          <button className="exit" onClick={exit}>
            그만하기
          </button>
        </div>
      </div>

      {rest && (
        <div className="overlay" role="dialog">
          <div className="card">
            <h2>잠깐 쉬어요</h2>
            <p>{rest}</p>
            <button className="primary" onClick={() => setRest(null)}>
              다시 시작
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
