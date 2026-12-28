# Roundhouse Volunteer Hub • Package 7 review
28 December 2026 | Elio Abou Hanna and Charbel Eid

**Decision:** The revised plan's 23 functional requirements have implementation paths. Keep verification open until the local checks below pass. The two identified professor briefs cover Software Engineering documentation. No separate Projet Informatique grading rubric was available. This review does not certify submission, presentation quality, Jira status or professor approval.

## Professor instructions

| Brief | Evidence in team work | Decision |
|---|---|---|
| SE phase 1 Requirements Document Fall26.pdf | Roundhouse_SE_Phase1_Requirements_Document.docx names two students. The brief calls for three. | Confirm whether the pair was approved. Keep the actual authors. |
| Phase 1 introduction, glossary and background | Problem, objectives, constraints, definitions and comparison of similar products are present. | Check the requested 1–2 introduction pages in the submitted rendering. |
| Phase 1 individual user requirements, source, type and domain | Functional table contains source, type and domain columns. Nonfunctional rows include category. | UR-F01 combines login and logout, F10 combines create and edit, F20 combines four operations. If revisions are allowed, split them into lettered subitems and preserve the original dependency links. |
| Phase 1 system requirements, dependencies and closing section | Grouped system tables, dependency graph and discussion, conclusion present. | Check graph readability at normal PDF zoom. Appendix optional. |
| Software_Engineering_Phase_2_Design_Fall_2026.docx | Phase2_Final_Checked.pdf is one PDF with introduction, system and software architecture, technology choices and use cases for both roles. | Required sections located. Verify final upload separately. |
| Phase 2 diagrams and explanations | Figures 5–7 cover authentication, assignment and recording hours. Figure 8 is the class diagram. Figures 9 and 10 cover authentication and assignment with accompanying descriptions. Figure 11 is the ERD, with data dictionary and relationships. Section 9 is the conclusion. | Exactly two sequence diagrams as requested. Check class members, multiplicities and message labels visually against the final build before presenting. |

## Scope and evidence

The initial Volunteer Management Project Plan was staff-only. Roundhouse_Project.docx and the two team reports include volunteer accounts. Use the revised scope for the demo. Volunteers view their own profile, shifts, hours and shared announcements. Staff control the roster and accounts. PB-14 explicitly says “If implemented”. Staff can search by skill and status, but there is no automated recommendation engine.

Requirements.csv maps all 35 user and 55 system requirements from Phase 1. Each row identifies where to look and what to check. Code coverage here means a relevant implementation was located. It does not mean every row has an independent passing end-to-end test.

- SR-HRS-05 and PB-11 now include past and current assignments without recorded hours in staff profile history and volunteer My Hours. Only saved hours contribute to totals. Future assignments belong in the schedule. An assignment alone does not prove attendance.
- For SR-COM-04 show the staff monthly hours under Record hours. For SR-COM-05 demonstrate the volunteer dashboard and its linked My Profile and My Hours pages. Full details are on those pages. If the professor expects every detail on the landing page, clarify that interpretation.
- 65 Node tests passed, including HTTP session, role, CSRF and logout checks with substitute model data. Chromium loaded five volunteer views at 390 and 1280 pixels with sample responses. These checks do not prove live database behavior or cross-browser usability.

## Local acceptance before closing tickets

1. From backend run npm test, then node scripts/checkDatabase.js development and node scripts/checkDatabase.js test. Both database commands only read metadata and integrity checks. Resolve CHECK lines before sign-off. Earlier logs show 11 migrations and two seeders completed on test. Do not reseed development.
2. Using test records, assign a volunteer to a past shift where allowed. Open their staff profile and My Hours. Confirm the unlogged row has no hours, record time and check it appears once. Correct the duration and compare both totals after a server restart. Sign back in after restart.
3. In separate browser sessions check the last available place with two staff assignments. Only one should succeed. Verify overlapping shifts, inactive users and duplicate assignments are blocked. Confirm the volunteer cannot open staff pages and other volunteers' data remains private. Reopen /login after session expiry and verify a fresh login succeeds. Check both password eye buttons independently.
4. Use a disposable test database with a few hundred synthetic volunteers. Measure search, dashboard, events and history load times. Full-list reads may slow down. Test tablet and desktop browsers and ask a new user to complete a workflow unaided. Record results. No load or live concurrency result is claimed.
5. Check git status --short and git ls-files -- backend/.env at the project root. The second command should print nothing. Review pending files, sample configuration, diagrams and remote branch before delivery. Remote contents were not verified. The app uses local development/test settings and in-memory sessions.

## Backup procedure for UR-NF06 and SR-NF-06

The installer backs up changed files only. Assign a team member to export MySQL after each workday and before migrations. In Workbench use Server → Data Export, select only the development schema, structure and data, and a dated self-contained SQL file. Leave Include Create Schema off. Keep encrypted copies outside the repository and retain a private log of dates and restore results. Regular execution has not been verified.

Before the demo, inspect the dump for database-selection statements or references targeting existing schemas. Stop if present. Use a separate disposable MySQL instance with an empty schema and Data Import. Compare table counts, row counts, migration records and a sample volunteer's hours with the source. Never restore over development or test. Keep real personal data, SQL dumps and credentials out of Git and screenshots.
