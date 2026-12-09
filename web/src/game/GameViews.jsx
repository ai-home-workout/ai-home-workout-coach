// 게임 요소 화면 조각 (할 일 D3). 운동 화면 · 설정 화면에서 가져다 써요.
import { badgeLabel } from './gameRules.js';
import './game.css';

function XpBar({ progress, xpInLevel, xpForNext }) {
  return (
    <div className="xp-bar" aria-label={`다음 레벨까지 ${xpForNext - xpInLevel} XP`}>
      <span style={{ width: `${Math.round(progress * 100)}%` }} />
      <small>
        {xpInLevel} / {xpForNext} XP
      </small>
    </div>
  );
}

/** 설정 화면: 지금 레벨 · 스트릭 · 이번 주 목표 */
export function GameOverview({ overview }) {
  return (
    <div className="game-overview">
      <div className="game-level">
        <strong>Lv {overview.level}</strong>
        <XpBar {...overview} />
      </div>
      <ul className="game-stats">
        <li>
          🔥 스트릭 <strong>{overview.streak}일</strong>
        </li>
        <li>
          📅 이번 주{' '}
          <strong>
            {overview.weekDays} / {overview.weeklyGoal}일
          </strong>
        </li>
        <li>
          🏅 뱃지 <strong>{overview.badgeCount}개</strong>
        </li>
      </ul>
    </div>
  );
}

/** 완료 화면: 이번 운동으로 얻은 것 */
export function GameSummary({ summary }) {
  return (
    <div className="game-summary">
      <p className="game-xp">+{summary.xpGained} XP</p>
      {summary.leveledUp && <p className="game-levelup">레벨 업! Lv {summary.level}</p>}
      <div className="game-level">
        <strong>Lv {summary.level}</strong>
        <XpBar {...summary} />
      </div>
      <ul className="game-stats">
        <li>
          최고 콤보 <strong>{summary.bestCombo}</strong>
        </li>
        <li>
          세트 스탬프 <strong>{summary.setsCompleted}</strong>
          {summary.cleanSets > 0 && ` (클린 세트 ${summary.cleanSets})`}
        </li>
        <li>
          🔥 스트릭 <strong>{summary.streak}일</strong>
          {!summary.countsAsWorkoutDay && ' (오늘 정상 10회부터 운동한 날로 쳐요)'}
        </li>
        <li>
          📅 이번 주{' '}
          <strong>
            {summary.weekDays} / {summary.weeklyGoal}일
          </strong>
        </li>
      </ul>
      {summary.newBadges.length > 0 && (
        <div className="game-badges">
          <strong>새 뱃지</strong>
          <ul>
            {summary.newBadges.map((id) => (
              <li key={id}>🏅 {badgeLabel(id)}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
