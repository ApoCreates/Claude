---
name: public-apis
description: Find a free or public API for a feature (weather, maps, finance, sports, animals, anime, books, crypto, health, etc.) from the public-apis catalog of ~1,400 APIs, with auth, HTTPS and CORS info. Use when the user needs a data source or API for something they are building.
---

# Public APIs catalog

The catalog is the README of https://github.com/public-apis/public-apis, cloned at `${OSS_DIR:-/opt/oss}/public-apis/README.md`.

If it is missing:
```bash
mkdir -p "${OSS_DIR:-/opt/oss}" && git clone --depth 1 https://github.com/public-apis/public-apis.git "${OSS_DIR:-/opt/oss}/public-apis"
```

## Format

Sections are `### Category` headings. Each row looks like this:
`| [Name](url) | Description | Auth (`apiKey` / `OAuth` / No) | HTTPS (Yes/No) | CORS (Yes/No/Unknown) |`

## Lookup

```bash
F="${OSS_DIR:-/opt/oss}/public-apis/README.md"
grep -n '^### ' "$F"                                   # list categories
sed -n '/^### Weather/,/^### /p' "$F"                  # one whole category
grep -i '^| \[.*currency' "$F"                         # keyword search
grep -i '^| \[' "$F" | grep -E "\| No \| Yes \| Yes \|"   # no auth + HTTPS + CORS (browser-friendly)
```

When you recommend an API:
- Prefer ones with no auth, HTTPS and CORS for anything that runs client-side.
- The list can go stale, so open the API's docs to confirm it still works and what its limits are before you build on it.
- The rows near the top under "APIs Covered Under APILayer Suite" are sponsored placements. Don't favour them over the category listings.
