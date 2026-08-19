# Direction White Stage 2 Control App

## Local Run

```bash
npm start
```

Open:

```text
http://127.0.0.1:8788/latest.html
```

## Users

- `admin` / `arabella123`: full edit and save.
- `viewer` / `viewer123`: view only.

## Render

Use this folder as the Render web service root.

- Build command: `npm install`
- Start command: `npm start`
- Environment variables:
  - `ADMIN_PASSWORD`
  - `VIEWER_PASSWORD`

The app stores saved control data in `data/state.json` on the server runtime.
