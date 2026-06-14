export type TopicCategory =
  | "resource_distribution"
  | "platform_governance"
  | "celebrity_controversy"
  | "technology_anxiety"
  | "consumption_trend"
  | "group_panic"
  | "infrastructure_issue"
  | "community_fairness";

export type EmotionalTone = "anxious" | "angry" | "curious" | "playful" | "protective" | "skeptical" | "hopeful";

export type ConflictType =
  | "resource"
  | "visibility"
  | "reputation"
  | "labor"
  | "status"
  | "safety"
  | "access"
  | "fairness";

export type Stance =
  | "believe"
  | "doubt"
  | "amplify"
  | "calm"
  | "panic"
  | "exploit"
  | "protect"
  | "ignore"
  | "fact_check"
  | "misunderstand"
  | "observe";

export type AnimalBehaviorState =
  | "wandering"
  | "pausing"
  | "observing"
  | "walking_to_board"
  | "discussing"
  | "whispering"
  | "fact_checking"
  | "protecting"
  | "leaving"
  | "avoiding_crowd";

export type ModerationActionId =
  | "promote"
  | "suppress"
  | "flag_suspicious"
  | "fact_check"
  | "request_response"
  | "close_comments"
  | "protect_animal"
  | "recommend_relevant"
  | "delay_publish"
  | "let_spread";

export type RelationshipSignal = "heart" | "crack" | "question" | "shield" | "fire";

export type DayPhase = "morning" | "noon" | "evening";

export type DailyObjectiveId =
  | "panic_below_60"
  | "credibility_above_50"
  | "resolve_high_rumor"
  | "protect_vulnerable"
  | "prevent_mutation"
  | "use_fact_check"
  | "no_close_comments"
  | "increase_solidarity";

export type RewardType = "trust_star" | "shiba_badge" | "skill_upgrade" | "decoration" | "achievement_card" | "headline_category" | "memory_fragment";

export type ForestMetrics = {
  trust: number;
  panic: number;
  solidarity: number;
  gossip: number;
  polarization: number;
  platformCredibility: number;
  attentionHeat: number;
  moderationPressure: number;
};

export type SourceNews = {
  originalTitle: string;
  sourceName?: string;
  publishedAt?: string;
  url?: string;
  region?: string;
  category?: string;
  demoMode?: boolean;
};

export type DailyForestSignal = {
  mode: "real" | "demo";
  city: string;
  country: string;
  temperatureC: number;
  condition: string;
  weatherIcon: string;
  weatherEffect: string;
  safeNewsContext: string[];
  forestAtmosphere: string;
  fetchedCount: number;
  filteredCount: number;
  generatedCount: number;
};

export type AnimalProfile = {
  id: string;
  displayName: string;
  species: string;
  spriteKey: string;
  personalityTags: string[];
  mood: number;
  trustInPlatform: number;
  influence: number;
  anxiety: number;
  gossipTendency: number;
  skepticism: number;
  empathy: number;
  riskTolerance: number;
  reactionSpeed: number;
  preferredTopics: TopicCategory[];
  avoidedTopics: TopicCategory[];
  relationships: Record<string, number>;
  memories: string[];
  currentBelief?: string;
  currentBehavior?: AnimalBehaviorState;
  currentStance?: Stance;
  recentComment?: string;
};

export type HeadlineTemplate = {
  id: string;
  category: TopicCategory;
  realLikeHeadline: string;
  forestHeadline: string;
  officialSummary?: string;
  affectedAnimalIds: string[];
  emotionalTone: EmotionalTone;
  conflictType: ConflictType;
  rumorPotential: number;
  panicPotential: number;
  cooperationPotential: number;
  tags: string[];
  sourceNews?: SourceNews;
  adaptationNote?: string;
  educationalAngle?: string;
};

export type DailyHeadline = HeadlineTemplate & {
  rank: number;
  heatScore: number;
  seed: number;
};

export type ForestEvent = DailyHeadline & {
  boardTitle: string;
  translatedContext: string;
};

export type AnimalReaction = {
  animalId: string;
  stance: Stance;
  bubbleText: string;
  icon?: string;
  moodDelta: number;
  trustDelta: number;
  targetAnimalId?: string;
};

export type AgentComment = {
  animalId: string;
  displayName: string;
  stance: Stance;
  text: string;
  beliefVersion: string;
  emotion: string;
};

export type RumorMutation = {
  newRumor: string;
  causedByAnimalId: string;
  distortionType: "exaggeration" | "misattribution" | "fear" | "status_game" | "missing_context";
};

export type AgentDiscussionResult = {
  clusterId: string;
  animals: string[];
  publicSummary: string;
  comments: AgentComment[];
  rumorMutation?: RumorMutation;
  metricChanges: Partial<ForestMetrics>;
  relationshipChanges: RelationshipEvent[];
  educationalInsight: string;
};

export type DiscussionCluster = AgentDiscussionResult & {
  label: string;
  kind: "gossip" | "fact_check" | "support" | "crowd" | "private";
};

export type RelationshipEvent = {
  sourceAnimalId: string;
  targetAnimalId: string;
  delta: number;
  signal: RelationshipSignal;
  text: string;
};

export type TopicHistoryEntry = {
  headlineId: string;
  forestHeadline: string;
  category: TopicCategory;
  actionId: ModerationActionId;
  actionLabel: string;
  heatScore: number;
  rumor?: string;
  verifiedContext?: string;
  groupBehavior: string;
  biggestReaction: string;
  metricsDelta: Partial<ForestMetrics>;
  reactions: AnimalReaction[];
  relationshipEvents: RelationshipEvent[];
  helperNotes: string[];
  sourceNews?: SourceNews;
  adaptationNote?: string;
  educationalAngle?: string;
  publicInterpretation?: string;
  boardStatus?: string;
  educationalInsight?: string;
  actionFeedback?: string;
  metricExplanations?: string[];
  discussionClusters?: DiscussionCluster[];
};

export type DailyStats = {
  rumorMutations: number;
  protectedAnimals: string[];
  successfulFactChecks: number;
  closeCommentsUsed: number;
  relationshipRepair: number;
  relationshipDamage: number;
  highRumorResolved: number;
  commentsClosedToday: boolean;
  actionsUsed: number;
};

export type DailyObjective = {
  id: DailyObjectiveId;
  title: string;
  description: string;
  completed: boolean;
  failed: boolean;
  progressText: string;
};

export type HelperSkill = {
  animalId: string;
  skillName: string;
  kind: "active" | "passive";
  description: string;
  upgraded: boolean;
};

export type Achievement = {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  dayUnlocked?: number;
};

export type DayReward = {
  type: RewardType;
  label: string;
  description: string;
  amount?: number;
};

export type NewsTransformationStep = {
  label: string;
  text: string;
  actionLabel?: string;
};

export type NewsTransformationChain = {
  headlineId: string;
  originalHeadline: string;
  sourceName?: string;
  demoMode?: boolean;
  forestHeadline: string;
  adaptationNote?: string;
  educationalAngle?: string;
  steps: NewsTransformationStep[];
  finalVersion: string;
  variantCount: number;
};

export type ConsequenceSeed = {
  id: string;
  sourceHeadlineId: string;
  createdDay: number;
  trigger: string;
  severity: number;
  followUpHeadline: HeadlineTemplate;
};

export type GameState = {
  dayNumber: number;
  metrics: ForestMetrics;
  animals: Record<string, AnimalProfile>;
  handledHeadlineIds: string[];
  topicHistory: TopicHistoryEntry[];
  relationshipLog: RelationshipEvent[];
  maxActionPoints: number;
  actionPoints: number;
  selectedHelperIds: string[];
  dailyObjective?: DailyObjective;
  dailyStartMetrics: ForestMetrics;
  dailyStats: DailyStats;
  trustStars: number;
  shibaBadges: number;
  decorations: string[];
  memoryFragments: string[];
  achievements: Achievement[];
  consequenceQueue: ConsequenceSeed[];
  crisis: boolean;
};

export type SimulationResult = {
  event: ForestEvent;
  reactions: AnimalReaction[];
  metricsDelta: Partial<ForestMetrics>;
  rumor?: string;
  verifiedContext?: string;
  groupBehavior: string;
  relationshipEvents: RelationshipEvent[];
  helperNotes?: string[];
  discussion?: AgentDiscussionResult;
  discussionClusters?: DiscussionCluster[];
  publicInterpretation?: string;
  boardStatus?: string;
  actionFeedback?: string;
  metricExplanations?: string[];
  updatedState: GameState;
};

export type DaySummary = {
  dayNumber: number;
  rating: "S" | "A" | "B" | "C" | "D" | "Chaos";
  objective?: DailyObjective;
  topTopics: TopicHistoryEntry[];
  transformationChains: NewsTransformationChain[];
  biggestMisunderstanding: string;
  mostTrustedAnimal: AnimalProfile;
  mostAnxiousAnimal: AnimalProfile;
  relationshipChanges: RelationshipEvent[];
  metrics: ForestMetrics;
  consequences: string[];
  rewards: DayReward[];
  newlyUnlockedAchievements: Achievement[];
  crisis: boolean;
};
