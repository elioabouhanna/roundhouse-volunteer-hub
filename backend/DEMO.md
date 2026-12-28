# Optional Roundhouse demonstration data

Run from backend with Node 24 after applying migrations and creating a staff login. Back up development first and stop the server. Use the local roundhouse_volunteer_hub_dev database only. No schema changes or test database writes.

- node scripts/demo.js preview shows planned insert counts. Existing skill names are reused.
- node scripts/demo.js apply inserts a single transactional batch. Repeating this command with an intact receipt adds nothing.
- node scripts/checkDatabase.js development checks the result.
- node scripts/demo.js remove removes the unchanged batch. It refuses to proceed if a generated record is missing, edited or referenced by other rows. Keep a database backup before editing demo records. Restore the pre-demo backup into a separate schema for comparison if cleanup refuses.

Keep Roundhouse-demo9-PORT.json in your Windows user folder. It contains keys and row fingerprints. Keep it private and paired with this database. If a commit is interrupted, verify the database before attempting recovery. The installer restore script only restores files.

Search for rh9-001@example.invalid or filter for First Aid. Dates are relative to Beirut at first insertion. The 100 generated logins have separate random passwords that are discarded. Use your existing staff and volunteer credentials. The existing volunteer profile retains its own history. Demo announcements are visible to all local users. Fictional contacts are for display only.
