# Roundhouse database guide

The [Sequelize migrations](../backend/migrations/) define the MySQL schema. Version 15.14 has 20 migrations and 18 application tables. Sequelize also maintains `SequelizeMeta` to track applied migration filenames. Several migrations alter existing tables or create multiple tables.

## Table reference

| Table | Purpose |
|---|---|
| `staff_users` | Staff sign-in and announcement authorship |
| `volunteers` | Contact details and volunteer status |
| `volunteer_accounts` | Volunteer sign-in linked to a volunteer profile |
| `skills` | Shared catalogue of skills |
| `volunteer_skills` | Skills held by each volunteer |
| `events` | Activity date, location and status |
| `shifts` | Time window and capacity within an event |
| `shift_skills` | Skills requested for a shift |
| `volunteer_availability` | Weekly work window keyed by volunteer and weekday |
| `volunteer_unavailability` | Days off keyed by volunteer and date |
| `shift_assignments` | Roster membership, arrival, departure and absence records |
| `cancellation_requests` | Volunteer requests and staff decisions |
| `volunteer_hours` | Recorded work linked to a shift or entered manually |
| `event_reviews` | Feedback keyed by event and volunteer |
| `announcements` | Staff posts and pin status |
| `notification_reads` | Read receipts keyed by audience, account and item |
| `calendar_links` | Volunteer calendar connection and synchronization data |
| `shift_reminders` | Delivery tracking by assignment, scheduled start and email mode |

## Relationships

The diagrams show foreign keys between application tables. Each arrow points from a referencing table to its parent. A volunteer hour record can have no shift. Notification receipts use an audience and account identifier to distinguish staff from volunteers.

### Scheduling and attendance

```mermaid
flowchart TD
  shift_reminders --> shift_assignments
  shift_assignments --> shifts
  shift_assignments --> volunteers
  volunteer_hours --> shifts
  volunteer_hours --> volunteers
  shifts --> events
  event_reviews --> events
  event_reviews --> volunteers
  cancellation_requests --> volunteers
```

### Profiles and skills

```mermaid
flowchart TD
  volunteer_accounts --> volunteers
  calendar_links --> volunteers
  volunteer_availability --> volunteers
  volunteer_unavailability --> volunteers
  volunteer_skills --> volunteers
  volunteer_skills --> skills
  shift_skills --> skills
  shift_skills --> shifts
```

### Communication

Each announcement references its author in `staff_users`. A row in `notification_reads` records that one account has read a particular update. The inbox derives its content from application records.

## How to interpret a shift

1. A staff member assigns a volunteer to a shift. Changing weekly availability later leaves existing assignments in place.
2. Check-in and checkout store millisecond timestamps in `arrival_ms` and `departure_ms`. Staff can record a confirmed absence with `absent_by` and `absent_at`.
3. Staff approve or correct hours. Only recorded hours count toward service totals. A manual entry counts toward the certificate but does not establish shift attendance.
4. A volunteer with recorded shift hours can review the completed event. The event and volunteer form the review key.

## Setup and verification

Follow the [installation guide](../README.md#installation) for a fresh development database. Run commands below from `backend`. Set separate `DB_NAME` and `DB_TEST_NAME` values in your local environment file. Check the database target before making changes.

For an existing development database, back it up before applying pending migrations. Do not repeat initial account seeding.

```powershell
npx sequelize-cli db:migrate:status --env development
npx sequelize-cli db:migrate --env development
node scripts/checkDatabase.js development
```

To check a fresh schema in a separate test database, run the creation command only if that database does not exist.

```powershell
npx sequelize-cli db:create --env test
npx sequelize-cli db:migrate --env test
node scripts/checkDatabase.js test
```

If a check fails, compare the migration status with the files in version control. Inspect the affected table in MySQL Workbench before making corrections. Rolling back a migration can drop columns and erase data.

## Demo backup and recovery

Use synthetic volunteer records and preview email mode for rehearsals. In MySQL Workbench, use Data Export to save both structure and data, including migration metadata. Store the dump outside the repository. Restore into a separate schema and verify its contents before relying on the backup. Keep data exports, credentials and calendar tokens private.

To regenerate a physical EER diagram, use Database → Reverse Engineer in Workbench on the migrated schema. Select the 18 application tables and omit SequelizeMeta from the presentation diagram.
