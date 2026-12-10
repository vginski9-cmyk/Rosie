# Worked example: from a messy answer to the review page

An invented course, to show the steps. `review-page.html` carries the same invented program as its starting data.

## 1. What the coordinator sent

> HSC 101 — 40 students. Class Mondays 9-1150, one room, one instructor. Lab weeks 1-7 Tuesdays 0900-1200 2 groups
> and 1300-1600 2 groups, 10 students each, 1 instructor per group, two lab assistants. Clinical weeks 8-13 Tuesdays
> 0630-1430 at the nursing home, 5 groups of 8. Each group does one sim (3 hrs, 2 instructors + a tech) instead of
> a clinical day. Full-time faculty teach 16 hours a week.

## 2. The data you write

```json
{ "code": "HSC 101", "title": "Foundations of Patient Care", "credits": 6, "confirmed": false,
  "meetings": [
    { "type": "Class", "weeks": "1-15", "day": "Mon", "start": "09:00", "end": "11:50", "groupSize": 40, "instructors": 1,
      "location": "Classroom", "note": "One room, one instructor. Source: coordinator's message, 3 March." },
    { "type": "Lab", "weeks": "1-7", "day": "Tue", "start": "09:00", "end": "12:00", "groupSize": 10, "instructors": 1, "assistants": 0.5,
      "location": "Skills lab", "note": "Two groups 9:00–12:00 and two 1:00–4:00. Two lab assistants shared across the four groups. Source: coordinator's message, 3 March." },
    { "type": "Lab", "label": "Simulation", "weeks": "8", "day": "Tue", "start": "08:00", "end": "11:00", "groupSize": 8, "instructors": 2, "assistants": 1,
      "location": "Simulation lab", "note": "Each group does this once, in place of one clinical day; the groups rotate through it across weeks 8–13. Source: coordinator's message, 3 March." },
    { "type": "Clinical", "weeks": "8-13", "day": "Tue", "start": "06:30", "end": "14:30", "groupSize": 8, "instructors": 1,
      "location": "Clinical site", "settings": ["Long-Term Care"], "supervision": "Instructor-led", "note": "At the nursing home. Source: coordinator's message, 3 March." } ],
  "questions": [
    { "ask": "The simulation is shown once, in week 8. Which group goes in which week?", "why": "It spreads the simulation lab's use across weeks 8–13 instead of one week.", "answer": "" },
    { "ask": "Does class run all 15 weeks, including the weeks with clinical days? We assumed every week.", "why": "The message gives weeks for lab and clinical but not for class.", "answer": "" } ] }
```

With `"classSize": 40` at the top and the load in the policy list:
`"workload": [ { "who": "Full-time instructor", "role": "instructor", "appliesTo": "All", "teachingHours": 16, "workWeek": 40, "source": "Coordinator's message, 3 March: full-time faculty teach 16 hours a week." } ]`.

## 3. What the person sees

A card for HSC 101 with three blocks, each row a session or a run of weeks that are the same:

| | When | Where | Who is with each group |
|---|---|---|---|
| **Class** · Weeks 1–15 | Monday 9:00–11:50 | Classroom | ● 1 instructor · one group of up to 40 |
| **Lab** · Weeks 1–7 | Tuesday 9:00–12:00 | Skills lab | ● 1 instructor · ◐ 0.5 assistants · 4 groups of up to 10 |
| **Lab** · Week 8 | Tuesday 8:00–11:00 | Simulation · Simulation lab | ●● 2 instructors · ● 1 assistant · 5 groups of up to 8 |
| **Clinical** · Weeks 8–13 | Tuesday 6:30–2:30 | Long-Term Care | ● 1 instructor · 5 groups of up to 8 |

then the two yellow questions and a **Looks right?** button. **Every session** at the top unfolds each run into its
weeks; clicking week 7 of the lab and adding an instructor puts week 7 on its own row.

## What to notice

- Four lines describe 29 sessions, and every one of them can be opened and changed on its own.
- A week that differs gets its own line. Had the message said "two instructors on check-off day in week 7", the lab
  would be two lines: weeks "1-6" with one instructor and week "7" with two.
- The lab's four groups are **one line with a group size of 10**. The page works out four groups from 40 students.
- Two lab assistants across four groups is **0.5 with each group**, so the total comes out at two people.
- The simulation is **a Lab line**, because it is on campus, in one week, because each student does it once.
- Two things were read into the message and both became questions: the simulation's weeks and the class's weeks.
  "Nursing home" became the setting *Long-Term Care* without a question, because that is what the words mean. The
  message names no unit or floor, so `unit` is left out, and no other setting that would do, so the list has one.
- The page counts the shifts: 15 for class, 33 for lab (four groups for seven weeks, five for the simulation) and
  30 clinical shifts to place in long-term care.
- Nothing was rounded to the catalog's hours. The class is 2.83 hours because that is 9:00 to 11:50.
- No workload credit is written on any session: the policy's 40 ÷ 16 = 2.5 applies to all of them. The message
  does not name what each meeting covers, so there are no `titles`; the person can type them into the rows.
