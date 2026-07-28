# OneScore — EScore API

A production-ready RESTful API built with **Node.js**, **Express**, and **MongoDB** featuring JWT authentication, role-based access control (RBAC), organization management, and full audit logging.

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Scripts](#scripts)
- [API Overview](#api-overview)
- [Authentication](#authentication)
- [RBAC — Role & Permission System](#rbac--role--permission-system)
- [Default Roles & Permissions](#default-roles--permissions)
- [Audit Logging](#audit-logging)
- [Error Handling](#error-handling)
- [Logging](#logging)
- [Testing](#testing)
- [API Documentation](#api-documentation)
- [Signals & Graceful Shutdown](#signals--graceful-shutdown)

---

## Tech Stack

| Layer          | Technology                          |
| -------------- | ----------------------------------- |
| Runtime        | Node.js v18+                        |
| Framework      | Express.js v4                       |
| Database       | MongoDB (Mongoose v9)               |
| Authentication | JWT (Access + Refresh Token)        |
| Validation     | express-validator                   |
| Documentation  | Swagger UI (swagger-jsdoc)          |
| Logging        | Winston + Daily Rotate File         |
| Testing        | Jest + Supertest                    |
| Security       | Helmet, CORS, express-mongo-sanitize, express-rate-limit |
| Code Quality   | ESLint, Prettier                    |

---

## Project Structure

```
EScore_BE/
├── src/
│   ├── config/             # Environment, database, server, swagger config
│   ├── controllers/        # Route handlers (thin layer, delegates to services)
│   ├── middleware/         # JWT auth, RBAC authorize, error handler, logger
│   ├── models/             # Mongoose schemas
│   ├── repositories/       # Database access layer (Repository Pattern)
│   ├── routes/             # Express routers with Swagger JSDoc
│   ├── seeders/            # Default data seeder
│   ├── services/           # Business logic layer
│   ├── utils/              # Constants, logger, helpers
│   └── validators/         # express-validator chains
├── tests/                  # Jest test suites
├── logs/                   # Auto-generated daily log files
├── .env.example            # Environment variable template
├── app.js                  # Express app setup
└── server.js               # Server entry point
```

---

## Getting Started

### Prerequisites

- Node.js v18+
- MongoDB (local or Atlas)

### Installation

```bash
# 1. Clone the repository
git clone <repo-url>
cd EScore_BE

# 2. Install dependencies
npm install

# 3. Configure environment variables
copy .env.example .env
# Edit .env with your values

# 4. Seed default roles, permissions, and Super Admin user
npm run seed

# 5. Start the development server
npm run dev
```

---

## Environment Variables

Copy `.env.example` to `.env` and fill in the values.

| Variable                  | Required | Default       | Description                          |
| ------------------------- | -------- | ------------- | ------------------------------------ |
| `NODE_ENV`                | No       | `development` | Environment (`development`, `production`) |
| `PORT`                    | No       | `3000`        | Server port                          |
| `API_VERSION`             | No       | `v1`          | API version prefix                   |
| `MONGODB_URI`             | Yes      | —             | MongoDB connection string            |
| `JWT_SECRET`              | Yes      | —             | Secret for signing access tokens     |
| `JWT_REFRESH_SECRET`      | Yes      | —             | Secret for signing refresh tokens    |
| `RATE_LIMIT_WINDOW_MS`    | No       | `900000`      | Rate limit window in ms (15 min)     |
| `RATE_LIMIT_MAX_REQUESTS` | No       | `100`         | Max requests per window              |
| `ALLOWED_ORIGINS`         | No       | `*`           | Comma-separated allowed CORS origins |
| `LOG_LEVEL`               | No       | `info`        | Winston log level                    |

---

## Scripts

| Command            | Description                              |
| ------------------ | ---------------------------------------- |
| `npm run dev`      | Start with nodemon (development)         |
| `npm start`        | Start server (production)                |
| `npm run seed`     | Seed default roles, permissions & Super Admin |
| `npm test`         | Run all tests with coverage              |
| `npm run lint`     | Run ESLint                               |
| `npm run lint:fix` | Auto-fix lint errors                     |
| `npm run format`   | Format code with Prettier                |

---

## API Overview

Base URL: `http://localhost:3000/api/v1`

### Health

| Method | Endpoint        | Auth | Description   |
| ------ | --------------- | ---- | ------------- |
| GET    | `/health`       | No   | Health check  |

### Auth

| Method | Endpoint                  | Auth    | Description                  |
| ------ | ------------------------- | ------- | ---------------------------- |
| POST   | `/auth/register`          | No      | Register a new user          |
| POST   | `/auth/login`             | No      | Login, returns tokens        |
| POST   | `/auth/refresh-token`     | No      | Rotate access & refresh token |
| POST   | `/auth/forgot-password`   | No      | Send OTP to mobile           |
| POST   | `/auth/verify-otp`        | No      | Verify OTP                   |
| POST   | `/auth/reset-password`    | No      | Reset password via OTP       |
| POST   | `/auth/change-password`   | Bearer  | Change password (logged in)  |
| POST   | `/auth/logout`            | Bearer  | Logout, invalidate token     |
| GET    | `/auth/validate-token`    | Bearer  | Validate access token        |

### Permissions

| Method | Endpoint                  | Auth   | Description                    |
| ------ | ------------------------- | ------ | ------------------------------ |
| POST   | `/permissions/default`    | Bearer | Seed 16 default permissions    |
| POST   | `/permissions`            | Bearer | Create a permission            |
| GET    | `/permissions`            | Bearer | List all permissions           |
| GET    | `/permissions/:id`        | Bearer | Get permission by ID           |
| PUT    | `/permissions/:id`        | Bearer | Update a permission            |
| DELETE | `/permissions/:id`        | Bearer | Delete a permission            |

### Roles

| Method | Endpoint                  | Auth   | Description                    |
| ------ | ------------------------- | ------ | ------------------------------ |
| POST   | `/roles`                  | Bearer | Create a role                  |
| GET    | `/roles`                  | Bearer | List all roles                 |
| GET    | `/roles/:id`              | Bearer | Get role by ID                 |
| PUT    | `/roles/:id`              | Bearer | Update a role                  |
| DELETE | `/roles/:id`              | Bearer | Delete a role                  |
| POST   | `/roles/:id/permissions`  | Bearer | Assign permissions to a role   |

### Organizations

| Method | Endpoint                       | Auth   | Description                    |
| ------ | ------------------------------ | ------ | ------------------------------ |
| POST   | `/organizations`               | Bearer | Create an organization         |
| GET    | `/organizations`               | Bearer | List all organizations         |
| GET    | `/organizations/:id`           | Bearer | Get organization by ID         |
| PUT    | `/organizations/:id`           | Bearer | Update an organization         |
| DELETE | `/organizations/:id`           | Bearer | Soft delete an organization    |
| PATCH  | `/organizations/:id/status`    | Bearer | Update organization status     |

---

## Authentication

All protected routes require a `Bearer` token in the `Authorization` header:

```
Authorization: Bearer <accessToken>
```

**Token Expiry**

| Token         | Expiry |
| ------------- | ------ |
| Access Token  | 1 hour |
| Refresh Token | 1 day  |

---

## RBAC — Role & Permission System

Protected routes use the `authorize(permissionCode)` middleware, applied after `authenticateJwt`:

```js
router.post(
  '/organizations',
  authenticateJwt,
  authorize('organization.create'),
  organizationController.create
);
```

**Flow:**

```
Request → authenticateJwt → Load User → Load Role → Check Permissions → Authorize
```

Returns `HTTP 403` if the user's role does not have the required permission.

---

## Default Roles & Permissions

Run `npm run seed` to generate:

**Roles**

| Role               | Code          | Type   |
| ------------------ | ------------- | ------ |
| Super Admin        | `SUPER_ADMIN` | System |
| Organization Admin | `ORG_ADMIN`   | System |
| Admin              | `ADMIN`       | System |
| Shop Owner         | `SHOP_OWNER`  | System |
| User               | `USER`        | System |

**Permissions** (16 defaults across 4 modules)

| Module         | Permissions                                          |
| -------------- | ---------------------------------------------------- |
| `organization` | `create`, `read`, `update`, `delete`                 |
| `user`         | `create`, `read`, `update`, `delete`                 |
| `role`         | `create`, `read`, `update`, `delete`                 |
| `permission`   | `create`, `read`, `update`, `delete`                 |

Super Admin is automatically assigned all 16 permissions.

**Default Super Admin credentials:**

```
Username : superadmin
Password : SuperAdmin@123
```

> Change the password immediately after first login in production.

---

## Audit Logging

Every create, update, delete, status change, role change, and permission change is automatically logged to the `audit_logs` collection with:

| Field       | Description                        |
| ----------- | ---------------------------------- |
| `userId`    | Who performed the action           |
| `action`    | Type of action (create, update...) |
| `module`    | Affected module                    |
| `oldData`   | Snapshot before change             |
| `newData`   | Snapshot after change              |
| `ipAddress` | Request IP address                 |
| `createdAt` | Timestamp                          |

---

## Error Handling

All errors follow a consistent response format:

```json
{
  "success": false,
  "timestamp": "2025-01-01T00:00:00.000Z",
  "error": "Error message here"
}
```

| Status | Meaning                        |
| ------ | ------------------------------ |
| `400`  | Validation error               |
| `401`  | Unauthorized / invalid token   |
| `403`  | Forbidden / missing permission |
| `404`  | Resource not found             |
| `409`  | Conflict / duplicate entry     |
| `429`  | Rate limit exceeded            |
| `500`  | Internal server error          |

---

## Logging

Logs are written to the `logs/` directory using **Winston Daily Rotate File**:

| File                        | Content              | Retention |
| --------------------------- | -------------------- | --------- |
| `combined-YYYY-MM-DD.log`   | All log levels       | 7 days    |
| `error-YYYY-MM-DD.log`      | Error logs only      | 7 days    |

Older files are automatically deleted and archived as `.gz`.

Console output is enabled in `development` mode only.

---

## Testing

```bash
# Run all tests with coverage
npm test
```

Tests are located in the `tests/` directory and use **Jest** + **Supertest**.

```
tests/
├── health.test.js          # Health endpoint
├── auth.test.js            # Auth endpoints
├── permission.test.js      # Permission CRUD
├── role.test.js            # Role CRUD + permission assignment
└── organization.test.js    # Organization CRUD + status
```

Coverage report is generated in the `coverage/` directory.

---

## API Documentation

Swagger UI is available in `development` and `staging` environments:

```
http://localhost:3000/api-docs
```

---

## Signals & Graceful Shutdown

| Signal    | Description                                   |
| --------- | --------------------------------------------- |
| `SIGTERM` | Graceful shutdown (production / Docker)       |
| `SIGINT`  | Graceful shutdown (Ctrl+C)                    |
| `SIGUSR2` | Graceful shutdown (nodemon restart)           |

On shutdown, the server stops accepting new connections and waits up to **5 seconds** for in-flight requests to complete before forcing exit.
