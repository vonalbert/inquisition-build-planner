# Inquisition Build Planner

Build planner for Dragon Age: Inquisition (React + TypeScript + Vite).

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static output in dist/
```

## Structure

- `src/data/trees.json`: 21 trees and 333 skills
- `src/logic/build.ts`: rules (prerequisites, one specialization, one upgrade per ability, cascading removal, 8-slot quickbar)
- `src/logic/share.ts`: shareable links (`#b=...`)
- `src/components/`: SVG tree, detail panel, quickbar, saved builds
- `public/img/`: icons as `<class>/<tree>/<skill>.png`, plus `logo.png` per tree. Tree ids are slugs (`weapon-and-shield`), skill ids are `<tree>/<skill>` (`weapon-and-shield/shield-wall`)

## Deploy (GitHub Pages)

`.github/workflows/deploy.yml` builds and publishes the site on every push to `main`.
It sets `BASE_PATH=/<repo-name>/`, so the app works under `https://<user>.github.io/<repo-name>/`.

One-time setup on GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
