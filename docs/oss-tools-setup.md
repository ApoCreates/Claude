# Shared open-source tools

| Repo | What it is | Claude skill |
|---|---|---|
| [OpenMontage](https://github.com/OpenMontageInc/OpenMontage) | Agentic video production system (Python + Remotion), AGPLv3 | `openmontage` |
| [public-apis](https://github.com/public-apis/public-apis) | Catalog of ~1,400 free/public APIs | `public-apis` |
| [open-source-mac-os-apps](https://github.com/serhii-londar/open-source-mac-os-apps) | Catalog of ~1,000 open-source macOS apps | `mac-apps` |

The skills live in `.claude/skills/`. They look for the repos in `$OSS_DIR`, which defaults to `/opt/oss`.

## Cloud sessions

The Default cloud environment's setup script clones all three into `/opt/oss` and runs `make setup` for OpenMontage. Every new session gets them; the install takes about 2 minutes at container start. If the OpenMontage step fails, the log is at `/tmp/openmontage-setup.log`.

## Mac

You need [Homebrew](https://brew.sh) first. Then install the prerequisites:

```bash
brew install python@3.12 ffmpeg node@22 git
```

Clone the three repos into `~/oss`:

```bash
mkdir -p ~/oss && cd ~/oss && for r in public-apis/public-apis serhii-londar/open-source-mac-os-apps OpenMontageInc/OpenMontage; do git clone --depth 1 "https://github.com/$r.git"; done
```

Set up OpenMontage. This creates `.venv`, installs the Remotion composer, Piper TTS, and makes `.env`:

```bash
cd ~/oss/OpenMontage && make setup
```

Point the skills at `~/oss` (add this line to `~/.zshrc`):

```bash
echo 'export OSS_DIR="$HOME/oss"' >> ~/.zshrc
```

To use the skills in every project, not just this repo, copy them to your user skills folder:

```bash
mkdir -p ~/.claude/skills && cp -R .claude/skills/openmontage .claude/skills/public-apis .claude/skills/mac-apps ~/.claude/skills/
```

(Run that from inside this repo's checkout.)

Optional: add API keys to `~/oss/OpenMontage/.env` (FAL, ElevenLabs, Pexels and others) to unlock more video, image and voice providers. Every key is optional.

To update later:

```bash
for d in ~/oss/*/; do git -C "$d" pull --ff-only; done
```
