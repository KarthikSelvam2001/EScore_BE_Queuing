# OneScore — EScore API

A production-ready RESTful API built with **Node.js**, **Express**, and **MongoDB** featuring JWT authentication, role-based access control (RBAC), shop management, lend tracking, credit scoring, and full audit logging.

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
- [User Shop Mappings](#user-shop-mappings)
- [Credit Score System](#credit-score-system)
- [Lend Management](#lend-management)
- [Audit Logging](#audit-logging)
- [User Settings](#user-settings)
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

# 4. Seed default roles, permissions, and super admin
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

| Command            | Description                                  |
| ------------------ | -------------------------------------------- |
| `npm run dev`      | Start with nodemon (development)             |
| `npm start`        | Start server (production)                    |
| `npm run seed`     | Seed roles, permissions, and super admin     |
| `npm test`         | Run all tests with coverage                  |
| `npm run lint`     | Run ESLint                                   |
| `npm run lint:fix` | Auto-fix lint errors                         |
| `npm run format`   | Format code with Prettier                    |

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
| POST   | `/auth/verify-otp`      | No     | Verify OTP (4-digit)          |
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

| Method | Endpoint                        | Auth   | Description                        |
| ------ | ------------------------------- | ------ | ---------------------------------- |
| POST   | `/roles`                        | Bearer | Create a role                      |
| GET    | `/roles`                        | Bearer | List all roles                     |
| GET    | `/roles/:id`                    | Bearer | Get role by ID                     |
| PUT    | `/roles/:id`                    | Bearer | Update a role                      |
| DELETE | `/roles/:id`                    | Bearer | Delete a role                      |
| POST   | `/roles/:id/permissions`        | Bearer | Bulk assign permissions to a role  |
| PATCH  | `/roles/:id/permissions`        | Bearer | Add or remove a single permission  |

### Shops

| Method | Endpoint              | Auth   | Description                                        |
| ------ | --------------------- | ------ | -------------------------------------------------- |
| POST   | `/shops`              | Bearer | Create a shop + auto-create SHOP_OWNER user        |
| GET    | `/shops`              | Bearer | List all shops                                     |
| GET    | `/shops/:id`          | Bearer | Get shop by ID                                     |
| PUT    | `/shops/:id`          | Bearer | Update a shop                                      |
| DELETE | `/shops/:id`          | Bearer | Soft delete a shop                                 |
| PATCH  | `/shops/:id/status`   | Bearer | Update shop status (active / inactive)             |

### Users

| Method | Endpoint              | Auth   | Description                          |
| ------ | --------------------- | ------ | ------------------------------------ |
| POST   | `/users`              | Bearer | Create a user                        |
| GET    | `/users`              | Bearer | List users (scoped by role)          |
| GET    | `/users/:id`          | Bearer | Get user by ID                       |
| PUT    | `/users/:id`          | Bearer | Update a user                        |
| DELETE | `/users/:id`          | Bearer | Soft delete a user                   |
| PATCH  | `/users/:id/status`   | Bearer | Activate or deactivate a user        |
| PATCH  | `/users/settings`     | Bearer | Update logged-in user's UI settings  |

> `GET /users` supports `?isActive=true|false|all` (default: `true`) and `?roleCode=ADMIN|STAFF|SHOP_OWNER|USER|SUPER_ADMIN`

### User Shop Mappings

| Method | Endpoint                      | Auth   | Description                          |
| ------ | ----------------------------- | ------ | ------------------------------------ |
| POST   | `/user-shops`                 | Bearer | Assign shops to an ADMIN/STAFF user  |
| GET    | `/user-shops/user/:userId`    | Bearer | Get all shops mapped to a user       |
| GET    | `/user-shops/shop/:shopId`    | Bearer | Get all users mapped to a shop       |
| DELETE | `/user-shops/:id`             | Bearer | Remove a shop mapping                |

### Lends

| Method | Endpoint               | Auth   | Description                              |
| ------ | ---------------------- | ------ | ---------------------------------------- |
| POST   | `/lends`               | Bearer | Create a lend (direct, no OTP)           |
| POST   | `/lends/request-otp`   | Bearer | Send OTP to customer mobile              |
| POST   | `/lends/verify-otp`    | Bearer | Verify OTP and create lend (invoice)     |
| GET    | `/lends`               | Bearer | List lends (scoped by role)              |
| GET    | `/lends/:id`           | Bearer | Get lend by ID                           |
| POST   | `/lends/summary`       | Bearer | Get customer lend summary + credit score |

### Credit Score

| Method | Endpoint                    | Auth   | Description                        |
| ------ | --------------------------- | ------ | ---------------------------------- |
| POST   | `/credit-score/request-otp` | Bearer | Send OTP to customer mobile        |
| POST   | `/credit-score/verify-otp`  | Bearer | Verify OTP and return credit score |

### Audit Logs

| Method | Endpoint      | Auth   | Description                              |
| ------ | ------------- | ------ | ---------------------------------------- |
| GET    | `/audit-logs` | Bearer | Get paginated audit logs (SUPER_ADMIN only) |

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
  "mobileNumber": "9876543210",
  "roleCode": "SHOP_OWNER",
  "shopId": "<shopId>",
  "iat": 1720000000,
  "exp": 1720003600
}
```

**Login / Refresh Token response:**

```json
{
  "accessToken": "...",
  "refreshToken": "...",
  "user": {
    "_id": "...",
    "name": "Selvam Kumar",
    "mobileNumbers": [{ "number": "9876543210", "isPrimary": true }],
    "role": { "_id": "...", "roleName": "Shop Owner", "roleCode": "SHOP_OWNER" },
    "settings": {
      "isDark": false,
      "fontFamily": "Inter",
      "fontSize": 14,
      "colorCode": "#25D366",
      "brightness": 100,
      "isDefault": true
    },
    "isActive": true
  }
}
```

**OTP Reference:**

| Flow                  | Length  | Dev Static Bypass |
| --------------------- | ------- | ----------------- |
| Auth (forgot-password)| 4-digit | `1234`            |
| Lend (confirmation)   | 4-digit | `1234`            |
| Credit Score          | 4-digit | `1234`            |

> OTP length and static bypass value are controlled by `AUTH.OTP_LENGTH` and `AUTH.STATIC_OTP` in `src/utils/constants.js`.

---

## RBAC — Role & Permission System

Protected routes use the `authorize(permissionCode)` middleware, applied after `authenticateJwt`:

```js
router.post('/shops', authenticateJwt, authorize('shop.create'), shopController.create);
```

**Flow:**

```
Request → authenticateJwt → Load User → Load Role → Check Permissions → Authorize
```

Returns `HTTP 403` if the user's role does not have the required permission.

**Role Hierarchy:**

```
SUPER_ADMIN > ADMIN > STAFF > SHOP_OWNER > USER
```

**Role creation rules:**

| Creator       | Can create roles               |
| ------------- | ------------------------------ |
| `SUPER_ADMIN` | ADMIN, STAFF, SHOP_OWNER, USER |
| `ADMIN`       | STAFF, SHOP_OWNER              |
| `STAFF`       | SHOP_OWNER                     |

**Lend access scoped by role:**

| Role          | `GET /lends` returns            |
| ------------- | ------------------------------- |
| `SUPER_ADMIN` | All lends in the system         |
| `STAFF`       | All lends in the system         |
| `ADMIN`       | All lends under their shop      |
| `SHOP_OWNER`  | Only lends they created         |

**User access scoped by role:**

| Role          | `GET /users` returns                          |
| ------------- | --------------------------------------------- |
| `SUPER_ADMIN` | All users in the system                       |
| `ADMIN`       | Users mapped to any of their shops            |
| `STAFF`       | Users mapped to any of their shops            |

---

## Default Roles & Permissions

Run `npm run seed` to generate:

**Roles**

| Role        | Code          | Type   |
| ----------- | ------------- | ------ |
| Super Admin | `SUPER_ADMIN` | System |
| Admin       | `ADMIN`       | System |
| Staff       | `STAFF`       | System |
| Shop Owner  | `SHOP_OWNER`  | System |
| User        | `USER`        | System |

> System roles (`isSystemRole: true`) cannot be modified or deleted via the API.

**Permissions (29 defaults across 9 modules)**

| Module         | Permissions                          |
| -------------- | ------------------------------------ |
| `shop`         | `create`, `read`, `update`, `delete` |
| `user`         | `create`, `read`, `update`, `delete` |
| `role`         | `create`, `read`, `update`, `delete` |
| `permission`   | `create`, `read`, `update`, `delete` |
| `lend`         | `create`, `read`, `update`, `delete` |
| `customer`     | `create`, `read`, `update`, `delete` |
| `credit_score` | `read`                               |
| `dashboard`    | `read`                               |
| `report`       | `read`                               |
| `audit_log`    | `read`                               |

**Permissions assigned per role:**

| Role          | Permissions                                                                                                      |
| ------------- | ---------------------------------------------------------------------------------------------------------------- |
| `SUPER_ADMIN` | All permissions                                                                                                  |
| `ADMIN`       | `shop.*`, `user.*`, `role.read`, `permission.read`, `lend.*`, `customer.*`, `credit_score.read`, `dashboard.read`, `report.read` |
| `STAFF`       | `shop.read/update`, `user.read/update`, `lend.read`, `customer.read`, `dashboard.read`, `report.read`            |
| `SHOP_OWNER`  | `shop.read`, `lend.create/read/update`, `customer.create/read/update`, `credit_score.read`, `dashboard.read`     |
| `USER`        | `lend.read`, `credit_score.read`                                                                                 |

**Default Super Admin credentials:**

```
Mobile   : 0000000000
Password : SuperAdmin@123
```

> Change the password immediately after first login in production.

---

## User Shop Mappings

ADMIN and STAFF users are mapped to shops via the `user_shops` collection (not stored on the user model).

- One user can be mapped to **multiple shops**
- SHOP_OWNER gets a mapping automatically when a shop is created via `POST /shops`
- ADMIN/STAFF mappings are managed via `POST /user-shops`

**Bulk assign — accepts multiple shopIds in one call:**

```json
POST /user-shops
{
  "userId": "<adminOrStaffUserId>",
  "shopIds": ["<shopId1>", "<shopId2>"]
}
```

Already-mapped shops are silently skipped and returned in `skipped[]`.

**Role access:**

| Endpoint                   | Permission Required | Who has access              |
| -------------------------- | ------------------- | --------------------------- |
| `POST /user-shops`         | `user.update`       | SUPER_ADMIN, ADMIN          |
| `GET /user-shops/user/:id` | `user.read`         | SUPER_ADMIN, ADMIN, STAFF   |
| `GET /user-shops/shop/:id` | `shop.read`         | SUPER_ADMIN, ADMIN, STAFF   |
| `DELETE /user-shops/:id`   | `user.update`       | SUPER_ADMIN, ADMIN          |

---

## Credit Score System

Designed for shop owners to check a customer's creditworthiness via mobile OTP.

**Flow:**

```
POST /credit-score/request-otp  →  OTP sent to customer mobile (static: 1234)
POST /credit-score/verify-otp   →  OTP verified → credit score returned
```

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

---

## Lend Management

Lend records track credit extended to customers. Two creation flows are supported:

**Direct create** (`POST /lends`) — no OTP, used by ADMIN or internally.

**OTP flow:**
```
POST /lends/request-otp  →  OTP sent to customer primary mobile
POST /lends/verify-otp   →  OTP verified → lend created → invoice returned
```

**Lend Status Values:** `pending` · `completed` · `overdue`

**Aadhaar ↔ Phone Uniqueness:**
- One `aadhaarNumber` can only ever be linked to one `phoneNumber` and vice versa
- Mismatched pair returns `409 Conflict`

> `createdBy` and `shopId` are automatically set from the logged-in user's token.

---

## Audit Logging

Every mutating action is automatically logged to the `audit_logs` collection.

| Module        | Actions logged                                              |
| ------------- | ----------------------------------------------------------- |
| `auth`        | `register`, `login`, `logout`, `forgot_password`, `reset_password`, `change_password` |
| `shop`        | `create`, `update`, `delete`, `status_change`               |
| `user`        | `create`, `update`, `delete`, `status_change`, `settings_update` |
| `role`        | `create`, `update`, `delete`, `permission_change`           |
| `permission`  | `create`, `update`, `delete`                                |
| `lend`        | `create`                                                    |
| `credit_score`| `otp_request`, `credit_score_view`                          |
| `user_shop`   | `create`, `delete`                                          |

**Log fields:**

| Field       | Description                        |
| ----------- | ---------------------------------- |
| `userId`    | Who performed the action           |
| `action`    | Type of action                     |
| `module`    | Affected module                    |
| `oldData`   | Snapshot before change             |
| `newData`   | Snapshot after change              |
| `ipAddress` | Request IP address                 |
| `createdAt` | Timestamp                          |

> `GET /audit-logs` is restricted to `SUPER_ADMIN` only.

---

## User Settings

Each user has a `settings` object returned in every login and refresh token response.

| Field        | Type    | Default   | Description                  |
| ------------ | ------- | --------- | ---------------------------- |
| `isDark`     | Boolean | `false`   | Dark mode toggle             |
| `fontFamily` | String  | `Inter`   | UI font family               |
| `fontSize`   | Number  | `14`      | Font size (8–32)             |
| `colorCode`  | String  | `#25D366` | Primary color (hex)          |
| `brightness` | Number  | `100`     | Brightness level (0–100)     |
| `isDefault`  | Boolean | `true`    | `false` once user customizes |

Update via `PATCH /users/settings` with Bearer token. Only send fields you want to change.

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
├── shop.test.js            # Shop CRUD + status
├── user.test.js            # User CRUD + status + settings
├── userShop.test.js        # User shop mapping
├── lend.test.js            # Lend CRUD + OTP flow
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
