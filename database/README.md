# Roundhouse Volunteer Hub — Database

## Overview

Roundhouse Volunteer Hub uses MySQL as its relational database
management system and Sequelize ORM for database operations,
schema management and relationships.

Database changes are managed through Sequelize migrations to
maintain a consistent and reproducible database structure
across development and testing environments.

## Database Environments

| Environment | Database Name | Purpose |
|---|---|---|
| Development | roundhouse_volunteer_hub_dev | Application development |
| Testing | roundhouse_volunteer_hub_test | Isolated testing and migration verification |

Database credentials are configured through the backend
environment file.

## Database Tables

The database contains 10 application tables.

| Table | Description |
|---|---|
| staff_users | Stores staff authentication accounts |
| volunteers | Stores volunteer profiles and contact information |
| volunteer_accounts | Stores volunteer authentication credentials |
| skills | Stores available volunteer skills |
| volunteer_skills | Associates volunteers with their skills |
| events | Stores organized events |
| shifts | Stores event schedules and maximum capacities |
| shift_assignments | Associates volunteers with shifts |
| volunteer_hours | Stores recorded participation hours |
| announcements | Stores internal announcements |

Sequelize also maintains the SequelizeMeta table to track
successfully executed migrations.

## Database Relationships

| Parent | Related Table | Relationship |
|---|---|---|
| volunteers | volunteer_accounts | One-to-zero-or-one |
| volunteers | skills | Many-to-many through volunteer_skills |
| events | shifts | One-to-many |
| volunteers | shifts | Many-to-many through shift_assignments |
| volunteers | volunteer_hours | One-to-many |
| shifts | volunteer_hours | One-to-many, optional shift reference |
| staff_users | announcements | One-to-many, optional author reference |

## Data Integrity

The database uses primary keys, foreign keys, unique
constraints and mandatory fields to maintain data integrity.

Key constraints include:

- Unique staff email addresses.
- Unique volunteer email addresses.
- Mandatory volunteer email and phone number.
- Maximum of one login account per volunteer.
- Unique volunteer account email addresses.
- Unique skill names.
- Prevention of duplicate volunteer-skill relationships.
- Prevention of duplicate volunteer-shift assignments.
- Referential integrity between related records.

Additional business rules, including shift capacity and
volunteer eligibility, are handled at the application layer
as the corresponding modules are implemented.

## Database Structure

Database-related backend components are organized as follows:

| Directory | Purpose |
|---|---|
| backend/config/ | Database connection configuration |
| backend/models/ | Sequelize models and associations |
| backend/migrations/ | Database schema creation and evolution |
| backend/seeders/ | Initial development and testing records |

## Initial Database Setup

### 1. Install dependencies

Run these commands from the project root.

```bash
cd backend
npm ci
```

### 2. Configure environment variables

Create a `.env` file inside the backend directory using
`.env.example` as a template.

Configure the database credentials, session secret and
initial account information.

Never commit the `.env` file to version control.

### 3. Create the development database

```bash
npx sequelize-cli db:create --env development
```

### 4. Execute migrations

```bash
npx sequelize-cli db:migrate --env development
```

### 5. Create initial accounts

Run the following command only on a fresh development
database with the required environment variables configured.

Ensure NODE_ENV is set to development.

```bash
npx sequelize-cli db:seed:all --env development
```

## Testing Database

A separate database is used to verify migrations and
database operations without affecting development records.

```bash
npx sequelize-cli db:create --env test
npx sequelize-cli db:migrate --env test
```

To seed a fresh test database using PowerShell:

```powershell
$previousEnv = $env:NODE_ENV
$env:NODE_ENV = "test"

try {
    npx sequelize-cli db:seed:all --env test
}
finally {
    $env:NODE_ENV = $previousEnv
}
```

Development and testing databases must have different names.

## Migration Management

Check migration status using:

```bash
npx sequelize-cli db:migrate:status --env development
```

Future database structure changes should be introduced
through new migrations.

Avoid modifying previously executed migrations or manually
changing the database structure without documenting the
corresponding changes.

## Security

- Passwords are hashed using bcrypt.
- Database credentials are stored in environment variables.
- Sensitive configuration files are excluded from Git.
- Database transactions protect multi-step operations.
- Development and testing environments are separated.
- Application access is restricted through role-based
  authorization.

## Backup and Recovery

Database backups should be created regularly and before
significant schema modifications.

MySQL Workbench can be used to export database structure
and records into a self-contained SQL backup file.

Backups containing personal information or authentication
data must be stored securely outside the Git repository.

Recovery should be verified using an isolated database
environment.

## Entity Relationship Diagram

The database design is documented using a MySQL Workbench
Enhanced Entity Relationship (EER) diagram.

The project root contains:

- `Diagram_EER.mwb` — Editable database model.
- `database schema.png` — Visual database diagram.

## Source of Truth

Sequelize migrations are the authoritative source of the
database structure.

Sequelize models and database diagrams should remain
consistent with the migration history.