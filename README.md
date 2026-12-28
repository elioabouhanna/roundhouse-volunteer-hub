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
| Status | Under Development |

## Project Objectives

- Centralize volunteer information.
- Simplify event organization and shift scheduling.
- Improve volunteer assignment management.
- Track participation and volunteer hours.
- Provide volunteers with access to their personal information.
- Improve internal communication.
- Maintain secure and controlled access to application data.

## Features

### Authentication and Security

- Staff and volunteer authentication
- Secure login and logout
- Role-based authorization
- Session-based authentication
- Password hashing using bcrypt
- CSRF protection
- Login rate limiting
- Session regeneration
- Automatic session invalidation for inactive volunteers
- Volunteer password reset and session invalidation
- Server-side input validation

### Volunteer Management

- Create volunteer profiles
- Edit volunteer information
- View registered volunteers
- Activate and deactivate volunteers
- Create volunteer login accounts
- Reset volunteer passwords
- Synchronize volunteer profile and account email addresses

### Skills Management

- Create volunteer skills
- View the skills catalogue
- Assign multiple skills to volunteers
- Remove skills from volunteers
- Prevent duplicate skill assignments

### Application modules

| Module | Functionality |
|---|---|
| Volunteer Directory | Search, filtering and pagination |
| Volunteer Profiles | Individual profiles and participation history |
| Event Management | Create and edit events |
| Shift Management | Scheduling and capacity management |
| Assignments | Assign and remove volunteers |
| Volunteer Hours | Record, edit and calculate participation hours |
| Announcements | Publish and manage internal announcements |
| Staff Dashboard | Operational statistics and upcoming activities |
| Volunteer Portal | Personal information, shifts, hours and announcements |
| Account Settings | Staff password management |

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | HTML5, CSS3, JavaScript, Tabler UI |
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

## Database Design

The relational database contains 10 application tables.

- staff_users
- volunteers
- volunteer_accounts
- skills
- volunteer_skills
- events
- shifts
- shift_assignments
- volunteer_hours
- announcements

Sequelize migrations manage database creation and schema
evolution.

### Entity Relationship Diagram

![Database Schema](database%20schema.png)

Additional database documentation is available in the
[Database Guide](database/README.md).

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

Create a `.env` file inside the backend directory using
`.env.example` as a template.

Using PowerShell:

```powershell
Copy-Item .env.example .env
```

Configure the following values:

- MySQL connection credentials
- Development database name
- Testing database name
- Session secret
- Initial administrator credentials
- Initial volunteer account information

Use different database names for development and testing.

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

## Automated Testing

Run the automated test suite from the backend directory.

```bash
npm test
```

Current automated test coverage includes:

- Staff authentication
- Volunteer authentication
- Invalid credential handling
- Input validation
- Logout and session destruction
- Role-based access control
- Inactive volunteer restrictions
- Password reset session invalidation
- CSRF token generation
- CSRF token validation

- Scheduling, capacity and conflicting assignments
- Recorded hours and participation history
- Announcements, staff account updates and volunteer data isolation
- HTTP login, protected pages, logout and role checks with simulated database records

Run these read-only checks from the backend folder after migrations on each local database.

```powershell
node scripts/checkDatabase.js development
node scripts/checkDatabase.js test
```

See [acceptance checklist](AUDIT.md) for remaining verification. The application currently targets local development and testing. Public deployment requires a production database configuration and persistent session storage.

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

## Development Roadmap

- [x] Project planning and requirements analysis
- [x] Database design
- [x] Sequelize models and migrations
- [x] Authentication and authorization
- [x] Initial security implementation
- [x] Authentication and CSRF unit tests
- [x] Volunteer profile management
- [x] Volunteer account management
- [x] Skills catalogue and assignment
- [x] Fresh database migration verification
- [x] Volunteer search and filtering
- [x] Pagination and individual volunteer profiles
- [x] Event management
- [x] Shift scheduling
- [x] Volunteer assignments and capacity management
- [x] Volunteer hour tracking
- [x] Participation history
- [x] Announcement management
- [x] Staff dashboard
- [x] Volunteer dashboard
- [x] Staff password management
- [x] Responsive interface refinement
- [ ] Integration and acceptance testing
- [ ] Deployment preparation
- [ ] Final documentation

## Authors

- Elio Abou Hanna
- Charbel Eid