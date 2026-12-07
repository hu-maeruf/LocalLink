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