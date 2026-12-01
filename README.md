# Implicit Association Test

A five-block Implicit Association Test (IAT) built with React + TypeScript + Vite.
It compiles to plain static HTML/JS/CSS, so it runs on GitHub Pages or as a single
`index.html` you can open by double-clicking. There is no backend: everything happens in the browser.

Included tests:

| Test | Groups | Evaluations | Stimuli |
|---|---|---|---|
| **Race** (default example) | Black people vs White people | Good vs Bad | first names + words |
| **Age** | Old people vs Young people | Good vs Bad | emoji icons + words |
| **Muslim** | Muslims vs Other people | Good vs Bad | first names + words |

## Commands

```bash
npm install            # once
npm run dev            # local dev server at http://localhost:5173
npm test               # unit tests (design, scoring, test files)
npm run build          # -> dist/          multi-file site for GitHub Pages
npm run build:single   # -> dist-single/   ONE self-contained index.html (for submitting a file)
```

## Putting it on GitHub Pages

1. Create a GitHub repository and push this folder to the `main` branch.
2. In the repo: **Settings → Pages → Source: GitHub Actions**.
3. Every push to `main` runs `.github/workflows/deploy.yml`, which tests, builds and publishes the site.
   The link will be `https://<your-user>.github.io/<repo-name>/`.

Direct links to a test work too: `.../#/race`, `.../#/age`, `.../#/muslim`.

## Adding or changing a test

Each test is one folder under `tests/`. The app finds them automatically; there is no list to update.

```
tests/
  race/test.json
  age/test.json
  muslim/test.json
  my-new-test/            ← copy tests/_template and rename it
    test.json
    images/               ← optional: images used by this test
  _template/test.json     ← folders starting with "_" are ignored
images/                   ← optional: images shared by several tests
```

Items can be text, emoji or images, mixed freely:

```json
"items": [
  "Jamal",
  { "emoji": "👴", "alt": "Old man" },
  { "image": "images/face-01.jpg", "alt": "Face of an older woman" },
  { "image": "/images/shared.png", "alt": "From the top-level images folder" }
]
```

The rest of `test.json`:

- `targets`: the two social groups. `targets[0]` appears on the left in block 1 when counterbalancing is off.
- `attributes`: the two evaluations. `attributes[0]` (Good) is always on the left.
- `bias.favoredTarget`: the label of the group commonly associated with `attributes[0]`. This defines
  which pairing is *congruent*. A positive D score means that association.
- `bias.description`: paragraphs for the introduction page. `bias.caveats`: test-specific points shown on the results page.
- `reference` (optional): published mean/SD of D, used for the "compared with others" section.
- `blocks` (optional): trial counts. Defaults: 5 practice at the start of each block; 15 / 15 / 25 / 20 / 25 trials.
- `counterbalance` (optional, default `true`): randomly decide whether the congruent pairing comes in block 3 or 5.

VS Code autocompletes and checks these fields through `tests/test.schema.json`. If a file has a
mistake, the home page shows a red card that lists every problem.

## The procedure

| Block | Left | Right | Trials | Used for score |
|---|---|---|---|---|
| 1 | Black people | White people | 15 (5 practice) | no |
| 2 | Good | Bad | 15 (5 practice) | no |
| 3 | Black people + Good | White people + Bad | 25 (5 practice) | yes |
| 4 | White people | Black people | 20 (5 practice) | no |
| 5 | White people + Good | Black people + Bad | 25 (5 practice) | yes |

This is the order shown above. With counterbalancing, half of the participants get the groups swapped,
so the congruent pairing comes first.

- **Responses:** `A` / `L` keys (arrow keys also work), dragging the card past a threshold (Tinder style),
  or tapping a category name. A drag counts the moment it crosses the threshold, not when it is released.
- **Errors:** a red ✕ is shown, the error is logged and the test moves on (no correction needed).
- **Timing:** reaction time runs from the animation frame in which the stimulus is painted to the input
  event's timestamp (`performance.now()` timebase).
- **Scoring:** the D score (Greenwald, Nosek & Banaji, 2003) uses the non-practice trials of blocks 3 and 5.
  Trials over 10 s are dropped. An error's latency is replaced by its block's mean correct latency + 600 ms.
  D = (mean incongruent − mean congruent) / SD of all those trials. Strength cut-offs: 0.15 / 0.35 / 0.65.
- **Comparison:** against the published average in `reference`, plus the average of earlier runs on the
  same device (kept in `localStorage`).
- **Data export:** CSV (one row per trial) and JSON from the results page.

## Using it inside a bigger React site

Everything lives in `src/iat/`, with one entry point:

```tsx
import { IATApp } from './iat'

<IATApp />                                     // the whole experience
<IATApp useHash={false} onComplete={(session, score) => save(session)} />
```

Styles are scoped under `.iat`, so they don't leak into the host site. To move it, copy `src/iat/`
and `tests/` into the other project. Pass `useHash={false}` if that site has its own router, and use
`onComplete` to send results to a backend later.
