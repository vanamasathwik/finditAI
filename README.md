# FindIt AI — Smart Campus Lost & Found Platform

An AI-powered Lost & Found ecosystem for educational institutions featuring **Google Gemini Vision** (with an automatic, clearly labelled Demo AI fallback), **LangGraph 6-Agent Orchestration**, **Privacy-Shielded Ownership Verification**, **QR-Based Recovery Passes**, **Campus Heatmaps**, **Natural-Language Smart Search**, and **English / Hindi / Telugu** support.

## Architecture

- **Frontend (`/client`)**: React 18, Vite, Tailwind CSS, Framer Motion, Lucide React, Recharts, `qrcode.react`
- **Backend (`/server`)**: Node.js, Express, MongoDB + Mongoose (with automatic `mongodb-memory-server` fallback if local `mongod` is offline), JWT + bcrypt, Multer image upload validation
- **Multi-Agent AI (`/server/agents`)**: LangGraph `StateGraph` coordinating 6 specialized agents:
  1. **Image Intelligence Agent** — Extracts object, category, colours, brand, visible features, and visual embeddings
  2. **Description Analysis Agent** — NLP keyword extraction, duplicate detection, and natural-language Smart Search
  3. **Smart Matching Agent** — Weighted scoring (35% image, 25% NLP, 20% attributes, 10% campus zone proximity, 10% time proximity)
  4. **Ownership Verification Agent** — Generates questions from confidential finder clues without revealing secrets; escalates uncertain/sensitive cases to Campus Admin
  5. **Notification Agent** — Real-time in-app alerts for matches, verification challenges, and collection readiness
  6. **Recovery Coordination Agent** — Suggests secure campus collection counters and issues scannable QR Recovery Passes

## Quick Start

```bash
# 1. Install dependencies
npm run install:all

# 2. Configure environment (optional: add GEMINI_API_KEY and MONGODB_URI in server/.env)
cp server/.env.example server/.env

# 3. Start both backend (port 5001) and frontend (port 5173)
npm run dev
```

## Demo Accounts (Password: `Demo@1234`)

- **Student / Claimant**: `student@campus.edu`
- **Finder**: `finder@campus.edu`
- **Campus Administrator**: `admin@campus.edu`
- **Super Admin**: `superadmin@findit.ai`

## Testing

```bash
node server/tests/e2e.test.js
npm run build --prefix client
```

