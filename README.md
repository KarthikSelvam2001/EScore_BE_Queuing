# OneScore — EScore API

A production-ready RESTful API built with **Node.js**, **Express**, and **MongoDB** featuring JWT authentication, role-based access control (RBAC), organization management, lend tracking, credit scoring, and full audit logging.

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
- [Seeded Sample Data](#seeded-sample-data)
- [Credit Score System](#credit-score-system)
- [Audit Logging](#audit-logging)
- [Error Handling](#error-handling)
- [Logging](#logging)
- [Testing](#testing)
- [API Documentation](#api-documentation)
- [Signals & Graceful Shutdown](#signals--graceful-shutdown)

---

## Tech Stack

| Layer          | Technology                                               |
| -------------- | -------------------------------------------------------- |
| Runtime        | Node.js v18+                                             |
| Framework      | Express.js v4                                            |
| Database       | MongoDB (Mongoose v9)                                    |
| Authentication | JWT (Access + Refresh Token)                             |
| Validation     | express-validator                                        |
| Documentation  | Swagger UI (swagger-jsdoc)                               |
| Logging        | Winston + Daily Rotate File                              |
| Testing        | Jest + Supertest                                         |
| Security       | Helmet, CORS, express-mongo-sanitize, express-rate-limit |
| Code Quality   | ESLint, Prettier                                         |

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

# 4. Seed default roles, permissions, and all sample data
npm run seed

# 5. Start the development server
npm run dev
```

---

## Environment Variables

Copy `.env.example` to `.env` and fill in the values.

| Variable                  | Required | Default       | Description                               |
| ------------------------- | -------- | ------------- | ----------------------------------------- |
| `NODE_ENV`                | No       | `development` | Environment (`development`, `production`) |
| `PORT`                    | No       | `3000`        | Server port                               |
| `API_VERSION`             | No       | `v1`          | API version prefix                        |
| `MONGODB_URI`             | Yes      | —             | MongoDB connection string                 |
| `JWT_SECRET`              | Yes      | —             | Secret for signing access tokens          |
| `JWT_REFRESH_SECRET`      | Yes      | —             | Secret for signing refresh tokens         |
| `RATE_LIMIT_WINDOW_MS`    | No       | `900000`      | Rate limit window in ms (15 min)          |
| `RATE_LIMIT_MAX_REQUESTS` | No       | `100`         | Max requests per window                   |
| `ALLOWED_ORIGINS`         | No       | `*`           | Comma-separated allowed CORS origins      |
| `LOG_LEVEL`               | No       | `info`        | Winston log level                         |

---

## Scripts

| Command            | Description                                     |
| ------------------ | ----------------------------------------------- |
| `npm run dev`      | Start with nodemon (development)                |
| `npm start`        | Start server (production)                       |
| `npm run seed`     | Seed roles, permissions, orgs, and sample users |
| `npm test`         | Run all tests with coverage                     |
| `npm run lint`     | Run ESLint                                      |
| `npm run lint:fix` | Auto-fix lint errors                            |
| `npm run format`   | Format code with Prettier                       |

---

## API Overview

Base URL: `http://localhost:3000/api/v1`

### Health

| Method | Endpoint  | Auth | Description  |
| ------ | --------- | ---- | ------------ |
| GET    | `/health` | No   | Health check |

### Auth

| Method | Endpoint                | Auth   | Description                   |
| ------ | ----------------------- | ------ | ----------------------------- |
| POST   | `/auth/register`        | No     | Register a new user           |
| POST   | `/auth/login`           | No     | Login, returns tokens         |
| POST   | `/auth/refresh-token`   | No     | Rotate access & refresh token |
| POST   | `/auth/forgot-password` | No     | Send OTP to mobile            |
| POST   | `/auth/verify-otp`      | No     | Verify OTP                    |
| POST   | `/auth/reset-password`  | No     | Reset password via OTP        |
| POST   | `/auth/change-password` | Bearer | Change password (logged in)   |
| POST   | `/auth/logout`          | Bearer | Logout, invalidate token      |
| GET    | `/auth/validate-token`  | Bearer | Validate access token         |

### Permissions

| Method | Endpoint               | Auth   | Description              |
| ------ | ---------------------- | ------ | ------------------------ |
| POST   | `/permissions/default` | Bearer | Seed default permissions |
| POST   | `/permissions`         | Bearer | Create a permission      |
| GET    | `/permissions`         | Bearer | List all permissions     |
| GET    | `/permissions/:id`     | Bearer | Get permission by ID     |
| PUT    | `/permissions/:id`     | Bearer | Update a permission      |
| DELETE | `/permissions/:id`     | Bearer | Delete a permission      |

### Roles

| Method | Endpoint                 | Auth   | Description                  |
| ------ | ------------------------ | ------ | ---------------------------- |
| POST   | `/roles`                 | Bearer | Create a role                |
| GET    | `/roles`                 | Bearer | List all roles               |
| GET    | `/roles/:id`             | Bearer | Get role by ID               |
| PUT    | `/roles/:id`             | Bearer | Update a role                |
| DELETE | `/roles/:id`             | Bearer | Delete a role                |
| POST   | `/roles/:id/permissions` | Bearer | Assign permissions to a role |

### Organizations

| Method | Endpoint                    | Auth   | Description                 |
| ------ | --------------------------- | ------ | --------------------------- |
| POST   | `/organizations`            | Bearer | Create an organization      |
| GET    | `/organizations`            | Bearer | List all organizations      |
| GET    | `/organizations/:id`        | Bearer | Get organization by ID      |
| PUT    | `/organizations/:id`        | Bearer | Update an organization      |
| DELETE | `/organizations/:id`        | Bearer | Soft delete an organization |
| PATCH  | `/organizations/:id/status` | Bearer | Update organization status  |

### Users

| Method | Endpoint           | Auth   | Description                  |
| ------ | ------------------ | ------ | ---------------------------- |
| PATCH  | `/users/settings`  | Bearer | Update logged-in user settings |

### Lends

| Method | Endpoint     | Auth   | Description                                    |
| ------ | ------------ | ------ | ---------------------------------------------- |
| POST   | `/lends`     | Bearer | Create a lend record for a customer            |
| GET    | `/lends`     | Bearer | List lends (filtered by role — see RBAC below) |
| GET    | `/lends/:id` | Bearer | Get lend by ID                                 |

### Audit Logs

| Method | Endpoint       | Auth   | Description                          |
| ------ | -------------- | ------ | ------------------------------------ |
| GET    | `/audit-logs`  | Bearer | Get paginated audit logs (SUPER_ADMIN only) |

### Credit Score

| Method | Endpoint                    | Auth   | Description                        |
| ------ | --------------------------- | ------ | ---------------------------------- |
| POST   | `/credit-score/request-otp` | Bearer | Send OTP to customer mobile        |
| POST   | `/credit-score/verify-otp`  | Bearer | Verify OTP and return credit score |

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

**JWT Payload (decoded):**

```json
{
  "sub": "<userId>",
  "username": "selvam_shopowner",
  "roleCode": "SHOP_OWNER",
  "organizationId": "<orgId>",
  "iat": 1720000000,
  "exp": 1720003600
}
```

**Login / Refresh Token response includes populated `user` object:**

```json
{
  "accessToken": "...",
  "refreshToken": "...",
  "user": {
    "_id": "...",
    "name": "Selvam",
    "username": "selvam_shopowner",
    "mobileNumber": "+11000000030",
    "email": "selvam@colorcraft.com",
    "role": { "_id": "...", "roleName": "Shop Owner", "roleCode": "SHOP_OWNER" },
    "organization": { "_id": "...", "name": "ColorCraft Paints Pvt Ltd", "code": "COLORCRAFT" },
    "settings": {
      "isDark": false,
      "fontFamily": "Inter",
      "fontSize": 14,
      "colorCode": "#1976D2",
      "brightness": 100,
      "isDefault": true
    },
    "isActive": true
  }
}
```

**OTP Expiry (forgot-password flow):** 5 minutes

> In `development` mode, OTP `123456` is accepted as a static bypass for `/auth/verify-otp`.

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

**Lend access is filtered by role — no permission code required, scoped by identity:**

| Role                  | `GET /lends` returns               |
| --------------------- | ---------------------------------- |
| `SUPER_ADMIN`         | All lends in the system            |
| `ORG_ADMIN` / `ADMIN` | All lends under their organization |
| `SHOP_OWNER`          | Only lends they personally created |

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

> System roles (`isSystemRole: true`) cannot be modified or deleted via the API.

**Permissions (21 defaults across 6 modules)**

| Module         | Permissions                          |
| -------------- | ------------------------------------ |
| `organization` | `create`, `read`, `update`, `delete` |
| `user`         | `create`, `read`, `update`, `delete` |
| `role`         | `create`, `read`, `update`, `delete` |
| `permission`   | `create`, `read`, `update`, `delete` |
| `credit_score` | `read`                               |
| `lend`         | `create`, `read`, `update`, `delete` |

**Permissions assigned per role:**

| Role          | Permissions                                                                                  |
| ------------- | -------------------------------------------------------------------------------------------- |
| `SUPER_ADMIN` | All 21 permissions                                                                           |
| `ORG_ADMIN`   | `organization.read/update`, `user.create/read/update/delete`, `role.read`, `permission.read` |
| `ADMIN`       | `organization.read`, `user.create/read/update`, `role.read`, `permission.read`               |
| `SHOP_OWNER`  | `organization.read`, `user.read`                                                             |
| `USER`        | `organization.read`, `user.read`                                                             |

**Default Super Admin credentials:**

```
Username : superadmin
Password : SuperAdmin@123
```

> Change the password immediately after first login in production.

---

## Seeded Sample Data

Running `npm run seed` also creates the following sample organizations and users for testing. The seeder is **idempotent** — safe to run multiple times.

**Sample Organizations**

| Name                      | Code         | Email                      | Phone        | Status |
| ------------------------- | ------------ | -------------------------- | ------------ | ------ |
| ColorCraft Paints Pvt Ltd | `COLORCRAFT` | admin@colorcraft.com       | +11000000001 | active |
| PrimePlus Dealers         | `PRIMEPLUS`  | admin@primeplusdealers.com | +11000000002 | active |

**Sample Users**

| Role         | Username          | Mobile       | Password      | Organization |
| ------------ | ----------------- | ------------ | ------------- | ------------ |
| `ORG_ADMIN`  | rajan_orgadmin    | +11000000010 | OrgAdmin@123  | ColorCraft   |
| `ORG_ADMIN`  | meena_orgadmin    | +11000000011 | OrgAdmin@123  | PrimePlus    |
| `ADMIN`      | arjun_admin       | +11000000020 | Admin@123     | ColorCraft   |
| `ADMIN`      | priya_admin       | +11000000021 | Admin@123     | PrimePlus    |
| `SHOP_OWNER` | selvam_shopowner  | +11000000030 | ShopOwner@123 | ColorCraft   |
| `SHOP_OWNER` | kavitha_shopowner | +11000000031 | ShopOwner@123 | PrimePlus    |
| `USER`       | dinesh_user       | +11000000040 | User@123      | ColorCraft   |
| `USER`       | lakshmi_user      | +11000000041 | User@123      | PrimePlus    |

---

## Credit Score System

The credit score flow requires **Bearer token authentication** and is designed for shop owners to check a customer's creditworthiness via mobile OTP.

**Flow:**

```
POST /credit-score/request-otp  →  OTP sent to customer mobile (static: 1234)
POST /credit-score/verify-otp   →  OTP verified → credit score returned
```

> The OTP for credit score is always `1234` (static, for development/demo).  
> If the customer does not exist, a new customer record is created automatically on `request-otp`.

**Score Formula:**

```
creditScore = max(0, 100 - overdue_lends × 10)
```

**Score Labels:**

| Range  | Label     |
| ------ | --------- |
| 81–100 | Excellent |
| 61–80  | Good      |
| 41–60  | Fair      |
| 21–40  | Poor      |
| 0–20   | Very Poor |

**Lend Breakdown Ranges returned in response:**

| Label                | Range             |
| -------------------- | ----------------- |
| Less than ₹10,000    | ₹0 – ₹9,999       |
| ₹10,000 – ₹50,000    | ₹10,000 – ₹50,000 |
| Greater than ₹50,000 | ₹50,001+          |

---

## Lend Management

Lend records are created by authenticated users (typically `SHOP_OWNER`) to track credit extended to customers.

**Validation Rules:**

| Field           | Rule                                               |
| --------------- | -------------------------------------------------- |
| `aadhaarNumber` | Exactly 12 numeric digits                          |
| `endDate`       | Must be a future date (ISO 8601)                   |
| `lendAmount`    | Must be > 0 and ≤ `totalAmount`                    |
| `totalAmount`   | Must be > 0                                        |
| `phoneNumber`   | Valid mobile number — used to find/create customer |
| `confirmed`     | Must be `true` to submit                           |

**Aadhaar ↔ Phone Uniqueness:**

- One `aadhaarNumber` can only ever be linked to one `phoneNumber`
- One `phoneNumber` can only ever be linked to one `aadhaarNumber`
- Submitting a mismatched pair returns `409 Conflict`

**Lend Status Values:** `pending` · `completed` · `overdue`

> `createdBy` and `organizationId` are automatically set from the logged-in user's token.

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

| File                      | Content         | Retention |
| ------------------------- | --------------- | --------- |
| `combined-YYYY-MM-DD.log` | All log levels  | 7 days    |
| `error-YYYY-MM-DD.log`    | Error logs only | 7 days    |

Older files are automatically deleted and archived as `.gz`.

Console output is enabled in `development` mode only.

---

## User Settings

Each user has a `settings` object stored on their profile, returned in every login and refresh token response.

| Field        | Type    | Default    | Description                        |
| ------------ | ------- | ---------- | ---------------------------------- |
| `isDark`     | Boolean | `false`    | Dark mode toggle                   |
| `fontFamily` | String  | `Inter`    | UI font family                     |
| `fontSize`   | Number  | `14`       | Font size (8–32)                   |
| `colorCode`  | String  | `#1976D2`  | Primary color (hex)                |
| `brightness` | Number  | `100`      | Brightness level (0–100)           |
| `isDefault`  | Boolean | `true`     | `false` once user customizes       |

Update via `PATCH /users/settings` with Bearer token. Only send fields you want to change.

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
├── organization.test.js    # Organization CRUD + status
├── lend.test.js            # Lend CRUD
└── creditScore.test.js     # Credit score flow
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

| Signal    | Description                             |
| --------- | --------------------------------------- |
| `SIGTERM` | Graceful shutdown (production / Docker) |
| `SIGINT`  | Graceful shutdown (Ctrl+C)              |
| `SIGUSR2` | Graceful shutdown (nodemon restart)     |

On shutdown, the server stops accepting new connections and waits up to **5 seconds** for in-flight requests to complete before forcing exit.
