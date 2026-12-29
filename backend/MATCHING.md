# Scheduling and volunteer suggestions

Run npm test from backend. Run npx sequelize-cli db:migrate --env test and node scripts/checkDatabase.js test, then repeat for development. No reseeding is needed.

## Walkthrough

1. Sign in as a volunteer and open Availability. Save one time window per working weekday in Beirut time. Reload to confirm. Add a day off for a specific date.
2. As staff, inspect that volunteer's availability in Volunteers. In Events & Shifts edit an upcoming shift and select preferred skills.
3. Open Assign volunteer. Check the volunteer is excluded on the day off. Remove the exception and make the weekly window cover the entire shift. Reopen the shortlist and search for their name.
4. Confirm an assignment and check My Shifts. Changing availability later leaves existing assignments intact. Staff must review rescheduled shifts manually.

## Explain the ranking

Inactive, already assigned, conflicting and unavailable volunteers are excluded. An empty weekly schedule means unknown availability. Explicit days off still apply. Skills are preferences. Staff choose the final assignee.

The deterministic score awards up to 50 points for the fraction of preferred skills matched, 20 for confirmed availability, 20 for up to three relevant completed shifts with recorded hours, and 10 for a lighter seven-day workload. Five assignments in that window exhaust the workload bonus. With no preferred skills the remaining 50 points scale to 100. Ties favour lower workload, then name and ID. Historical shifts without skill tags cannot establish a match for a specific skill.

## Rollback

The installer backs up source files only. Back up MySQL before migrating. To remove this migration, first export any new availability and skill data you want to keep. Only if 20261229000100-add-scheduling-preferences.js is the latest applied migration, use npx sequelize-cli db:migrate:undo --env test and repeat for development where applicable. This drops the three new tables. Run the backup's restore.cjs with Node to restore source files.
