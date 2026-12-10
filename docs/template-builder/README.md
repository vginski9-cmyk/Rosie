# Template builder: a Claude Project for building Rosie templates

Education staff — a K-12 CTE director, a community college coordinator, a university chair, another training
provider — describe their program to Claude and get back a **review workbook**: a clean copy they can read, correct
and sign off, whose last sheet is the session-by-session data Rosie imports.

## Set up the Project (once)

1. In Claude, create a Project (for example "Rosie template builder").
2. Open `project-instructions.md` and paste everything below its line into the Project's instructions.
3. Add these files to the Project's knowledge:
   - `rosie-template-format.md` — every column, what a usable answer looks like, how Rosie uses it
   - `review-workbook-layout.md` — the six sheets and the checks before handing over
   - `worked-example.md` — one course from a messy message to clean review to rows
   - `sample-review-workbook.xlsx` — a filled-in workbook for an invented program
4. Share the Project with the people who will use it.

## What a person does

1. Opens a chat in the Project, says what program it is and uploads what they have.
2. Answers Claude's questions, a few at a time.
3. Reads the review copy on screen, changes what is wrong by saying so, and answers the *Please confirm* list.
4. Downloads the workbook.
5. In Rosie: creates or opens the program, and on **Design & sequence** drops the workbook on "Already have this in
   a spreadsheet? Drop it here." Rosie picks the *Sessions* sheet, previews it and imports it.

## What Rosie reads, and what it does not yet

Rosie's importer reads the *Sessions* sheet: every column in `rosie-template-format.md` except **End time**.
`test/templatebuilder.test.ts` holds the kit to the importer — the documented headers are recognized, and the sample
workbook reads back with nothing skipped.

Not carried by the import, and entered by hand in Rosie from the *Program* sheet: the program's name, type and
credential (when creating it), the class size, the full-time teaching load, and each term's weeks. A session's end
time and the other groups' times stay in the Notes. Course credits and descriptions are not imported.

## Keeping the kit and Rosie in step

When the importer learns a column or changes a rule, update `rosie-template-format.md`, rebuild the sample
(`node scripts/build-template-builder-sample.mjs`), run the test, and replace the files in the Project's knowledge.
The Project does not see the repository; it only knows the files uploaded to it.
