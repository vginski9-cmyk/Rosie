# Worked example: from a messy answer to a clean review and its rows

An invented course, to show the three steps. `sample-review-workbook.xlsx` is a whole workbook for the same invented program.

## 1. What the coordinator sent

> HSC 101 — 40 students. Class Mondays 9-1150, one room, one instructor. Lab weeks 1-7 Tuesdays 0900-1200 2 groups
> and 1300-1600 2 groups, 10 students each, 1 instructor per group, two lab assistants. Clinical weeks 8-13 Tuesdays
> 0630-1430 at the nursing home, 5 groups of 8. Each group does one sim (3 hrs, 2 instructors + a tech) instead of
> a clinical day. Full-time faculty teach 16 hours a week.

## 2. What the reviewer sees

**HSC 101 Foundations of Patient Care**

- **Class.** Mondays 9:00–11:50 for 15 weeks. One group of 40, one instructor.
- **Lab.** Tuesdays, weeks 1–7, three hours. Four groups of 10 (two in the morning, two in the afternoon), one
  instructor a group, two lab assistants shared across the four groups.
- **Clinical.** Tuesdays, weeks 8–13, 6:30–2:30 at a long-term care site. Five groups of 8, one instructor a group.
  Each group does one three-hour simulation on campus instead of one clinical day.
- **Hours a student gets.** Class 42.45, lab 24 (21 in the skills lab and the 3-hour simulation), clinical 48.
- **Workload credit.** 2.5 hours for each teaching hour (40 ÷ 16).

**Please confirm**

1. The simulation is shown once, in week 8. Which group goes in which week? *It spreads the simulation lab's use
   across weeks 8–13 instead of one week.*
2. Does class run all 15 weeks, including the weeks with clinical days? *The message gives weeks for lab and
   clinical but not for class; we assumed every week.*

Two things were read into the message and both are on the list: the simulation's week, and the class's weeks. The
"nursing home" became the setting *Long-Term Care* without a question, because that is what the words mean. "40
students" in five clinical groups of 8 and four lab groups of 10 adds up, so nothing is flagged there.

## 3. The rows behind it

| Term | Course code | Session type | Session number | Week | Day | Start time | End time | Length (hours) | Max students | Faculty | Faculty policy | Support staff | Rotation type | Clinical mode |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | HSC 101 | Class | 1 | 1 | Mon | 09:00 | 11:50 | 2.83 | 40 | 1 | 2.5 | 0 | | |
| … | | Class | 2–15 | 2–15 | Mon | 09:00 | 11:50 | 2.83 | 40 | 1 | 2.5 | 0 | | |
| 1 | HSC 101 | Lab | 1 | 1 | Tue | 09:00 | 12:00 | 3 | 10 | 1 | 2.5 | 0.5 | | |
| … | | Lab | 2–7 | 2–7 | Tue | 09:00 | 12:00 | 3 | 10 | 1 | 2.5 | 0.5 | | |
| 1 | HSC 101 | Lab (Simulation) | 8 | 8 | Tue | 08:00 | 11:00 | 3 | 8 | 2 | 2.5 | 1 | | |
| 1 | HSC 101 | Clinical | 1 | 8 | Tue | 06:30 | 14:30 | 8 | 8 | 1 | 2.5 | 0 | Long-Term Care | Instructor-led |
| … | | Clinical | 2–6 | 9–13 | Tue | 06:30 | 14:30 | 8 | 8 | 1 | 2.5 | 0 | Long-Term Care | Instructor-led |

(The real sheet writes every row out; the "…" rows here stand for the repeats.)

What to notice:

- The lab's four groups are **one row a week with a maximum of 10**. Rosie turns 40 students into four groups. The
  afternoon groups' times are in the Notes.
- Two lab assistants across four groups is **0.5 a group**, so the total comes out at two people.
- The simulation is **one Lab row**: each student does it once. It is a Lab row because it is on campus.
- Nothing was rounded to the catalog's hours. The class is 2.83 hours because that is 9:00 to 11:50.
