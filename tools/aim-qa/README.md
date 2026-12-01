# Camera aiming QA

Tests the phone's point-the-camera reading (`gm-user.html`, the code between `// @cv-begin` and `// @cv-end`) on
simulated phone shots of the TV, and scores each one against where it really points. Re-run it after changing the
office's look or the reading code.

## 1. Frames (once per look change)
Serve the repo (`python -m http.server 8777` in the repo root) and open each URL in a 1920 x 1080 browser window
(device pixel ratio 1). Save a screenshot of each into this folder.
`relay=0` keeps the page off the live relay.

| file | URL | what it is |
|---|---|---|
| `f1.png` .. `f4.png` | `gm-office.html?relay=0&hour=9.5&day=2` (vary `hour` / `day`) | the TV during the day, people in |
| `f5.png` | `gm-office.html?relay=0&hour=18.5&day=1` | evening (shots from it are tagged `-night`) |
| `fref.png` | `gm-office.html?relay=0&people=0&hour=11&scale=4` | the empty office, as the phone renders it for its reference |

## 2. Shots
`python sim.py 400 150 23` writes 400 close shots (0.45-1.3 m from a 75" TV) and 150 far ones (1.4-2.6 m) to
`shots/` with `shots.json` (the truth). Phones held portrait or landscape, with angle, roll, blur, shake, glare,
exposure, noise and JPEG. The last number is the random seed.

## 3. Run
- `node run.js ../../gm-user.html all` gives right (within 4 office px), 4-8 px, wrong, nothing, and time, per distance.
- Add `v` at the end to list every shot that wasn't right.
- `node cal.js ../../gm-user.html` shows how the furniture fit's score splits right from wrong, which sets
  `findScene`'s threshold (0.55).

Results on 2026-12-01 (550 shots, seed 23):

| | close | far |
|---|---|---|
| live method (markers only) | 15.5% right, 19 wrong | 57% right, 11 wrong |
| this (furniture, then markers, both checked) | 91% right, 0 wrong | 91% right, 1 wrong (8 px) |

Shots are simulated, so a real phone will do somewhat worse. The camera's view of a real TV adds pixel-grid
moiré, banding and stronger glare.
