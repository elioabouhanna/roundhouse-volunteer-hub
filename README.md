# Roundhouse Volunteer Hub

Roundhouse Volunteer Hub is a full-stack web application designed
to centralize volunteer management, event scheduling, shift
assignments, participation tracking and internal communication.

The platform provides separate interfaces for staff members
and volunteers, with role-based access control and secure
authentication.

## Project Information

| | |
|---|---|
| Project Type | Final Year Project |
| University | Saint Joseph University of Beirut (USJ) |
| Department | Computer Science |
| Development Team | Elio Abou Hanna & Charbel Eid |
| Supervisor | Dr. Ali Ibrahim |
| Methodology | Scrum |
| Status | Version 15.14 · Local development |

## Staff and volunteer workflows

| Task | Staff | Volunteers |
|---|---|---|
| Plan an event | Create events, set shift capacity and required skills, and assign volunteers | Set weekly availability and days off, view assignments and get directions |
| Manage schedule changes | Review cancellation requests and update assignments | Request cancellation and check decisions |
| Record attendance | Scan a QR pass or enter its code, confirm identity and review worked hours | Show a check-in or checkout pass and review participation history |
| Track service | Record manual hours, review attendance and export reports | View recorded hours and download a personal PDF certificate |
| Share updates | Publish and pin announcements, monitor feedback | Read announcements, check notifications and review eligible events |
| Manage accounts | Maintain volunteer profiles, status and skills | View profile details, change password and connect Google Calendar |

## Example shift

For an 11:00–14:00 shift in Beirut, check-in opens at 10:45. The volunteer opens **My Shifts** and shows a fresh pass. Staff open **Events & Shifts → Attendance**, confirm the volunteer’s identity and record arrival. At departure the volunteer presents a new pass. Checkout remains available until 16:00.

Staff review the elapsed time before approving hours. The volunteer can then see the recorded time under **My Hours**. The certificate includes positive recorded hours through today, including manual entries. Multiple entries on one date count as one service day.

## Dashboards and reports

Staff can review volunteer counts, upcoming events, hours this month and recent announcements. **Analytics & Reports** includes event staffing, volunteer hours, attendance and event feedback. Staff can export reports as CSV or PDF. Use CSV for reports over 3,000 rows.

The volunteer dashboard shows the next shifts, total hours, days volunteered, recent activity and team updates. Each recent activity links to the corresponding history entry.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | HTML5, CSS3, JavaScript |
| Backend | Node.js, Express.js |
| Database | MySQL |
| ORM | Sequelize |
| Authentication | Express Session, bcrypt |
| Security | CSRF protection, Express Rate Limit, Node.js Crypto |
| Testing | Node.js Test Runner |
| Version Control | Git, GitHub |
| Project Management | Jira, Scrum |
| Database Administration | MySQL Workbench |

## Architecture

The application follows a layered client-server architecture
with separation between presentation, request handling,
business logic and data persistence.

| Layer | Responsibility |
|---|---|
| Frontend | User interface and interaction |
| Routes | HTTP endpoint definitions |
| Controllers | Business logic and request processing |
| Middleware | Authentication, authorization and security |
| Models | Database entities and relationships |
| Migrations | Database schema management |
| Seeders | Initial application records |
| Utilities | Reusable application functions |
| Tests | Automated verification |

## Project Structure

| Directory | Description |
|---|---|
| backend/config/ | Database configuration |
| backend/controllers/ | Application business logic |
| backend/middleware/ | Authentication and security middleware |
| backend/migrations/ | Database migrations |
| backend/models/ | Sequelize models |
| backend/routes/ | Application endpoints |
| backend/seeders/ | Initial database records |
| backend/Tests/ | Automated tests |
| backend/utils/ | Shared utility functions |
| frontend/ | Application interface |
| database/ | Database documentation |

## Database design

The [database guide](database/README.md) describes the 18 application tables, their relationships and the 20 migrations in version 15.14. It also covers test database setup and demo backups.

## Installation

### Prerequisites

- Node.js 24
- npm
- MySQL Server
- Git

### 1. Clone the repository

```bash
git clone https://github.com/elioabouhanna/roundhouse-volunteer-hub.git
cd roundhouse-volunteer-hub/backend
```

### 2. Install dependencies

```bash
npm ci
```

### 3. Configure environment variables

Create `backend/.env`. If the repository includes `.env.example`, copy it as a starting point. Set these values locally.

| Purpose | Variables |
|---|---|
| MySQL | `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` |
| Separate database names | `DB_NAME`, `DB_TEST_NAME` |
| Server | `NODE_ENV=development`, `PORT=3000`, `SESSION_SECRET` |
| Initial staff account | `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` |
| Initial volunteer | `VOLUNTEER_FIRST_NAME`, `VOLUNTEER_LAST_NAME`, `VOLUNTEER_EMAIL`, `VOLUNTEER_PHONE`, `VOLUNTEER_PASSWORD` |
| Demo email | `SHIFT_EMAIL_MODE=preview` |

Use different names for the development and test databases. Use fictional data for demonstrations.

Generate a random session secret using:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Never commit the `.env` file to GitHub.

### 4. Create the database

```bash
npx sequelize-cli db:create --env development
```

### 5. Run database migrations

```bash
npx sequelize-cli db:migrate --env development
```

### 6. Create initial accounts

Ensure NODE_ENV is set to development.

Run this command only on a fresh database.

```bash
npx sequelize-cli db:seed:all --env development
```

### 7. Start the application

```bash
npm start
```

For development with automatic server restarts:

```bash
npm run dev
```

Open the application at:

http://localhost:3000/login

## Optional integrations

- [Google Calendar](backend/CALENDAR.md) explains the local OAuth setup.
- [Shift email](backend/SHIFT-NOTIFICATIONS.md) supports preview, self and live delivery. Use preview for demos and restart after changing settings.
- [Scheduled reminders](backend/REMINDERS.md) can send eligible messages immediately on startup when live delivery is enabled. Run `node scripts/checkReminders.js` from the backend directory for a read-only count.

## Automated testing

From `backend`, run the test suite and check the migrated development database separately.

```powershell
npm test
node scripts/checkDatabase.js development
```

The 15.14 local run passed 168 tests on Node.js 24.19.0. Tests include authentication, role isolation, scheduling, attendance, cancellations, certificates, reminders and reporting. Some use simulated records. Test camera scanning, calendar authorization and email delivery separately before demonstrating them.

## Feature guides

- [Attendance](backend/ATTENDANCE.md) and [attendance analytics](backend/ATTENDANCE-ANALYTICS.md)
- [Cancellations](backend/CANCELLATIONS.md) and [notifications](backend/NOTIFICATION-CENTER.md)
- [Service certificates](backend/CERTIFICATES.md) and [staff reports](backend/REPORTS.md)

## Security

The application implements several security measures:

- bcrypt password hashing
- HTTP-only session cookies
- SameSite cookie protection
- CSRF protection
- Login rate limiting
- Session regeneration after authentication
- Role-based authorization
- Environment-based credential management
- Server-side validation
- Transactional database operations

Production session storage, deployment configuration and
additional security testing are planned before public release.

## Project Management

The project follows the Scrum methodology.

Jira is used to organize the product backlog, manage user
stories and track development progress.

Git and GitHub are used for version control and collaboration.

## Demonstration setup

Use a separate development dataset with fictional volunteers. Back it up before rehearsing check-in and checkout. Schedule the demonstration shift in Beirut local time so the QR pass is available during the presentation. Keep the event open until checkout is complete.

## Authors

- Elio Abou Hanna
- Charbel Eid

## Entity Relationship Diagram

![Roundhouse Database Schema](database/Roundhouse-EER.png)

[Download the editable MySQL Workbench model](database/Roundhouse-EER.mwb)
