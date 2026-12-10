# What a Rosie template holds

A template is a program broken into **terms**, terms into **courses**, and courses into **sessions**. A session is
one meeting of one group: a class period, a lab block, a clinical or work-based shift. Rosie reads sessions and
nothing else; everything it calculates comes from them. On the review page a course's sessions are written as a
few **lines** ("every Tuesday, weeks 1–7"); the page expands each line into its sessions.

## The review page's data block

You write this; the page turns it into the cards the person sees and into the rows Rosie reads.

```json
{
  "provider": "…", "program": "…", "credential": "…",
  "classSize": 40, "classSizeSource": "where that number came from",
  "prepared": "Prepared 3 March from the weekly schedule and catalog page",
  "workload": [
    { "who": "Full-time instructor", "role": "instructor", "appliesTo": "All", "teachingHours": 16, "workWeek": 40, "maxHours": 20,
      "source": "Faculty handbook 2026, section 4.2: \"a full load is 16 contact hours in a 40-hour week\"." },
    { "who": "Lab assistant", "role": "assistant", "appliesTo": "All", "credit": 1, "source": "Paid by the hour in the room (coordinator, 3 March)." } ],
  "terms": [ { "name": "Term 1", "semester": "Fall", "weeks": 15, "starts": "2027-08-23", "courses": [ {
    "code": "HSC 101", "title": "Foundations of Patient Care", "credits": 6,
    "catalog": { "Class": 45, "Lab": 21, "Clinical": 48 },
    "confirmed": false,
    "meetings": [ { "type": "Lab", "weeks": "1-7, 9", "day": "Tue", "start": "09:00", "end": "12:00",
                    "titles": { "1": "Hand hygiene and vital signs", "2": "Moving and positioning" },
                    "groupSize": 10, "instructors": 1, "assistants": 0.5, "preceptors": 0,
                    "location": "Skills lab", "delivery": "In-person",
                    "note": "What the source said, and the source." } ],
    "questions": [ { "ask": "What you assumed or still need", "why": "What changes if it is wrong", "answer": "" } ]
  } ] } ]
}
```

| Field | Meaning | Leave it out when |
|---|---|---|
| `classSize` | Students sitting the program together — not a cap | it is not known (ask) |
| `workload` | The provider's workload policy, one entry per kind of person. `role` is instructor, assistant or preceptor; `appliesTo` is All, Class, Lab or Clinical; give `teachingHours` and `workWeek` (the page divides them) or a stated `credit` per teaching hour; `maxHours` when the policy caps the week; `source` in the policy's words with its document and date | the provider has none (ask) |
| `starts` (on a term) | The date week 1 starts, as YYYY-MM-DD; the page puts a date on every session | it is not known |
| `catalog` | The catalog's hours for the course, by Class / Lab / Clinical | the catalog does not say |
| `type` | Class, Lab or Clinical (Clinical also covers work-based learning) | never |
| `titles` | Session titles by week, in the source's words: `{ "3": "Medication administration" }` | the source names none |
| `label` | The kind of session, when a whole line is a named thing: Simulation, Check-off, Bootcamp | it adds nothing |
| `weeks` | The weeks of the term it happens in: "1-15", "1-7, 9", "8" | they are not known (the page shows "Still needed") |
| `day`, `start`, `end` | Mon…Sun and 24-hour clock times | there is no fixed day or time |
| `hours` | Length in hours, only when there is no clock window (online work, a placement on the site's schedule) | `start` and `end` are given |
| `groupSize` | The most students in ONE group | it is not known |
| `instructors`, `assistants`, `preceptors` | People needed for one group; a shared person is a fraction | zero (assistants, preceptors) |
| `credit` | Workload credit per teaching hour for this line only, when it is a stated exception to the policy. Write `null` when it is genuinely not known | the policy covers it |
| `location` | The room or kind of place: Classroom, Skills lab, Simulation lab, Clinical site, Online, or the provider's own room name | not known |
| `delivery` | In-person (the default), Online — synchronous, Online — asynchronous, Hybrid, HyFlex | in person |
| `settings` | For Clinical lines: every setting that would do for the session, as a list — any one satisfies it. Use these names where they fit, because Rosie recognizes them: Med-Surg, Critical Care, Emergency, Operating Room, Obstetrics, Pediatrics, Behavioral Health, Long-Term Care, Ambulatory Clinic, Community Health, Home Health, Hospice, Dialysis, Endoscopy. Another name is allowed; Rosie will ask someone to map it | not known (the page asks "Which settings?") |
| `supervision` | For Clinical lines: Instructor-led / Preceptor-led / Observation | not Clinical |
| `unit` | For Clinical lines: the unit or floor ("4 West", "Rehab unit, 3rd floor") | not known |
| `out` | `true` for an out-rotation: students leave their group for this session. Its `groupSize` is how many go at a time | it is not one |
| `note` | One or two sentences: what the source said, any reading, the source | never |
| `confirmed`, `answer` | The person's ticks and answers. Start them false and empty; keep whatever a saved page holds | — |

A line with a missing figure Rosie needs (weeks, length, group size, instructors, workload credit) shows **Still
needed** in red on the page. That is the right outcome when the figure is not known.

## The rows Rosie reads

The page writes these columns itself, one row per session. They are listed so you can answer questions about them
and read the "Show every session" table.

| Column | What goes in it | A usable answer looks like |
|---|---|---|
| Term | Which term of the program, counting from 1 | 1 |
| Semester | Fall, Spring or Summer | Fall |
| Course code | The provider's own code | NUR 111 |
| Course title | The provider's own title | Intro to Health Concepts |
| Session type | Class, Lab or Clinical | Lab |
| Session number | Counts up within a course and type, in week order | 4 |
| Session title | Optional: what this meeting is | Skills check-off |
| Delivery mode | In-person, Online — synchronous, Online — asynchronous, Hybrid, HyFlex | In-person |
| Location | The room or the kind of place | Building J, Room 204 · Skills lab · Clinical site · Online |
| Week | Which week of the term, counting from 1 | 7 |
| Day | Mon, Tue, Wed, Thu, Fri, Sat or Sun | Thu |
| Start time | Clock time the session starts | 12:00 |
| End time | Clock time it ends. Rosie does not read this column yet; it is there so a reader can check the length | 13:50 |
| Length (hours) | Hours from start to end, as a decimal | 1.83 |
| Max students | The most students ONE group of this session can hold | 10 |
| Faculty | Instructors needed for one group for the whole session | 1 |
| Faculty policy | Workload multiplier: work hours credited for each hour in front of students | 2.5 |
| Support staff | Lab assistants, technicians and the like, for one group | 0.5 |
| Support policy | Their multiplier, usually 1 | 1 |
| Preceptors | Site staff who supervise, for one group (clinical and work-based only) | 1 |
| Preceptor policy | Their multiplier, usually 1 | 1 |
| Rotation type | The kind of setting a clinical or work-based session needs | Med-Surg · Long-Term Care · Operating Room |
| Clinical mode | Instructor-led, Preceptor-led, Simulation or Observation | Instructor-led |
| Notes | What the source said, any reading you made, and the source | see below |


## How Rosie uses the figures

- **Shifts.** A shift is one session for one group. A session needs as many shifts as the class makes groups at its
  group size; the page shows the count on every row and totals it for each course. For clinical sessions it also
  lists the shifts to place at sites by eligible setting.
- **Eligible settings.** The list on a clinical line is written into the rotation column as "A or B or C". Rosie
  reads that as alternatives and offers the shifts to sites of any of those kinds, pending a person's review.
- **Groups (sections).** Class size ÷ Max students, rounded up. 80 students and a maximum of 10 is 8 groups. So Max
  students is the single most important figure for labs and clinicals: it decides how many rooms, instructors and
  site seats are needed. A program cap ("we admit up to 40") is not a group size.
- **Instructor hours.** Length × Faculty × groups. Two instructors in a room is Faculty 2. A person shared across
  groups is a fraction: one extra instructor helping four groups at once is 0.25 each.
- **Workload multiplier (policy).** How the provider turns teaching time into workload. If a full-time instructor
  teaches 16 hours of a 40-hour week, each teaching hour is credited 40 ÷ 16 = 2.5 hours. Ask for the provider's
  workload or load policy and log it in `workload`. If it is stated another way (credit-hour loads, percent of
  effort), put the rule in `source` in their words, show the arithmetic that converts it in the chat, and add a
  question asking them to confirm the conversion. If they have no stated policy, leave `workload` empty and say so.
- **Weeks.** Rosie places each session in its week of the term, so it can tell that a lab runs weeks 1–7 and
  clinicals weeks 8–13. "Meets all semester" is not enough when something starts late, stops early or skips a week.
- **Clinical and work-based seats.** A Clinical row at a site, with a Rotation type, asks that kind of site for
  Max students seats on that day.
- **Simulation on campus is a Lab row.** Rosie treats any session held in a campus room (Classroom, Skills lab,
  Simulation lab, Computer lab) as on campus even if it is typed Clinical: it becomes a lab and asks no site for
  anything. So write an on-campus simulation as Session type Lab, Location *Simulation lab*, Session title
  *Simulation*, and say in the note when it stands in for a clinical day. Its hours then count as lab hours; say so
  in the note if the provider counts them as clinical.
- **Preceptors.** For a precepted placement, one student to one preceptor is Max students 1 and Preceptors 1. If
  instructors are responsible for students but not present, Faculty is the share of an instructor per student, and
  the Notes say how that share was worked out.

## Patterns that come up

- **Weekly class.** One line: its day, times and weeks.
- **Hybrid or partly online.** One line for the in-person weeks with the day and time. One line for the other weeks
  with `delivery` *Online — asynchronous*, `location` *Online*, no day or time, and `hours` set to the length of the
  class period they replace.
- **Groups at different times.** Still one line. Put the other groups' times in the note ("four groups 12:00–1:50,
  four 2:00–3:50").
- **A block before placements.** A Lab line for the first weeks, a Clinical line for the weeks after.
- **Some weeks differ.** Give them their own line: weeks "1-12" as usual, week "13" with the extra instructor. The
  page shows that week on its own row.
- **Clinical in several settings.** One line per stretch of weeks in a setting or on a unit: weeks 8–10 Med-Surg
  on 4 West, weeks 11–12 on the rehab floor.
- **Out-rotation.** Its own line with `"out": true`: the week, the setting, how many students go at a time, and who
  is with them. If each student goes once on a different week, put it in one week and say so in the note.
- **Each student once.** One line in one week. The note says how the groups rotate and across which weeks.
- **A choice between courses** (an elective, a pathway). One course whose group size makes one group per choice,
  with the choices named in the title and note.
- **Work-based learning** (internship, apprenticeship on-the-job hours, practicum). Type Clinical, `location` the kind
  of site, `supervision` *Preceptor-led* when a workplace mentor supervises; `hours` per shift when the schedule is
  the workplace's.
