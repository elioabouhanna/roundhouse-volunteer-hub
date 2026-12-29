# Shift attendance
Run npm install qrcode@1.5.4 jsqr@1.4.0 and apply the development migration before starting. Two nullable millisecond timestamps on shift_assignments persist across restarts. The down migration drops these timestamps.

A signed-in volunteer requests a new pass under My Shifts. A staff member opens Attendance for the same shift, scans or types the code, checks the name in person and confirms. Repeat with a fresh pass at departure. Each pass is a random code held in memory for five minutes on one server. Restarting invalidates open passes. A copied pass can be shared, so staff must check identity. Camera images are processed locally. Use localhost or HTTPS for camera access.

Check-in opens 15 minutes early and closes at the scheduled end. Checkout closes two hours after scheduled end. Keep the event Upcoming until checkout. If checkout is missed, use Review hours. Attendance protects assignment removal, time changes, event date changes and cancellation. One attendance interval is supported per assignment.

Staff may approve actual elapsed hours rounded to hundredths, including early or late time. For breaks, corrections or missed scans use Review hours instead. Existing hour entries and daily limits are checked by the hours service. Only recorded hours contribute to totals or review eligibility. Existing Calendar and email workflows are unaffected by scanning.
