import type { AnimalProfile, RelationshipEvent, RelationshipSignal } from "../types";

export function clamp(value: number, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function clampRelationship(value: number) {
  return Math.max(-100, Math.min(100, Math.round(value)));
}

export function addMemory(animal: AnimalProfile, memory: string): AnimalProfile {
  const memories = [memory, ...animal.memories.filter((item) => item !== memory)].slice(0, 5);
  return { ...animal, memories };
}

export function adjustRelationship(
  animals: Record<string, AnimalProfile>,
  sourceAnimalId: string,
  targetAnimalId: string,
  delta: number,
  signal: RelationshipSignal,
  text: string
) {
  const source = animals[sourceAnimalId];
  const target = animals[targetAnimalId];
  if (!source || !target || sourceAnimalId === targetAnimalId) {
    return undefined;
  }

  const current = source.relationships[targetAnimalId] ?? 0;
  source.relationships = {
    ...source.relationships,
    [targetAnimalId]: clampRelationship(current + delta)
  };
  source.memories = addMemory(source, text).memories;

  const reverse = target.relationships[sourceAnimalId] ?? 0;
  target.relationships = {
    ...target.relationships,
    [sourceAnimalId]: clampRelationship(reverse + Math.round(delta * 0.45))
  };

  return {
    sourceAnimalId,
    targetAnimalId,
    delta,
    signal,
    text
  } satisfies RelationshipEvent;
}

export function averageRelationship(animal: AnimalProfile) {
  const values = Object.values(animal.relationships);
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}
