# Merchant Health Dashboard

A unified merchant intelligence hub for TAMs to monitor Cash App Pay and Afterpay merchant health, with AI-powered recommendations.

## Tech Stack

- React 18 + TypeScript
- Next.js (App Router)
- Tailwind CSS
- shadcn/ui components
- Recharts for charts
- Lucide React for icons
- FastAPI backend (Python) with Snowflake integration

## Getting Started

### 1. Start the Backend

The backend is a FastAPI server that queries Snowflake for merchant data.

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload
```

The API server runs at `http://localhost:8000` by default.

### 2. Start the Frontend

```bash
# Copy the example env file and adjust if needed
cp .env.local.example .env.local

npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the dashboard.

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | URL of the FastAPI backend |

## Features

- Merchant search by ID, token, or name
- Combined health score with 360° merchant view
- Cash App Pay and Afterpay product health cards
- ASR trends, GPV tracking, error code analysis, dispute rates
- AI-powered recommendations
- Support case tracking
- Feature adoption and opportunities analysis

## Architecture

```
Frontend (Next.js :3000)  →  Backend (FastAPI :8000)  →  Snowflake
```

The frontend calls the backend REST API to fetch merchant data. If the backend is not running, the UI displays a clear error message with instructions to start it.
