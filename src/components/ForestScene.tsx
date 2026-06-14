import { useEffect, useMemo, useRef, useState } from "react";
import { AnimalSprite } from "./AnimalSprite";
import { AnnouncementBoard } from "./AnnouncementBoard";
import type { AnimalProfile, DailyHeadline, SimulationResult } from "../types";

type Props = {
  animals: Record<string, AnimalProfile>;
  headline?: DailyHeadline;
  result?: SimulationResult;
  selectedHelperIds: string[];
  crisis: boolean;
  shibaMood: "idle" | "stamp" | "worried";
  aiNote?: string;
  autoBuzzNote?: string;
  selectedAnimalId?: string;
  helperTriggeredIds: string[];
  onAnimalSelect: (animalId?: string) => void;
};

type AnimalMotionState = "entering" | "present" | "leaving";

type StagedAnimal = {
  id: string;
  state: AnimalMotionState;
  edge: "left" | "right" | "bottom";
};

type PositionedAnimal = {
  animal: AnimalProfile;
  x: number;
  y: number;
  reaction?: SimulationResult["reactions"][number];
  active: boolean;
  gatherIndex: number;
  crisisDim: boolean;
};

function hash(input: string) {
  return input.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);
}

function idlePosition(id: string, index: number, tick: number) {
  const spots = [
    [10, 78],
    [18, 58],
    [30, 83],
    [64, 86],
    [82, 66],
    [91, 79],
    [35, 52],
    [73, 50]
  ];
  const base = spots[index % spots.length];
  const nudge = ((hash(id) + tick) % 3) - 1;
  return { x: base[0] + nudge * 0.9, y: base[1] + (((hash(id) + tick) % 3) - 1) * 0.8 };
}

function edgeForAnimal(id: string): StagedAnimal["edge"] {
  const value = hash(id) % 3;
  if (value === 0) return "left";
  if (value === 1) return "right";
  return "bottom";
}

function edgePosition(edge: StagedAnimal["edge"], id: string) {
  const lane = 46 + (hash(id) % 34);
  if (edge === "left") return { x: -8, y: lane };
  if (edge === "right") return { x: 108, y: lane };
  return { x: 50 + ((hash(id) % 7) - 3) * 5, y: 106 };
}

function gatherPosition(index: number, kind?: string) {
  const zones: Record<string, number[][]> = {
    fact_check: [
      [16, 50],
      [23, 68],
      [33, 83],
      [12, 80]
    ],
    gossip: [
      [84, 43],
      [76, 64],
      [88, 82],
      [66, 76]
    ],
    support: [
      [42, 55],
      [51, 74],
      [39, 87],
      [57, 87]
    ],
    crowd: [
      [62, 55],
      [70, 74],
      [55, 86],
      [45, 72]
    ]
  };
  const ring = zones[kind ?? ""] ?? [
    [28, 55],
    [66, 55],
    [18, 72],
    [80, 72],
    [38, 86],
    [58, 86],
    [25, 86],
    [72, 86]
  ];
  const [x, y] = ring[index % ring.length];
  return { x, y };
}

function helperPosition(index: number, triggered: boolean) {
  const listeningSpots = [
    [86, 84],
    [76, 88],
    [66, 88]
  ];
  const interventionSpots = [
    [56, 58],
    [45, 64],
    [68, 64]
  ];
  const [x, y] = (triggered ? interventionSpots : listeningSpots)[index % 3];
  return { x, y };
}

function uniqueAnimals(animals: AnimalProfile[]) {
  const seen = new Set<string>();
  return animals.filter((animal) => {
    if (seen.has(animal.id)) return false;
    seen.add(animal.id);
    return true;
  });
}

function isAnimalProfile(animal: AnimalProfile | undefined): animal is AnimalProfile {
  return Boolean(animal);
}

export function ForestScene({
  animals,
  headline,
  result,
  selectedHelperIds,
  crisis,
  aiNote,
  autoBuzzNote,
  selectedAnimalId,
  helperTriggeredIds,
  onAnimalSelect
}: Props) {
  const [movementTick, setMovementTick] = useState(0);
  const [openClusterId, setOpenClusterId] = useState<string | undefined>();
  const [boardOpen, setBoardOpen] = useState(false);
  const [stagedAnimals, setStagedAnimals] = useState<StagedAnimal[]>([]);
  const previousTargetX = useRef<Record<string, number>>({});
  const reactions = result?.reactions ?? [];
  const openCluster = result?.discussionClusters?.find((cluster) => cluster.clusterId === openClusterId);
  const reactionMap = new Map(reactions.map((reaction) => [reaction.animalId, reaction]));
  const rumorVariants = (result?.discussionClusters ?? [])
    .map((cluster) => cluster.rumorMutation?.newRumor)
    .filter((rumor): rumor is string => Boolean(rumor));
  const activeIds = new Set([...(headline?.affectedAnimalIds ?? []), ...reactions.map((reaction) => reaction.animalId)]);
  const visibleAnimals = useMemo(() => {
    const all = Object.values(animals);
    const rotatedReactions = reactions.length > 5 ? Array.from({ length: 5 }, (_, index) => reactions[(movementTick + index) % reactions.length]) : reactions;
    const reactingAnimals = rotatedReactions.map((reaction) => animals[reaction.animalId]).filter(isAnimalProfile);
    const affectedAnimals = (headline?.affectedAnimalIds ?? []).map((id) => animals[id]).filter(isAnimalProfile);
    const selectedAnimal = selectedAnimalId ? animals[selectedAnimalId] : undefined;
    const helperAnimals = selectedHelperIds.map((id) => animals[id]).filter(isAnimalProfile);
    const reservedIds = new Set([...reactingAnimals, ...affectedAnimals, selectedAnimal].filter(isAnimalProfile).map((animal) => animal.id));

    if (headline) {
      const ambientPool = all.filter((animal) => !reservedIds.has(animal.id) && !helperAnimals.some((helper) => helper.id === animal.id));
      const start = ambientPool.length ? (movementTick * 2) % ambientPool.length : 0;
      const ambientAnimals = Array.from({ length: Math.min(4, ambientPool.length) }, (_, index) => ambientPool[(start + index) % ambientPool.length]);
      const headlineCast = uniqueAnimals([
        ...helperAnimals,
        ...(selectedAnimal ? [selectedAnimal] : []),
        ...reactingAnimals.slice(0, 5),
        ...affectedAnimals.slice(0, 4),
        ...ambientAnimals
      ]);
      return headlineCast.slice(0, 8);
    }

    const ambientPool = all.filter((animal) => !reservedIds.has(animal.id));
    const ambientCount = 5;
    const start = ambientPool.length ? (Math.floor(movementTick / 2) * 2) % ambientPool.length : 0;
    const ambientAnimals = Array.from({ length: Math.min(ambientCount, ambientPool.length) }, (_, index) => ambientPool[(start + index) % ambientPool.length]);
    return uniqueAnimals([...helperAnimals, ...(selectedAnimal ? [selectedAnimal] : []), ...ambientAnimals]).slice(0, 8);
  }, [animals, headline, movementTick, reactions, selectedAnimalId, selectedHelperIds]);
  const clusterByAnimal = useMemo(() => {
    const map = new Map<string, string>();
    result?.discussionClusters?.forEach((cluster) => {
      cluster.animals.forEach((id) => map.set(id, cluster.kind));
    });
    return map;
  }, [result?.discussionClusters]);
  const targetAnimals = useMemo<PositionedAnimal[]>(() => {
    return visibleAnimals.map((animal, index) => {
      const reaction = reactionMap.get(animal.id);
      const active = activeIds.has(animal.id);
      const gatherIndex = reactions.findIndex((item) => item.animalId === animal.id);
      const affectedIndex = headline?.affectedAnimalIds.findIndex((id) => id === animal.id) ?? -1;
      const ambientIndex = Math.max(0, index - reactions.length);
      const helperIndex = selectedHelperIds.indexOf(animal.id);
      const helperTriggered = helperTriggeredIds.includes(animal.id);
      const position =
        helperIndex >= 0 && helperTriggered
          ? helperPosition(helperIndex, true)
          : helperIndex >= 0 && !active
            ? helperPosition(helperIndex, false)
            :
        active && gatherIndex >= 0
          ? gatherPosition(gatherIndex, clusterByAnimal.get(animal.id))
          : active && affectedIndex >= 0
            ? gatherPosition(affectedIndex)
            : idlePosition(animal.id, ambientIndex, movementTick);
      return {
        animal,
        x: position.x,
        y: position.y,
        reaction,
        active,
        gatherIndex,
        crisisDim: crisis && !active && !selectedHelperIds.includes(animal.id)
      };
    });
  }, [activeIds, clusterByAnimal, crisis, headline?.affectedAnimalIds, movementTick, reactionMap, reactions, selectedHelperIds, visibleAnimals]);
  const targetAnimalMap = useMemo(() => new Map(targetAnimals.map((entry) => [entry.animal.id, entry])), [targetAnimals]);
  const targetAnimalIdsKey = useMemo(() => targetAnimals.map((entry) => entry.animal.id).join("|"), [targetAnimals]);

  useEffect(() => {
    const timer = window.setInterval(() => setMovementTick((tick) => tick + 1), headline ? 11200 : 9800);
    return () => window.clearInterval(timer);
  }, [headline]);

  useEffect(() => {
    const targetIds = targetAnimalIdsKey ? targetAnimalIdsKey.split("|") : [];
    const targetSet = new Set(targetIds);
    setStagedAnimals((current) => {
      const existingIds = new Set(current.map((entry) => entry.id));
      const updated = current.map((entry) => {
        if (targetSet.has(entry.id)) return { ...entry, state: entry.state === "leaving" ? "entering" : entry.state };
        if (entry.state === "leaving") return entry;
        return { ...entry, state: "leaving" as const, edge: edgeForAnimal(entry.id) };
      });
      targetIds.forEach((id) => {
        if (!existingIds.has(id)) updated.push({ id, state: "entering", edge: edgeForAnimal(id) });
      });
      return updated;
    });
    const enterTimer = window.setTimeout(() => {
      setStagedAnimals((current) => current.map((entry) => (entry.state === "entering" ? { ...entry, state: "present" } : entry)));
    }, 260);
    const leaveTimer = window.setTimeout(() => {
      setStagedAnimals((current) => current.filter((entry) => entry.state !== "leaving"));
    }, 7600);
    return () => {
      window.clearTimeout(enterTimer);
      window.clearTimeout(leaveTimer);
    };
  }, [targetAnimalIdsKey]);

  useEffect(() => {
    targetAnimals.forEach((target) => {
      previousTargetX.current[target.animal.id] = target.x;
    });
  }, [targetAnimals]);

  return (
    <section
      className={["forest-scene", crisis ? "crisis" : ""].join(" ")}
      onClick={() => {
        onAnimalSelect(undefined);
        setOpenClusterId(undefined);
        setBoardOpen(false);
      }}
    >
      <div className="forest-sky">
        <div className="pixel-cloud one" />
        <div className="pixel-cloud two" />
      </div>
      <div className="forest-ground">
        <div className="far-tree-line" />
        <div className="tree t1" />
        <div className="tree t2" />
        <div className="tree t3" />
        <div className="forest-clearing" />
        <div className="forest-path" />
        <div className="bush b1" />
        <div className="bush b2" />
        <div className="bush b3" />
        {autoBuzzNote && <div className="auto-buzz-note">{autoBuzzNote}</div>}
        <AnnouncementBoard headline={headline} result={result} aiNote={aiNote} onOpen={() => setBoardOpen(true)} />
        {stagedAnimals.map((stage) => {
          const target = targetAnimalMap.get(stage.id);
          const animal = target?.animal ?? animals[stage.id];
          if (!animal) return null;
          const edge = edgePosition(stage.edge, animal.id);
          const x = stage.state === "present" && target ? target.x : edge.x;
          const y = stage.state === "present" && target ? target.y : edge.y;
          const previousX = previousTargetX.current[animal.id] ?? (stage.edge === "left" ? -8 : stage.edge === "right" ? 108 : x);
          const facing =
            stage.state === "entering"
              ? stage.edge === "left" || stage.edge === "bottom"
                ? "right"
                : "left"
              : stage.state === "leaving"
                ? stage.edge === "right"
                  ? "right"
                  : "left"
                : x >= previousX
                  ? "right"
                  : "left";
          const reaction = target?.reaction;
          const active = target?.active ?? false;
          const gatherIndex = target?.gatherIndex ?? -1;
          const crisisDim = target?.crisisDim ?? false;
          const showBubble = stage.state === "present" && !!reaction && selectedAnimalId === animal.id;
          return (
            <AnimalSprite
              key={animal.id}
              animal={animal}
              x={x}
              y={y}
              reaction={reaction}
              active={active}
              helper={selectedHelperIds.includes(animal.id)}
              helperTriggered={helperTriggeredIds.includes(animal.id)}
              selected={selectedAnimalId === animal.id}
              dim={crisisDim}
              motionState={stage.state}
              facing={facing}
              showBubble={showBubble}
              onClick={onAnimalSelect}
              onBubbleClick={(animalId) => {
                const cluster = result?.discussionClusters?.find((item) => item.animals.includes(animalId));
                if (cluster) setOpenClusterId(cluster.clusterId);
              }}
            />
          );
        })}
        {result?.discussionClusters?.map((cluster, index) => {
          const position = gatherPosition(index, cluster.kind);
          const open = openClusterId === cluster.clusterId;
          return (
            <div
              key={cluster.clusterId}
              className={`discussion-cluster ${cluster.kind} ${open ? "open" : ""}`}
              style={{ left: `${position.x}%`, top: `${Math.max(36, position.y - 11)}%` }}
              onClick={(event) => {
                event.stopPropagation();
                setOpenClusterId(open ? undefined : cluster.clusterId);
              }}
            >
              <button type="button" className="cluster-dot" aria-label={`查看${cluster.label}`}>
                {cluster.label === "查证中" ? "✓" : "..."}
              </button>
            </div>
          );
        })}
        {openCluster && (
          <div className="cluster-popover discussion-modal" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="discussion-modal-close" onClick={() => setOpenClusterId(undefined)}>
              关闭
            </button>
            <strong>{openCluster.comments.map((comment) => comment.displayName).join("、")}正在讨论</strong>
            {openCluster.comments.map((comment) => (
              <p key={`${openCluster.clusterId}-${comment.animalId}`}>
                <b>{comment.displayName}：</b>
                {comment.text}
              </p>
            ))}
            {openCluster.rumorMutation && <p className="rumor-note">信息发生了变形：{openCluster.rumorMutation.newRumor}</p>}
            <small>小提示：{openCluster.educationalInsight}</small>
          </div>
        )}
        {boardOpen && headline && (
          <div className="board-modal" onClick={(event) => event.stopPropagation()}>
            <button className="board-modal-close" type="button" onClick={() => setBoardOpen(false)}>
              关闭
            </button>
            <p className="eyebrow">公告板详情</p>
            <h2>{headline.forestHeadline}</h2>
            <div className="board-modal-grid">
              <section>
                <strong>官方公告</strong>
                <p>{headline.officialSummary ?? headline.forestHeadline}</p>
                <small>{headline.tags.join(" · ")}</small>
              </section>
              <section>
                <strong>森林理解</strong>
                <p>{result?.publicInterpretation ?? "公告栏前刚安静下来，大家还在看原文。"}</p>
              </section>
              {(rumorVariants.length || result?.rumor) && (
                <section className="modal-rumor">
                  <strong>未确认传闻</strong>
                  {(rumorVariants.length ? rumorVariants : [result?.rumor]).filter(Boolean).map((rumor, index) => (
                    <p key={`${rumor}-${index}`}>{index + 1}. {rumor}</p>
                  ))}
                </section>
              )}
            </div>
            {result?.discussionClusters?.length ? (
              <div className="board-modal-clusters">
                <strong>正在分成几组讨论</strong>
                {result.discussionClusters.map((cluster) => (
                  <button
                    type="button"
                    key={cluster.clusterId}
                    className={`board-modal-cluster ${cluster.kind}`}
                    onClick={() => setOpenClusterId(cluster.clusterId)}
                  >
                    <span>{cluster.label}</span>
                    <small>{cluster.comments.map((comment) => comment.displayName).join("、")}</small>
                  </button>
                ))}
              </div>
            ) : null}
            <div className="board-modal-comments">
              {(result?.discussion?.comments ?? []).map((comment) => (
                <p key={`${comment.animalId}-${comment.text}`}>
                  <b>{comment.displayName}：</b>
                  {comment.text}
                </p>
              ))}
              {!result?.discussion?.comments?.length && <p>树下有些小声议论，还没有谁站出来说完整。</p>}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
