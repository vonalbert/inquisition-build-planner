# Dragon Age Inquisition Build Planner – Skill Tree Calculator

**[Open the planner →](https://vonalbert.github.io/inquisition-build-planner/)**

![Inquisition Build Planner](public/og-image.png)

Plan your Dragon Age: Inquisition character before you spend a single point.
Pick a class, choose a specialization and click through the skill trees: the planner
follows the game's rules and shows exactly what each ability and upgrade does.

## Features

- **All classes and trees**: Warrior, Rogue and Mage, their 4 base trees and 3 specializations each (21 trees, 333 skills)
- **Game rules built in**: prerequisites, one specialization, one upgrade per ability; picking an advanced skill selects the path to it when there is only one
- **Level cap aware**: points counter against the level 27 cap, with a note on how to earn extra points
- **Quickbar**: 8 slots with drag and drop, plus weapon requirement warnings
- **Quick search**: press `Ctrl+K` (or `/`) to find any skill and jump to it
- **Share and save**: every build is a link; save builds in your browser or copy them as text
- **Works on mobile**, with undo and redo (`Ctrl+Z` / `Ctrl+Y`)

## Development

React + TypeScript + Vite.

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

### Analytics (optional)

The published site can use [Cloudflare Web Analytics](https://www.cloudflare.com/web-analytics/): no cookies, no personal data,
and the build stored in the URL hash is never sent. To enable it, add the site in the Cloudflare dashboard (Web Analytics → Add a site),
copy the token from the snippet and save it on GitHub as a repository **variable** named `CF_ANALYTICS_TOKEN`
(Settings → Secrets and variables → Actions → Variables). The next deploy includes the beacon; without the variable, or in local
development, nothing is loaded.

### Google Search Console (optional)

Add a **URL prefix** property for the site URL and pick the **HTML tag** verification method.
Save only the `content="..."` value as a repository variable named `GOOGLE_SITE_VERIFICATION`;
the deploy adds the meta tag. Keep the variable afterwards: Google re-checks it from time to time.
