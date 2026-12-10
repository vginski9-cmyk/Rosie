# Working on Rosie

Rosie plans workforce-aligned programs for North Carolina community colleges. It runs from the North Star goal (workers a
year) through program design and the enrollment funnel down to dated sections, clinical seats, staff and students. See
`README.md` for the product and `docs/PRD.md` for the roadmap.

## Stack
- Next.js 14 (app router, server actions) and Prisma.
- SQLite locally (`.env`: `DATABASE_URL="file:./dev.db"`). Postgres (Neon) on Vercel with `ROSIE_DB=postgres` (`docs/DEPLOY.md`).
- The schema is applied with `prisma db push`: changes are additive only, and there is no migrations folder.
- The seed builds every college's data from `prisma/seed*.ts`, `prisma/templates/` and `prisma/seed-data/`.

## The dev loop
```
npx tsc --noEmit -p tsconfig.json                         # types
npx vitest run                                            # tests (870 at the last run)
npm run db:reset                                          # rebuild and reseed the local database (~6 min)
npx tsx scripts/audit-accuracy.ts [college]               # accuracy audit: 0 errors is the bar (77 warnings; the 2026-12-10 entry notes one not yet traced)
rm -rf .next && npx next build                            # production build
SITE_PASSWORD=<your-password> npx next start -p 3133      # local server; the login uses SITE_PASSWORD
```
Run the audit after every reseed. A new warning is fine only when the audit addendum explains it.

## Conventions
- **Commits** start with `phase-14:` and say what changed in plain words. Never put an AI model's name in code, commits or docs.
- **Finished work goes live.** The owner asked (2026-12-01) that changes push through without a pull request. Vercel
  deploys production from the repository's default branch on every push. When a change passes types, tests and the
  build, commit it and push it to the default branch as well as the session's own branch (fast-forward only: fetch
  first, and merge rather than force if the default branch has moved). Then check that the Vercel deploy succeeded.
- **Tests with every change.** Pure logic goes in `src/lib/` with a test in `test/`.
- **Missing is not zero.** Record a college's or the owner's figure with its source and date. Label the model's own
  inferences as inferred, on the record and in the audit doc. Never fill a gap with a made-up number.
- **An addendum for every change** in `docs/metrics-audit.md`: what the owner asked or said, the rule built, what is the
  college's and what is the model's, the audit result, and follow-ups left undone. This file is the project's history.
- **The glossary is generated.** Edit `src/lib/glossary.ts`, then run `npm run glossary`. Never edit `docs/glossary.md` by hand.
- **Plain-language UI.** One term per concept, as the glossary defines it.
- **The owner decides scope.** Ask when two readings lead to different work. Otherwise build the whole thing and state the assumptions.

## Where things are
- `docs/metrics-audit.md`: every change, dated, with its reasoning. Read the latest entries first.
- `docs/DATA_MODEL.md`: the entities, including "Cohort joins (shared sections)".
- `docs/DEPLOY.md`: the Vercel and Neon setup, environment variables and the build script.
- `src/lib/queries.ts`: page data. `src/lib/actions.ts`: server actions. `src/lib/capacitymodel.ts`: the capacity engine.
- `src/lib/cohortjoin.ts`: shared sections, where one offering joins another's sections. Every reader of sections goes through it.
- `scripts/audit-accuracy.ts`: the independent recomputation of every clinical total.

## Known limits
- College websites are blocked from cloud sessions, and so are their catalogs and PDFs. Web search works. Record what a
  search result says and where it came from, and flag anything not read from the source.

## Open follow-ups
The 2026-11-19 shared-sections entry in `docs/metrics-audit.md` lists them:
- The design and structure pages show a joining offering's shared courses without marking them.
- The rotation export, the student-assignment and staffing headcounts, and the instructor seeding's peaks read a joining
  offering as its own class.
- The goal page has no note that a joining class's seats sit in the host's sections.
