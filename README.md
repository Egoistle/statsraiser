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
| `src/game/university.ts` | After high school: university applications and acceptance chances, results, the ronin year, careers and income |
| `src/game/marriage.ts` | The marriage picker: random candidates, "Looking for" traits, the yes chance, arranged marriage |
| `src/game/inheritance.ts` | Passing on: run score, reputation, Talent caps and traits for the next child, heirloom picks, family tree records |
| `src/game/heirlooms.ts` | Heirloom finds, rarities and the picks-per-generation table |
| `src/game/stats.ts` | Stat ids, labels and groups |
| `src/data/*.json` | Balance numbers: activities, clubs, traits, income classes, events, minigame questions, universities and majors, careers, heirlooms, and `balance.json` for the tuning knobs. Edit these to tune the game |
| `src/components/` | The screens (birth, early years, Passion pick, planner, events, tests, year end, university, career, marriage, next generation, family tree, stats panel) |
| `src/components/minigames/` | The test and club minigames |

## What works so far

- Birth screen: pick gender and name, or press Random.
- Early childhood, ages 0 to 5: pick 2 activities a year, random baby events, early sparks.
- Passion pick at age 6 from the top three.
- School years: elementary (one turn per term), middle and high school (one turn per month, August split in two).
  Plan 4 weeks × 3 slots, with Energy, Stress, burnout scars, allowance, juku your parents pay for, clubs,
  calendar and random events, tests with optional minigames, class rank, the high school entrance exam,
  and a trait pick every March.
- After high school: apply to 3 university and major pairs with a shown chance, then enroll, take one
  ronin year (a year at a yobiko and a Common Test retake), or go the vocational route.
- Careers from the major (or by stat on the vocational route) set the next child's household income.
- Marriage picker: propose to one of 4 candidates; a no means an arranged marriage. Same-sex couples adopt.
- Next generation: Talent caps mix from both parents, traits and heirlooms carry down, family reputation
  pays for extra heirloom picks, and a family tree records every generation.
- The run and the family line are saved in your browser, so a refresh doesn't lose them.
- Not built yet: friends, rival and romance storylines (the marriage picker only shows random people for now),
  Legacy point unlocks, juku tiers and the chuju exam.

## Deploying

Every push to `main` builds and publishes the site with GitHub Actions
(`.github/workflows/deploy.yml`). One-time setup: in the repo go to
**Settings > Pages > Build and deployment > Source** and choose **GitHub Actions**.
