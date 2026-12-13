# The Aigency — Live Rounds

A live, two-team quiz for training rooms. Static site, no build step.

- `index.html` — phone screen. Trainees scan the QR code, enter a name, and are placed in Team Sunrise or Team Dusk.
- `host.html` — trainer screen, for the projector. Shows the join code, runs the timer, reveals answers and the winner.
- `js/questions.js` — three packs of ten questions, one per training day. Edit this file to change the content.

## Running a round

1. Open `/host` on the projector laptop. Pick the day, wait for names to appear, press **Start the round** (or Space).
2. Space or → moves on: close answers, next question, reveal the winner.
3. Refreshing either screen is safe; the game resumes. **New game** issues a fresh code.

Rehearse alone with `/host?demo=8`, which adds eight practice players that answer by themselves.

## Scoring

A right answer scores 500 to 1,000 points depending on speed, plus 100 from the third right answer in a row.
A team's score is the average of its players, so uneven teams stay fair. A tie is settled on accuracy, then on speed.

## How it talks

Phones and the trainer screen exchange messages over Supabase Realtime broadcast (publishable key in `js/common.js`).
No database tables are used and nothing is stored on a server; the trainer's browser holds the game.
