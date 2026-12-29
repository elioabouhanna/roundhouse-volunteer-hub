# Local Google Calendar setup

1. Install leaflet@1.9.4 in backend and run the migration on test and development. Keep .env private and ignored by Git.
2. Open https://console.cloud.google.com/ and create or select a project. Enable Google Calendar API. Leave paid tiers disabled.
3. Under Google Auth Platform configure Branding and Audience. For an external testing app, add your demo Google account to Test users. Under Data Access request only https://www.googleapis.com/auth/calendar.app.created
4. Under Clients create an OAuth client of type Web application. Add this exact authorized redirect URI on its own line

       http://localhost:3000/api/calendar/callback

5. Download the JSON to Downloads outside your repository. Rename it roundhouse-google.json. From backend in Windows PowerShell run

       node scripts/setupCalendar.js "$env:USERPROFILE\Downloads\roundhouse-google.json"

   Keep that file private. The script appends local settings and a generated encryption key to backend/.env. Keep the same key across restarts. Never commit credentials.
6. Restart npm start. Visit http://localhost:3000 as a volunteer. Under My Profile connect Google Calendar and authorize the test account. Check Roundhouse Shifts in Google Calendar. Use a separate browser profile for staff.
7. Assign an upcoming shift. Refresh Google Calendar after a minute or use Sync now. Change the time, then remove the assignment. Confirm one event updates in place and disappears. Repeat with a cancellation. Check My Profile for errors.

## Limits

Local single-server demonstration. One-way only. The worker checks while the app runs and catches up after restart. Calendar edits from Google do not flow back. Keep the dedicated calendar managed by Roundhouse. Imported copies and other calendars stay separate. Past entries remain. Disconnect removes the local stored token and stops future sync. To revoke Google access use your Google account connections page. Remove the old calendar manually before reconnecting to avoid duplicates. Testing grants may expire and need reconnection.

The map uses Leaflet and OpenStreetMap tiles on demand. A pin is saved alongside the address in the existing 150-character location field. Clear or move the pin if the venue changes. Directions use the pin first. The map requires internet access. Coordinate entry works without tiles. Email configuration is independent. Calendar attachments remain in email.
