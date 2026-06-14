# Forest Trending / 森林热搜

A playable pixel-art social simulation prototype. The player is a Shiba Inu platform moderator managing the forest trending board.

## Run

```bash
npm install
npm run dev
```

The Vite app runs on `http://localhost:5174`. A tiny local AI proxy runs on `http://localhost:8789`.

## AI

The game is fully playable with local rule-based agents. If NewAPI env vars are present, the proxy adds short AI text for objectives, reactions, and day summaries.

The proxy reads `Trending/.env` first, then falls back to the parent repo `.env`.

Do not put API keys in frontend code.

## Structure

- `src/data/animals.ts`: 21 animal agents and sprite mapping.
- `src/data/mockHeadlines.ts`: 40 safe simulated headline templates.
- `src/simulation/newsAdapter.ts`: future real-news safety adapter.
- `src/simulation/agentEngine.ts`: local agent reaction simulation.
- `src/simulation/progressionEngine.ts`: daily goals, AP, helper skills, ratings, rewards, achievements, consequence chains.
- `src/simulation/llmAdapter.ts`: optional AI text bridge.
- `src/components/*`: UI components.

## Safety

Mock headlines avoid real politics, countries, war, mass harm, real-person scandals, and traumatic news. Future real news must be filtered and abstracted in `newsAdapter.ts` before it appears in the forest.
