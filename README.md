# LocalLink

LocalLink helps two people communicate across languages in a shared, private
conversation. Messages are translated with context, with explanations and
suggested replies when available.

## Features

- Create or join a two-person session using a code, invite link, or QR code.
- Choose a conversation context and language from 13 options.
- Chat with translations, context, and suggested replies.
- Responsive interface and installable PWA; no account required.

## Live Demo

[LocalLink](https://local-link-henna-seven.vercel.app/)

## Screenshots

Replace these image paths with screenshots as the interface evolves.

### Landing page

![Landing page screenshot placeholder](docs/images/landing-page.png)

### Choosing a context

![Context selection screenshot placeholder](docs/images/context-selection.png)

### In-session conversation

![Session conversation screenshot placeholder](docs/images/session-chat.png)

![Session conversation screenshot placeholder](docs/images/session-chat-2.png)

### Responsive design

![Desktop, tablet, and mobile layout placeholder](docs/images/responsive-design.png)

## Run locally (Windows)

1. Install dependencies from the repository root:

   ```powershell
   .\setup.ps1
   ```

2. Copy `backend/.env.example` to `backend/.env` and add your `ILMU_API_KEY`.
3. Start the API in one terminal:

   ```powershell
   Set-Location backend
   ..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
   ```

4. Start the frontend in another terminal:

   ```powershell
   Set-Location frontend
   npm run dev
   ```

Vite proxies `/api` to `http://127.0.0.1:8000`. Set
`VITE_API_PROXY_TARGET` in `frontend/.env.local` to use another backend address.

## Diagnostics and PWA

Run local database, configuration, and health checks from `backend`:

```powershell
..\.venv\Scripts\python.exe check.py
```

Add `--check-ilmu` to make one live translation request (may use API quota).
The PWA caches the app shell, not API data; sessions and messages require a
network connection. Test installation with `npm run build` and `npm run preview`
from `frontend`.

## Future improvements

- Add voice-to-voice translation.
- Build dedicated iOS and Android mobile apps.
