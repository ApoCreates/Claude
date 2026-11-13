---
name: openmontage
description: Produce videos with OpenMontage, the open-source agentic video production system (explainers, documentary montages, talking heads, screen demos, podcast clips, dubs). Use when the user asks to make, edit, cut, narrate or render a video.
---

# OpenMontage

OpenMontage lives at `${OSS_DIR:-/opt/oss}/OpenMontage` (on a Mac, `~/oss/OpenMontage`).

## Make sure it is installed

```bash
OM="${OSS_DIR:-/opt/oss}/OpenMontage"
[ -x "$OM/.venv/bin/python" ] || { mkdir -p "$(dirname "$OM")" && git clone --depth 1 https://github.com/OpenMontageInc/OpenMontage.git "$OM" 2>/dev/null; (cd "$OM" && make setup); }
```

Needs Python 3.10+, FFmpeg and Node 22.23.4+.

## How to work in it

1. Before doing anything else, read `$OM/AGENT_GUIDE.md` and then `$OM/PROJECT_CONTEXT.md`. They are the operating contract, and the project's own CLAUDE.md says to read them first.
2. Treat every request as a pipeline choice. Pick one from `$OM/pipeline_defs/` (animated-explainer, documentary-montage, talking-head, screen-demo, podcast-repurpose, clip-factory, localization-dub, cinematic, and others). Then read its stage skills under `$OM/skills/pipelines/`.
3. Check which tools and providers are actually available before you promise anything:
   ```bash
   cd "$OM" && .venv/bin/python -c "from tools.tool_registry import registry; import json; registry.discover(); print(json.dumps(registry.provider_menu(), indent=2))"
   ```
4. API keys go in `$OM/.env`. They're all optional: without keys it falls back to free/offline providers (Piper TTS, stock footage if a Pexels/Pixabay key is set).
5. Get the user's approval on creative decisions (script, look, voice) before you render, as the guide requires.
6. Write finished videos somewhere the user can open, such as their project directory, not inside `/opt/oss`.

OpenMontage is AGPLv3. Don't copy its source into a closed-source project.
