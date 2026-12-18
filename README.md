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
| `src/game/rules.ts` | Shared rules (growth rule, effects, traits) plus early childhood and the Passion pick |
| `src/game/calendar.ts` | Where a run is in the school calendar (terms, months, August halves) and moving to the next turn |
| `src/game/school.ts` | School years: planning a turn, playing it week by week, Energy, Stress, burnout, allowance, juku, clubs, year end |
| `src/game/exams.ts` | Test scores, class rank and the high school entrance exam |
| `src/game/stats.ts` | Stat ids, labels and groups |
| `src/data/*.json` | Balance numbers: activities, clubs, traits, income classes, events, minigame questions, and `balance.json` for the tuning knobs. Edit these to tune the game |
| `src/components/` | The screens (birth, early years, Passion pick, planner, events, tests, year end, stats panel) |
| `src/components/minigames/` | The test and club minigames |

## What works so far

- Birth screen: pick gender and name, or press Random.
- Early childhood, ages 0 to 5: pick 2 activities a year, random baby events, early sparks.
- Passion pick at age 6 from the top three.
- School years: elementary (one turn per term), middle and high school (one turn per month, August split in two).
  Plan 4 weeks × 3 slots, with Energy, Stress, burnout scars, allowance, juku your parents pay for, clubs,
  calendar and random events, tests with optional minigames, class rank, the high school entrance exam,
  and a trait pick every March.
- The run is saved in your browser, so a refresh doesn't lose it.
- University applications, careers and the next generation are next.

## Deploying

Every push to `main` builds and publishes the site with GitHub Actions
(`.github/workflows/deploy.yml`). One-time setup: in the repo go to
**Settings > Pages > Build and deployment > Source** and choose **GitHub Actions**.
