# Shift notifications

Install nodemailer and moment-timezone in backend. Run npm test and node scripts/previewShift.js, then restart. No migration. Source backups exclude npm dependency changes.

Default preview mode does not send. In backend/.env set these keys locally to test with a dedicated Gmail account that supports app passwords. Never share or commit the file or use your normal password.

    SHIFT_EMAIL_MODE=self
    SHIFT_GMAIL_USER=youraddress@gmail.com
    SHIFT_GMAIL_APP_PASSWORD=replace_with_your_app_password

Restart after changing settings. Self mode redirects eligible emails to the sender. Use your own volunteer profile and a new upcoming shift. Reserved .invalid demo addresses are skipped even in self mode. Assign, change the time, change the venue and remove the assignment. Check the staff confirmation after each operation and inspect your inbox. Cancel an event with a roster to test cancellation. Switch to live only when ready to email actual volunteers. Return to preview to stop sending.

New assignments, removals, shift time changes, upcoming event detail changes, reopenings and cancellations trigger messages after commit. No retroactive mailing. Messages are per assignment. SMTP acceptance does not guarantee delivery. No persistent retry queue. Large rosters may take time. Check the saved roster before retrying.

Enter a precise venue and street address with city and country. Directions open Google Maps. Google Calendar requires Save. Download .ics for other calendars. These are snapshots. Edit or remove saved copies manually after changes. My Shifts is the current schedule.
