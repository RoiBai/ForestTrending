import type { AgentDiscussionResult, DailyHeadline, DiscussionCluster } from "../types";
import { createRumorMutation } from "./rumorMutationEngine";

export function createDiscussionClusters(discussion: AgentDiscussionResult, headline?: DailyHeadline): DiscussionCluster[] {
  const comments = discussion.comments;
  const gossip = comments.filter((comment) => ["amplify", "exploit", "panic", "misunderstand"].includes(comment.stance));
  const fact = comments.filter((comment) => ["doubt", "fact_check"].includes(comment.stance));
  const support = comments.filter((comment) => ["calm", "protect"].includes(comment.stance));
  const used = new Set<string>();
  const usedRumors = new Set<string>();
  const clusters: DiscussionCluster[] = [];

  const push = (kind: DiscussionCluster["kind"], label: string, picked: typeof comments) => {
    const unique = picked.filter((comment) => !used.has(comment.animalId)).slice(0, 4);
    if (unique.length < 2) return;
    unique.forEach((comment) => used.add(comment.animalId));
    let clusterRumor =
      headline && kind !== "fact_check" && kind !== "support"
        ? createRumorMutation(headline, unique, discussion.rumorMutation?.newRumor, clusters.length)
        : undefined;
    for (let salt = 1; clusterRumor && usedRumors.has(clusterRumor.newRumor) && salt < 5; salt += 1) {
      clusterRumor = createRumorMutation(headline as DailyHeadline, unique, discussion.rumorMutation?.newRumor, clusters.length + salt);
    }
    if (clusterRumor) usedRumors.add(clusterRumor.newRumor);
    clusters.push({
      ...discussion,
      clusterId: `${discussion.clusterId}-${kind}`,
      kind,
      label: clusterRumor ? "传闻变形中" : label,
      animals: unique.map((comment) => comment.animalId),
      comments: unique,
      rumorMutation: clusterRumor
    });
  };

  push("gossip", discussion.rumorMutation ? "传闻变形中" : "小声议论", gossip);
  push("fact_check", "查证中", fact);
  push("support", "安抚中", support);
  push(
    "crowd",
    "正在讨论",
    comments.filter((comment) => !used.has(comment.animalId))
  );

  if (clusters.length) return clusters;
  return [
    {
      ...discussion,
      kind: "crowd",
      label: discussion.rumorMutation ? "传闻变形中" : "正在讨论",
      rumorMutation: headline ? createRumorMutation(headline, comments, discussion.rumorMutation?.newRumor, 0) : discussion.rumorMutation
    }
  ];
}
