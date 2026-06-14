import { spriteMap } from "../data/animals";
import type { AnimalProfile, AnimalReaction } from "../types";

type Props = {
  animal: AnimalProfile;
  x: number;
  y: number;
  reaction?: AnimalReaction;
  active?: boolean;
  helper?: boolean;
  helperTriggered?: boolean;
  selected?: boolean;
  dim?: boolean;
  motionState?: "entering" | "present" | "leaving";
  facing?: "left" | "right";
  showBubble?: boolean;
  onClick?: (animalId: string) => void;
  onBubbleClick?: (animalId: string) => void;
};

const stanceLabels: Record<string, string> = {
  amplify: "🔥 放大",
  doubt: "? 怀疑",
  protect: "🛡 保护",
  panic: "! 紧张",
  believe: "👀 围观",
  ignore: "👀 围观",
  calm: "🕊 安抚",
  exploit: "🦊 利用",
  fact_check: "✓ 查证",
  misunderstand: "? 误读",
  observe: "👀 观察"
};

const stanceIcons: Record<string, string> = {
  amplify: "🔥",
  doubt: "?",
  protect: "🛡",
  panic: "!",
  believe: "👀",
  ignore: "👀",
  calm: "🕊",
  exploit: "🦊",
  fact_check: "✓",
  misunderstand: "?",
  observe: "👀"
};

function shortBubble(text: string) {
  const firstSentence = text.split(/[。！？!?]/)[0] || text;
  return firstSentence.length > 14 ? `${firstSentence.slice(0, 14)}...` : firstSentence;
}

export function AnimalSprite({
  animal,
  x,
  y,
  reaction,
  active,
  helper,
  helperTriggered,
  selected,
  dim,
  motionState = "present",
  facing = "right",
  showBubble = true,
  onClick,
  onBubbleClick
}: Props) {
  const sprite = spriteMap[animal.spriteKey];
  const bubbleSide = x < 43 ? "left" : x > 57 ? "right" : "down";
  return (
    <div
      role="button"
      tabIndex={0}
      data-bubble-side={bubbleSide}
      className={[
        "animal-sprite",
        active ? "active" : "",
        animal.currentBehavior ? `behavior-${animal.currentBehavior}` : "",
        reaction ? `stance-${reaction.stance}` : "",
        helper ? "helper" : "",
        helperTriggered ? "helper-triggered" : "",
        selected ? "selected" : "",
        dim ? "dim" : "",
        `motion-${motionState}`,
        `facing-${facing}`
      ].join(" ")}
      style={{ left: `${x}%`, top: `${y}%` }}
      onClick={(event) => {
        event.stopPropagation();
        onClick?.(animal.id);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        onClick?.(animal.id);
      }}
      aria-label={`查看${animal.displayName}`}
    >
      {reaction && (
        <div className="stance-badge" title={`${animal.displayName}：${stanceLabels[reaction.stance]}`}>
          {stanceIcons[reaction.stance] ?? "?"}
        </div>
      )}
      {reaction && showBubble && (
        onBubbleClick ? (
          <button
            type="button"
            className="animal-bubble"
            title={`${animal.displayName}：${reaction.bubbleText}`}
            onClick={(event) => {
              event.stopPropagation();
              onBubbleClick(animal.id);
            }}
          >
            <span className="animal-bubble-icon">{reaction.icon}</span>
            <span className="animal-bubble-text">{shortBubble(reaction.bubbleText)}</span>
            <i>...</i>
          </button>
        ) : (
          <div className="animal-bubble" title={`${animal.displayName}：${reaction.bubbleText}`}>
            <span className="animal-bubble-icon">{reaction.icon}</span>
            <span className="animal-bubble-text">{shortBubble(reaction.bubbleText)}</span>
          </div>
        )
      )}
      <img src={sprite} alt={animal.displayName} draggable={false} />
      <div className="animal-name">{animal.displayName}</div>
      {helper && <div className="helper-pin">值</div>}
    </div>
  );
}
