import { spriteMap } from "../data/animals";
import { createDailyForestSignal } from "../services/weatherService";
import { helperSkills } from "../simulation/progressionEngine";
import type { AnimalProfile, GameState } from "../types";
import { DailySignalWidget } from "./DailySignalWidget";

type Props = {
  state: GameState;
  selectedIds: string[];
  onToggle: (animalId: string) => void;
  onConfirm: () => void;
};

export function HelperTeamSelect({ state, selectedIds, onToggle, onConfirm }: Props) {
  const animals = Object.values(state.animals);
  const signal = createDailyForestSignal(state.dayNumber);
  const selectedAnimals = selectedIds.map((id) => state.animals[id]).filter(Boolean);
  const selectedSkills = selectedIds.map((id) => helperSkills[id]).filter(Boolean);
  const comboNotes = selectedSkills.length
    ? selectedSkills.map((skill) => skill.description).slice(0, 4)
    : ["先挑 3 位小动物，右侧会显示组合效果。"];
  const hasRiskyCombo = selectedIds.includes("crow_critic") || selectedIds.includes("fox_parent") || selectedIds.includes("squirrel_courier");
  return (
    <main className="helper-screen">
      <DailySignalWidget signal={signal} />
      <section className="helper-hero">
        <div>
          <p className="eyebrow">第 {state.dayNumber} 天 · 值班小队</p>
          <h1>今天带哪 3 位小动物看板？</h1>
          <p>
            每天只能选择 3 位小动物组成值班小队。它们会影响今天热搜的传播方式：有的擅长查证，有的擅长安抚，也有的会让话题更热但更容易失控。
          </p>
        </div>
        <div className="objective-ticket">
          <span>今日挑战</span>
          <strong>{state.dailyObjective?.title}</strong>
          <p>{state.dailyObjective?.description}</p>
        </div>
      </section>
      <section className="helper-explain">
        <h2>值班小队是什么？</h2>
        <p>
          它们不是装饰，而是你的舆论处理搭档。选择不是“谁最强”，而是决定今天的管理风格。
          稳定的小队不一定有热度；热闹的小队不一定安全；保护型小队可能会被说偏心；查证型小队可能会反应较慢。
          它们会一直在场，听动物们讨论，并在合适时机用自己的能力介入。
        </p>
      </section>
      <section className="helper-body">
        <section className="helper-grid">
          {animals.map((animal) => {
            const skill = helperSkills[animal.id];
            const selected = selectedIds.includes(animal.id);
            return (
              <button
                key={animal.id}
                className={[
                  "helper-card",
                  selected ? "selected" : "",
                  selectedIds.length >= 3 && !selected ? "soft-dim" : "",
                  selectedIds.length >= 3 && !selected ? "locked" : ""
                ].join(" ")}
                onClick={() => onToggle(animal.id)}
              >
                <img src={spriteMap[animal.spriteKey]} alt={animal.displayName} />
                <div>
                  <strong>{animal.displayName}</strong>
                  <span>{skill?.skillName ?? "森林直觉"}</span>
                  <p>{skill?.description ?? "参与今天的热搜判断。"}</p>
                </div>
              </button>
            );
          })}
        </section>
        <aside className="team-preview">
          <div className="team-count">已选择 {selectedIds.length}/3</div>
          <h2>今日组合</h2>
          <div className="team-portraits">
            {selectedAnimals.length ? (
              selectedAnimals.map((animal) => (
                <div key={animal.id}>
                  <img src={spriteMap[animal.spriteKey]} alt={animal.displayName} />
                  <span>{animal.displayName}</span>
                </div>
              ))
            ) : (
              <p>还没有动物值班。</p>
            )}
          </div>
          <h3>组合效果</h3>
          <ul>
            {comboNotes.map((note) => (
              <li key={note}>{note}</li>
            ))}
            {hasRiskyCombo && <li>注意：高传播角色会让热度更活跃，也更容易失控。</li>}
          </ul>
          <button disabled={selectedIds.length !== 3} onClick={onConfirm}>
            开始今天
          </button>
        </aside>
      </section>
    </main>
  );
}
