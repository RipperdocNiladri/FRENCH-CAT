<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# FRENCH CAT Frontend

The React/Vite application is the primary user interface. The PromptShield
FastAPI service in `../backend` handles live prompt scans and assistant chat.

## Run locally

Run the backend and frontend in **two separate PowerShell terminals**.

1. In terminal 1, start the API:
   ```powershell
   cd "F:\vs code\doomsnight\backend"
   python -m venv .venv
   .venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   if (!(Test-Path .env)) { Copy-Item .env.example .env }
   uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
   ```
2. In terminal 2, configure and start the frontend:
   ```powershell
   cd "F:\vs code\doomsnight\front end and main"
   npm install
   @'
   VITE_API_BASE_URL=/api
   PROMPTSHIELD_API_URL=http://127.0.0.1:8000
   '@ | Set-Content .env.local
   npm run dev
   ```
3. Open `http://localhost:3000` (or the URL Vite prints). Check the backend at
   `http://127.0.0.1:8000/health`, and check the frontend proxy at
   `http://localhost:3000/api/health`. Both health checks should return JSON.
   The frontend uses `/api`; Vite forwards it to `PROMPTSHIELD_API_URL`. Restart
   the Vite server after changing `.env.local`.

If the UI says it cannot reach `/api`, make sure **both terminals are still
running**, then check the two health URLs above. If the direct backend health
works but `/api/health` does not, restart the frontend so its proxy settings
take effect. When running Vite on port 3001, use
`http://localhost:3001/api/health` instead.

The public playground, homepage live inspector, dashboard scanner/simulator,
and assistant call the backend `/scan`, `/health`, and `/chat` endpoints. They
show a connection error rather than silently substituting simulated results
when the API is unavailable.

Dashboard accounts, projects, policies, API keys, scan logs, assistant
conversations, usage, and billing status are stored by the backend. Google and
Discord buttons are enabled only when the corresponding server-side OAuth
credentials and callback URLs are configured. Payment credentials and OAuth
secrets belong only in `../backend/.env`.
