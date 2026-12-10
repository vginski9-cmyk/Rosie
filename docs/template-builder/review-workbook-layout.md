# The review workbook

One Excel file, six sheets, in this order. The first five are for people. The sixth is for Rosie, and is kept
readable anyway. `sample-review-workbook.xlsx` is a filled-in illustration (an invented program) with every sheet.

Name the file `<Provider> - <Program> - Rosie template - <date>.xlsx`.

## 1. Start here
A short page: what this workbook is, who prepared it and when, and how to review it in three steps — read *Courses
at a glance*, answer *Please confirm*, then say what to change. One line on what the colors mean.

## 2. Program
Two columns, label and value: provider, program, credential, program type, class size and its source, the full-time
teaching load and how the workload multiplier follows from it, then one row per term (name, semester, weeks) and the
list of sources with dates.

## 3. Courses at a glance
One row per course, grouped by term. This is the sheet most people will validate, so it must stand on its own.

| Column | Content |
|---|---|
| Term | Term 1 · Fall |
| Course | Code and title |
| Credits | As the provider counts them |
| Class | One plain sentence: day, times, weeks, groups, instructors, delivery |
| Lab | The same, or "none" |
| Clinical or work-based | The same, or "none" |
| Hours a student gets | Class / lab / clinical hours as delivered, from the Sessions sheet |
| Catalog hours | What the catalog or plan of study says, when it says |
| Difference | Delivered minus catalog, with one line of why when it is not zero |
| Is this right? | Empty, for the reviewer: Yes, or what to change |

Write the sentences the way the person talks about the course. No abbreviations they did not use.

## 4. Week by week
One block per term: weeks across the top, courses down the side, and in each cell what happens that week ("Class ·
Lab" / "Class · Clinical (8 h)" / "Online"). It lets a reviewer see at a glance that the lab stops in week 7 and
clinicals start in week 8.

## 5. Please confirm
Every open question and every reading, numbered, most important first.

| Column | Content |
|---|---|
| # | 1, 2, 3 … |
| Course | Which course, or "Program" |
| What we assumed or still need | One sentence, concrete: "The lab is listed as 12 groups of 8, which is 96 places for 80 students. We used 12 groups of up to 7." |
| Why it matters | What changes in the plan if it is wrong: "It decides how many lab instructors are needed." |
| Your answer | Empty, for the reviewer |

If nothing is open, say so in one line. Do not pad the list.

## 6. Sessions
The header row first, exactly the columns in `rosie-template-format.md`, then one row per session, sorted by term,
course, session type and week. Freeze the header row, filter on, columns wide enough to read, Notes wrapped. Shade
alternate courses lightly so a block of rows reads as one course. Put no title row, no totals row and no blank rows
in this sheet: Rosie reads every row under the header as a session.

## Formatting
Plain and calm: one accent color for headings, light yellow for cells the reviewer fills in, light red for open
figures. No merged cells on the Sessions sheet. Numbers as numbers, times as text in 24-hour `HH:MM`.

## Checks before handing it over
- Every session row has a term, course, type, week, length and maximum group size, or the gap is on *Please confirm*.
- Session numbers count up in week order within each course and type.
- Each length equals its start-to-end window, unless the Notes say why not.
- The hours on *Courses at a glance* are the sums of the Sessions rows.
- Every reading flagged in a Notes cell appears on *Please confirm*.
