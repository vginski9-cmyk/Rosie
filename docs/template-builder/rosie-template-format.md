# What a Rosie template holds

A template is a program broken into **terms**, terms into **courses**, and courses into **sessions**. A session is
one meeting of one group: a class period, a lab block, a clinical or work-based shift. Rosie reads sessions and
nothing else; everything it calculates comes from them.

## The Sessions sheet: one row per session

Use these column headers exactly. Rosie recognizes them by name, in any order.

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

Leave a cell empty when the answer is not known. Never put 0 for "unknown".

## How Rosie uses the figures

- **Groups (sections).** Class size ÷ Max students, rounded up. 80 students and a maximum of 10 is 8 groups. So Max
  students is the single most important figure for labs and clinicals: it decides how many rooms, instructors and
  site seats are needed. A program cap ("we admit up to 40") is not a group size.
- **Instructor hours.** Length × Faculty × groups. Two instructors in a room is Faculty 2. A person shared across
  groups is a fraction: one extra instructor helping four groups at once is 0.25 each.
- **Workload multiplier (policy).** How the provider turns teaching time into workload. If a full-time instructor
  teaches 16 hours of a 40-hour week, each teaching hour is credited 40 ÷ 16 = 2.5 hours. Ask for the provider's
  workload or load policy; if it is stated another way (credit-hour loads, percent of effort), record their rule in
  their words on the Program sheet, show the arithmetic that converts it, and put the conversion on Please confirm.
  If they have no stated policy, leave the multiplier empty and say so.
- **Weeks.** Rosie places each session in its week of the term, so it can tell that a lab runs weeks 1–7 and
  clinicals weeks 8–13. "Meets all semester" is not enough when something starts late, stops early or skips a week.
- **Clinical and work-based seats.** A Clinical row at a site, with a Rotation type, asks that kind of site for
  Max students seats on that day.
- **Simulation on campus is a Lab row.** Rosie treats any session held in a campus room (Classroom, Skills lab,
  Simulation lab, Computer lab) as on campus even if it is typed Clinical: it becomes a lab and asks no site for
  anything. So write an on-campus simulation as Session type Lab, Location *Simulation lab*, Session title
  *Simulation*, and say in the Notes when it stands in for a clinical day. Its hours then count as lab hours; say so
  in the Difference column if the provider counts them as clinical.
- **Preceptors.** For a precepted placement, one student to one preceptor is Max students 1 and Preceptors 1. If
  instructors are responsible for students but not present, Faculty is the share of an instructor per student, and
  the Notes say how that share was worked out.

## Patterns that come up

- **Weekly class.** One row per week it meets, same day and times.
- **Hybrid or partly online.** In-person weeks carry the day and time. Asynchronous weeks are Delivery mode
  *Online — asynchronous*, Location *Online*, no day or time, and the length of the class period they replace.
- **Groups at different times.** Still one row per week. Put the times of the other groups in the Notes ("four
  groups 12:00–13:50, four 14:00–15:50").
- **A block before placements.** Lab rows in the first weeks, clinical rows after, each in its own weeks.
- **Each student once.** One row. Notes say how the groups rotate and across which weeks.
- **A choice between courses** (an elective, a pathway). One course row group whose Max students makes one group per
  choice, with the choices named in the title and Notes.
- **Work-based learning** (internship, apprenticeship on-the-job hours, practicum). Session type Clinical, Location
  the kind of site, Clinical mode *Preceptor-led* when a workplace mentor supervises.

## What goes on the Program sheet

Provider name and type; program name, credential and program type; class size (the number sitting the program, not
a cap) and where that number came from; each term's name, semester and number of weeks; the full-time teaching load
and work week behind the multipliers, in the provider's words and as a number; the sources used, with dates.
