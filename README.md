# Multi-AI Responder — Backend

Express.js backend for the Multi-AI Responder app. Provides REST endpoints for chatting with multiple AI providers, admin management, and usage analytics.

## Requirements
- Node.js 18+ (uses global fetch)
- npm 9+

## Getting started
```powershell
# From the backend folder
npm install
npm run dev    # starts with nodemon
# or
npm start      # starts node server.js
```
Server starts on `http://localhost:3000` by default. Override via `PORT`.

## Environment variables
Create a `.env` file in `backend/` (never commit secrets):
```
# Core
PORT=3000
NODE_ENV=development
JWT_SECRET=change_me

# Provider API keys (set the ones you use)
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=...
GOOGLE_API_KEY=...
DEEPSEEK_API_TOKEN=...
REPLICATE_API_TOKEN=...
```

Notes:
- Some providers require specific request formats. The app maps modules to the correct headers/body.
- Admin features use JWT; keep `JWT_SECRET` strong.

## Useful endpoints
- `GET /api/health` — healthcheck
- `POST /api/ask` — fan out to enabled providers
- `GET /api/modules` — public list of enabled modules for the frontend
- Admin endpoints under `/api/admin/*` for setup, login, modules, and usage

## Testing
```powershell
npm test
```
Uses `node:test` and `supertest`.

## Security
This service enables security headers and rate limiting. In production, set `NODE_ENV=production`, configure CORS to your frontend origins, and run behind a reverse proxy.

## License
MIT