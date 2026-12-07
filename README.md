# LocalLink

## Install dependencies (Windows)

From the repository root, run:

```powershell
.\setup.ps1
```

The script creates `.venv` if needed, installs backend packages from
`requirements.txt`, and installs the frontend packages with `npm ci` using
`frontend/package-lock.json`. It requires Python and Node.js/npm to be installed.
It does not create or modify `.env` files or install the ILMU API key.

## Run locally

1. Configure `ILMU_API_KEY` in the dotenv file used by the backend.
2. In one PowerShell terminal, start the API:

   ```powershell
   Set-Location backend
   ..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
   ```

3. In another terminal, start the frontend:

   ```powershell
   Set-Location frontend
   npm run dev
   ```

The Vite development server proxies `/api` requests to `http://127.0.0.1:8000`.
To use a different backend address, set `VITE_API_PROXY_TARGET` in
`frontend/.env.local`.

## Current user flow

Visitors can create a session or join one using an invite link or session code.
The creator can copy an invite link, both participants can exchange translated
messages, and either participant can close the session. Accounts are not
required; participant tokens are kept in the current browser session.