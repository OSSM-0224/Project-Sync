# ProjectSync

A full-stack developer dashboard for writing project details once, generating platform-tailored copy with Google Gemini, tracking sync status across five job portals (**Naukri, Internshala, Superset, Cutshort, LinkedIn**), and safely autofilling forms using a companion **Chrome Extension (Manifest V3)**.

> **Safe semi-automatic workflow:** Job portals do not offer public APIs for updating projects. ProjectSync never stores portal passwords, never runs headless bots, and never auto-submits forms. You always review the autofilled content and click **Submit** yourself.

## Folder Structure

```
.
├── server.ts                         # Express entry point (mounts Vite in dev, serves /dist in prod)
├── server/
│   ├── config/                       # Env loader & MongoDB/local DB connector
│   ├── data/                         # Default 5 platform templates & persistent local JSON store
│   ├── models/                       # Mongoose schemas (User, Project, Platform, PlatformContent, SyncStatus)
│   ├── repositories/                 # Unified repository layer (MongoDB or persistent local store)
│   ├── middleware/                   # JWT auth, Zod validation, centralized error handler
│   ├── services/                     # Auth, projects, platforms, content, sync, Gemini AI, GitHub import
│   ├── controllers/                  # Express route handlers + Zod schemas
│   ├── routes/                       # REST API routes (/api/*)
│   └── seed.ts                       # CLI seed script for the 5 platform templates
├── src/
│   ├── App.tsx                       # Auth gate & responsive sidebar shell
│   ├── index.css                     # Tailwind v4 dark theme with orange accent
│   ├── shared/                       # API client, types, Toast, StatusBadge, Sidebar, TopBar, etc.
│   └── features/
│       ├── auth/                     # Signup / Login / in-memory JWT AuthContext
│       ├── dashboard/                # KPI overview, recent projects, platform coverage
│       ├── projects/                 # CRUD list, form modal, GitHub import, AI copy workspace
│       ├── platforms/                # Edit platform templates, tone, limits, field mappings
│       ├── sync/                     # Project × Platform sync matrix
│       └── settings/                 # Profile, staged payload preview, JSON export, extension file viewer
├── extension/                        # Chrome Extension (Manifest V3)
│   ├── manifest.json
│   ├── selectors.js                  # Centralized CSS selectors for all 5 platforms
│   ├── background.js                 # Service worker (session-only auth + API calls)
│   ├── content.js                    # Platform detector, React-safe input filler, post-submit prompt
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
└── .env.example
```

## Setup Steps

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Variables:
- `GEMINI_API_KEY` — Required for AI-rewritten project descriptions per platform.
- `MONGODB_URI` — Optional MongoDB connection string (e.g. `mongodb://127.0.0.1:27017/projectsync`). If omitted, ProjectSync automatically uses its built-in persistent local JSON store (`.data/projectsync.json`).
- `JWT_SECRET` — Optional signing secret (a random 32-byte key is generated automatically if unset).
- `APP_URL` — Optional hosted URL added to the CORS allowlist.
- `CORS_ORIGINS` — Optional comma-separated extra origins.

### 3. Seed the 5 platform templates
```bash
npm run seed
```
This ensures **Naukri**, **Internshala**, **Superset**, **Cutshort**, and **LinkedIn** exist with pre-configured URLs, field mappings, character limits, and tones.

### 4. Run the full-stack app (Express API + Vite frontend)
```bash
npm run dev
```
Open `http://localhost:3000`.

For a production build:
```bash
npm run build
npm start
```

### 5. Load the Chrome Extension (Manifest V3)
1. Open Chrome and navigate to `chrome://extensions`.
2. Toggle **Developer mode** ON (top right).
3. Click **Load unpacked**.
4. Select the `extension/` directory in this repository.
5. Pin **ProjectSync Autofill**, open the popup, verify the **Dashboard API URL** (`http://localhost:3000` or your deployed URL), and sign in with your dashboard email and password.
6. In the dashboard, open any project, pick a platform, click **Generate for platform**, save, and click **Send to extension**.
7. Open the platform's project edit page in Chrome, open the extension popup, and click **Autofill**. Review the values and click **Submit** manually — the extension then asks **Mark as updated?** and syncs status back to your dashboard.

## How to Update `selectors.js` When a Job Site Changes Its UI
Job portals frequently rename CSS classes and wrapper IDs. All selectors live in one file: `extension/selectors.js`.

1. Open the job platform's **Add / Edit Project** form in Chrome.
2. Right-click the input field (for example, *Project Title* or *Description*) and choose **Inspect**.
3. Prefer stable attributes such as:
   - `id` (`input#projectTitle`)
   - `name` (`textarea[name="description"]`)
   - `placeholder` (`input[placeholder*="Project title" i]`)
   - `data-testid` (`input[data-testid="project-name"]`)
4. Open `extension/selectors.js`, locate the platform key (`naukri`, `internshala`, `superset`, `cutshort`, or `linkedin`), and add your new selector **at the top** of the field's array. ProjectSync tries selectors in order and fills the first visible, enabled match.
5. Go to `chrome://extensions`, click the reload icon on **ProjectSync Autofill**, refresh the job portal tab, and test autofill again.
