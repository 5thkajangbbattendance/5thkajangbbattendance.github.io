# Tests

Automatic checks for Parade HQ, the website, the member page and the database rules. They use sample people and a local copy of Firebase. They never touch the real database, and the browser is cut off from the internet.

```bash
cd tests && npm install
```

```bash
npm test
```

| Command | What it checks | Needs |
|---|---|---|
| `npm test` | Everything | Both below |
| `npm run browser` | Every page, on a computer and on a phone | Playwright |
| `npm run rules` | `firestore.rules`, and a full sign-in from start to finish | Playwright, Java 11+ |
| `node run.js leave` | Only files with "leave" in the name | |

Playwright is not in `package.json`, because the cloud sessions already have it with a matching browser. On another computer, run `npm install -g playwright` and then `npx playwright install chromium`.

## What is where

| File | Checks |
|---|---|
| `browser/marking` | Marks, notes, points and the attendance rate |
| `browser/hours` | Marking opens and closes on time; dismiss, open and reopen |
| `browser/leave` | Approve, decline, undo |
| `browser/look` | The new look: the switch in Settings, menu and tabs, the phone's side menu, a commander's Home, Inventory without empty space, the staff Forms page, squad cards, register, Undo, search, one person’s record, the Year sheet, names that are never cut, outlines that can be seen in light and dark |
| `browser/permissions` | Which pages each login can open |
| `browser/memberlogin` | Codes, set-up, the member's own page (Seniors only) |
| `browser/records` | Badges, service hours, age, roster, report, orders |
| `browser/import` | Import attendance: a made-up yearly file goes in, every mark checked, names to match, different marks, Undo, wrong files |
| `browser/excel` | Excel for many parades: the year report and any dates (SUMMARY, 1H, 2H, REPORT) against hand-worked numbers; every formula is worked out again by LibreOffice (skipped if it is not installed) |
| `browser/viewas` | View as: every login looks the same as the real one, and pressing every button saves nothing |
| `browser/review` | Year in Review pictures and the live parade screen |
| `browser/pages` | Every page opens and fits the screen, light and dark |
| `browser/status` | Closing and opening the website; the "having trouble" screen |
| `browser/pubforms` | The leave form and the sign-up forms: every size in light and dark, every kind of question, missing answers, sent and closed |
| `browser/website` | Sign in menu, leave form, uniform order |
| `browser/build` | `node build.js` was run; no roster files in the repo |
| `rules/access` | Who can read and change each part of the database |
| `rules/marking` | Marking hours and squads |
| `rules/public` | What a visitor can send |
| `rules/member` | A member sees only their own record |
| `rules/live` | The real pages with real sign-in, from first setup to a revoked login |

## Two looks

Parade HQ has a new look (`hq-look.css`, `hq-look.js`) on top of the old one. The Owner chooses in Settings. The tests run in the new look; this runs the same files in the old one:

```bash
BB_LOOK=old node run.js browser
```

## Adding a test

`lib/app.js` opens a page with the clock set to Saturday 19 December 2026, 2:00 pm, and sample data. `lib/rules.js` loads `firestore.rules` into the emulator. Copy a short test from a file above and change it. When something is fixed, add a test that fails without the fix.
