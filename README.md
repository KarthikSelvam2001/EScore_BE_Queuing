# EScore API

API to create Slack channels and invite users by email.

## Requirements

- Node.js v18+
- MongoDB
- Slack Bot Token

## Setup

```bash
# 1. Clone the repo
git clone <repo-url>
cd EScore_BE

# 2. Install dependencies
npm install

# 3. Setup environment variables
copy .env.example .env
# Fill in your values in .env

# 4. Start the server
npm run dev
```

## Scripts

| Command            | Description                      |
| ------------------ | -------------------------------- |
| `npm run dev`      | Start with nodemon (development) |
| `npm start`        | Start server (production)        |
| `npm test`         | Run tests with coverage          |
| `npm run lint`     | Run ESLint                       |
| `npm run lint:fix` | Auto-fix lint errors             |
| `npm run format`   | Format code with Prettier        |

## Environment Variables

See `.env.example` for all required variables.

| Variable                  | Description                            |
| ------------------------- | -------------------------------------- |
| `PORT`                    | Server port (default: 3000)            |
| `MONGODB_URI`             | MongoDB connection string              |
| `SLACK_BOT_TOKEN`         | Slack bot token (xoxb-...)             |
| `SLACK_SIGNING_SECRET`    | Slack signing secret                   |
| `API_KEY`                 | API key for authentication             |
| `RATE_LIMIT_MAX_REQUESTS` | Max requests per window (default: 100) |

## API Endpoints

| Method | Endpoint           | Auth      | Description          |
| ------ | ------------------ | --------- | -------------------- |
| GET    | `/api/v1/health`   | No        | Health check         |
| POST   | `/api/v1/channels` | X-API-Key | Create Slack channel |

## API Documentation

Swagger UI available at:

```
http://localhost:3000/api-docs
```

## Authentication

All protected routes require `X-API-Key` header:

```
X-API-Key: your-api-key-here
```

## Signals

| Signal    | Description                                        |
| --------- | -------------------------------------------------- |
| `SIGTERM` | Graceful shutdown (production)                     |
| `SIGINT`  | Graceful shutdown (Ctrl+C)                         |
| `SIGUSR2` | Graceful shutdown (nodemon restart in development) |
