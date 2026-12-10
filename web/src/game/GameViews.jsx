// 게임 요소 화면 조각 (할 일 D3). 운동 화면 · 설정 화면에서 가져다 써요.
// 색은 화면 공통 변수(web/src/styles.css)를 따라요. 라임은 경험치와 채워진 칸에만 써요.
import { badgeLabel } from './gameRules.js';
import './game.css';

function XpBar({ progress, xpInLevel, xpForNext }) {
  return (
    <div className="xp">
      <div className="xp-bar" aria-hidden="true">
        <span style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>
      <small>다음 레벨까지 {xpForNext - xpInLevel} XP</small>
    </div>
  );
}

/** 이번 주 목표를 바닥 테이프 칸으로 보여 줘요 (운동 화면의 세트 눈금과 같은 모양) */
function WeekTape({ done, goal }) {
  return (
    <ol className="tape week-tape" aria-label={`이번 주 ${done} / ${goal}일`}>
      {Array.from({ length: goal }, (_, i) => (
        <li key={i} className={i < done ? 'on' : ''} />
      ))}
    </ol>
  );
}

/** 설정 화면: 지금 레벨 · 스트릭 · 이번 주 목표 */
export function GameOverview({ overview }) {
  return (
    <div className="game-overview">
      <div className="game-level">
        <span>레벨</span>
        <strong>{overview.level}</strong>
      </div>
      <XpBar {...overview} />
      <dl className="game-stats">
        <div>
          <dt>연속 운동</dt>
          <dd>{overview.streak}일</dd>
        </div>
        <div>
          <dt>뱃지</dt>
          <dd>{overview.badgeCount}개</dd>
        </div>
      </dl>
      <div className="game-week">
        <div className="tape-label">
          <span>이번 주</span>
          <span>
            {overview.weekDays} / {overview.weeklyGoal}일
          </span>
        </div>
        <WeekTape
          done={Math.min(overview.weekDays, overview.weeklyGoal)}
          goal={overview.weeklyGoal}
        />
      </div>
    </div>
  );
}

/** 완료 화면: 이번 운동으로 얻은 것 */
export function GameSummary({ summary }) {
  return (
    <div className="game-summary">
      <div className="game-level">
        <span>{summary.leveledUp ? '레벨 업' : '레벨'}</span>
        <strong>{summary.level}</strong>
        <em className="game-xp">+{summary.xpGained} XP</em>
      </div>
      <XpBar {...summary} />
      <dl className="game-stats">
        <div>
          <dt>최고 콤보</dt>
          <dd>{summary.bestCombo}</dd>
        </div>
        <div>
          <dt>세트 스탬프</dt>
          <dd>
            {summary.setsCompleted}
            {summary.cleanSets > 0 && <small> · 클린 {summary.cleanSets}</small>}
          </dd>
        </div>
        <div>
          <dt>연속 운동</dt>
          <dd>{summary.streak}일</dd>
        </div>
      </dl>
      <div className="game-week">
        <div className="tape-label">
          <span>이번 주</span>
          <span>
            {summary.weekDays} / {summary.weeklyGoal}일
          </span>
        </div>
        <WeekTape done={Math.min(summary.weekDays, summary.weeklyGoal)} goal={summary.weeklyGoal} />
        {!summary.countsAsWorkoutDay && (
          <p className="note">오늘 정상 10회를 채우면 운동한 날로 쳐요</p>
        )}
      </div>
      {summary.newBadges.length > 0 && (
        <div className="game-badges">
          <span>새 뱃지</span>
          <ul>
            {summary.newBadges.map((id) => (
              <li key={id}>{badgeLabel(id)}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
