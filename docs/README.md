# BeamDrop Documentation Site

This directory contains the static **VitePress** documentation website deployed independently to **GitHub Pages** via `.github/workflows/docs.yml`.

## Dependency Separation

Documentation dependencies (`vitepress`) are isolated inside `docs/package.json` and `docs/package-lock.json` so they do not affect the Tauri 2 desktop application dependencies, `package-lock.json`, or desktop CI/release installers (`.github/workflows/ci.yml` and `.github/workflows/release.yml`).

Convenience scripts are also exposed from the repository root `package.json`:

```bash
# Install VitePress documentation dependencies (only needed once)
npm run docs:install

# Start local hot-reload docs server
npm run docs:dev

# Build production static HTML/CSS/JS bundle into docs/.vitepress/dist
npm run docs:build

# Preview the built production documentation site locally
npm run docs:preview
```

Or run directly from `docs/`:

```bash
npm --prefix docs ci
npm --prefix docs run dev
npm --prefix docs run build
npm --prefix docs run preview
```

## GitHub Pages Base Path

`docs/.vitepress/config.ts` defaults to `DOCS_BASE=/Local-Send-Desktop/` for GitHub project Pages (`https://adityaudai1234-blip.github.io/Local-Send-Desktop/`).

To test or deploy under a root custom domain locally:

```bash
DOCS_BASE=/ npm run docs:build
```

## Legacy Repository Guides

Legacy standalone markdown files referenced by the repository root `README.md` (`INSTALLATION_GUIDE.md`, `USER_GUIDE.md`, `DEVELOPER_GUIDE.md`, `REAL_WORLD_TEST_CHECKLIST.md`, `RELEASE_CHECKLIST.md`) are preserved untouched and excluded from VitePress page compilation via `srcExclude`.

## Adding Real Screenshots

Pages such as `/overview/screenshots`, `/user-guide/interface`, and `/user-guide/pairing` currently display honest `ScreenshotPlaceholder` components instead of fabricated screenshots. Once you capture real BeamDrop desktop PNGs:

1. Save the PNG images into `docs/public/screenshots/` (for example `dashboard.png`, `pairing-qr.png`).
2. Replace the `<ScreenshotPlaceholder ... />` tags in the corresponding `.md` files with standard Markdown images such as `![BeamDrop Dashboard](/screenshots/dashboard.png)`.
3. Run `npm run docs:build` to verify all links and static assets resolve cleanly.
