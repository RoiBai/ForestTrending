import { moderationActions } from "../simulation/agentEngine";
import { actionPointCosts } from "../simulation/progressionEngine";
import type { GameState, ModerationActionId } from "../types";

type Props = {
  state: GameState;
  activeHeadlineId?: string;
  handled: boolean;
  apFlash?: string;
  onAction: (actionId: ModerationActionId) => void;
  onEndDay: () => void;
};

export function ModerationActions({ state, activeHeadlineId, handled, apFlash, onAction, onEndDay }: Props) {
  return (
    <section className="moderation-dock">
      <div className="dock-status">
        <div className="dock-summary-card">
          <strong>行动点</strong>
          <span>{state.actionPoints}/{state.maxActionPoints}</span>
          {apFlash && <em className="ap-flash">{apFlash}</em>}
          <strong>今日目标</strong>
          <span>{state.dailyObjective?.title ?? "自由观察"}</span>
          <small>{state.dailyObjective?.progressText}</small>
        </div>
      </div>
      <div className="action-control-area">
        <div className="action-grid">
          {moderationActions.map((action) => {
            const cost = actionPointCosts[action.id];
            const disabled = !activeHeadlineId || state.actionPoints < cost;
            return (
              <button
                key={action.id}
                className={["action-button", cost === 0 ? "free" : "", disabled ? "disabled" : "", handled ? "repeatable" : ""].join(" ")}
                disabled={disabled}
                onClick={() => onAction(action.id)}
                title={`${action.label}：${action.longHelp}`}
                aria-label={`${action.label}，消耗${cost}点行动点。${action.help}`}
              >
                <span className="action-icon">{action.icon}</span>
                <span>{action.label}</span>
                <small>{cost} 点</small>
              </button>
            );
          })}
        </div>
      </div>
      <button className="end-day-button" onClick={onEndDay}>
        结束今天
      </button>
    </section>
  );
}
