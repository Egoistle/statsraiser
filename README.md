# Stats raiser

An inheritance-based, roguelike stats raiser set in Japan. Raise a child from
birth to their university entrance result, then that child becomes the parent
of the next run. Built with TypeScript, React and Vite.

Play it: https://egoistle.github.io/statsraiser/ (after the first deploy).

## Run it on your computer

1. Install [Node.js](https://nodejs.org/) (the LTS version).
2. Open a terminal in this folder and run `npm install` once.
3. Run `npm run dev` and open the link it prints (usually http://localhost:5173/statsraiser/).
   The page reloads by itself when you save a file.

Other commands:

| Command | What it does |
| --- | --- |
| `npm test` | Runs the rule tests in `src/game/*.test.ts` |
| `npm run lint` | Checks the code for common mistakes |
| `npm run build` | Makes the production site in `dist/` |

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/game/types.ts` | The data model: `Stats`, `TalentCaps`, `Meters`, `Turn`, `Activity`, `CalendarEvent`, `Character`, `Run`, `Family` (names match the design doc) |
| `src/game/rules.ts` | Game rules as plain functions (growth rule, early childhood, Passion pick) |
| `src/game/stats.ts` | Stat ids, labels and groups |
| `src/data/*.json` | Balance numbers: activities, early activities, events, names. Edit these to tune the game |
| `src/components/` | The screens (birth, early years, Passion pick, stats panel) |

## What works so far

- Birth screen: pick gender and name, or press Random.
- Early childhood, ages 0 to 5: pick 2 activities a year, random baby events, early sparks.
- Passion pick at age 6 from the top three.
- School years are next.

## Deploying

Every push to `main` builds and publishes the site with GitHub Actions
(`.github/workflows/deploy.yml`). One-time setup: in the repo go to
**Settings > Pages > Build and deployment > Source** and choose **GitHub Actions**.
