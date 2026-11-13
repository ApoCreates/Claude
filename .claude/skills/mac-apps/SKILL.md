---
name: mac-apps
description: Recommend open-source macOS apps by category or need (productivity, dev tools, audio, video, menubar, security, etc.) from the open-source-mac-os-apps catalog of ~1,000 apps. Use when the user asks for a Mac app, a free alternative to a paid Mac app, or a reference implementation of a macOS feature.
---

# Open-source macOS apps catalog

The catalog is at `${OSS_DIR:-/opt/oss}/open-source-mac-os-apps/applications.json`, from https://github.com/serhii-londar/open-source-mac-os-apps.

If it is missing:
```bash
mkdir -p "${OSS_DIR:-/opt/oss}" && git clone --depth 1 https://github.com/serhii-londar/open-source-mac-os-apps.git "${OSS_DIR:-/opt/oss}/open-source-mac-os-apps"
```

Each entry under `applications` has `title`, `short_description`, `categories`, `repo_url`, `official_site` and `languages`. The category names are in `categories.json`.

## Lookup

```bash
J="${OSS_DIR:-/opt/oss}/open-source-mac-os-apps/applications.json"
# keyword search across title + description
python3 -c "import json,sys;q=sys.argv[1].lower();[print(f\"{a['title']}: {a['short_description']} ({a['repo_url']})\") for a in json.load(open(sys.argv[2]))['applications'] if q in (a['title']+a['short_description']).lower()]" "screenshot" "$J"
# by category, e.g. menubar
python3 -c "import json,sys;[print(a['title'],'-',a['repo_url']) for a in json.load(open(sys.argv[2]))['applications'] if sys.argv[1] in a['categories']]" menubar "$J"
# by language, e.g. swift
python3 -c "import json,sys;[print(a['title'],'-',a['repo_url']) for a in json.load(open(sys.argv[2]))['applications'] if sys.argv[1] in a['languages']]" swift "$J"
```

Before recommending an app, check that its repo is still maintained (recent commits or releases). Many entries are archived.
