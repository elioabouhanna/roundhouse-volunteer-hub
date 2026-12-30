# Notification center
The top bar shows up to 50 recent updates for the authenticated account. The bell refreshes on opening and once a minute on visible pages with the panel closed. Opening the panel leaves items unread. Open an item, mark it read or mark the current list read. Read receipts are private to the account and persist across sessions.

Staff see announcements, actionable cancellation requests and feedback on completed events. Volunteers see announcements, current upcoming or cancelled shift records, recorded hours and approved or declined cancellation decisions. Times use Beirut time. No cancellation reasons or review comments are copied into the feed.

This is a view of current records. Existing records can appear as unread on installation. Deleted records disappear and edits can resurface as unread. This is not an audit trail. No email is sent by the notification center.

Run the notification_reads migration before starting the app. Rolling back this migration deletes read receipts.
