# Template builder: a Claude Project for building Rosie templates

Education staff — a K-12 CTE director, a community college coordinator, a university chair, another training
provider — describe their program to Claude and get back a **review page**: one clean web page with a card per
course and every session on it as a row — when, where, and who is with each group. Weeks that run the same way fold
into one row so the sessions that differ stand out. They change any session by clicking it, answer the few open
questions, tick each course, and press **Download for Rosie**.

## Set up the Project (once)

1. In Claude, create a Project (for example "Rosie template builder").
2. Open `project-instructions.md` and paste everything below its line into the Project's instructions.
3. Add these files to the Project's knowledge:
   - `review-page.html` — the page itself; Claude fills in its data block and nothing else
   - `rosie-template-format.md` — the data block's fields, how Rosie uses the figures, common patterns
   - `worked-example.md` — one course from a messy message to the page
4. Share the Project with the people who will use it.

## What a person does

1. Opens a chat in the Project, says what program it is and uploads what they have.
2. Answers Claude's questions, a few at a time.
3. Reads the review page. On **Sessions**: types session titles into the rows, clicks a row to change it (one week,
   or a run of weeks that are the same), answers the yellow questions, ticks **Looks right?** on each course. On
   **Calendar**: sees the whole term week by week, with dates. On **Workload policy**: checks the provider's
   workload rules, logged on their own.
4. Presses **Save my changes** to keep a copy of the page, and **Download for Rosie** when it is right.
5. In Rosie: creates or opens the program, and on **Design & sequence** drops the downloaded file on "Already have
   this in a spreadsheet? Drop it here." (or pastes the copied text). Rosie previews it and imports it.

The page also works on its own, opened from a saved file in any browser, with no Claude and no internet.

## What Rosie reads, and what it does not yet

The page's download is tab-separated text in the columns Rosie's importer recognizes. `test/templatebuilder.test.ts`
runs the page's own arithmetic and reads its output back through the importer: every column but **End time** is
read, and nothing is skipped.

Not carried by the import, and entered by hand in Rosie: the program's name, type and credential (when creating
it), the class size, the full-time teaching load and each term's weeks. A session's end time and the other groups'
times are not read. Course credits and the person's answers to questions stay on the page. The workload policy
has its own download; Rosie does not import it, so its lines are entered on Rosie's workload settings by hand. Each
session row does carry the credit the policy gives it. Session dates are shown on the page only: Rosie dates
sessions itself from the college calendar.

## Keeping the kit and Rosie in step

When the importer learns a column or changes a rule, update the page and `rosie-template-format.md`, run the test,
and replace the files in the Project's knowledge. The Project does not see the repository; it only knows the files
uploaded to it.
