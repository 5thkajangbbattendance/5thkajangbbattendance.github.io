# Member login and auto-dismiss: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans
> to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Parades auto-dismiss at 6 pm (Malaysia time). Members sign in at `/me/` with a one-time code and see only
their own dismissed attendance, badges, Community Service hours and leave requests.

**Architecture:**
- Single-file vanilla ES5 pages, as the repo already uses (`app.html`, a new `me.html`), built by `build.js`.
- Firestore holds per-member private copies in `memberView/{pid}/parts/{att|badges|cs|leave|profile}`. Parade HQ
  writes them in a second save after each staff save, plus an Owner/Admin backstop and a Rebuild-all button.
- `firestore.rules` allows each member login to read only its own copies.

**Tech stack:** ES5 + Firebase compat SDK 10.12.5; Playwright tests in the scratchpad (`proof/*.test.js`, demo mode);
`@firebase/rules-unit-testing` emulator tests in the old scratchpad `rulestest/`.

**Spec:** `docs/superpowers/specs/2026-12-16-member-login-design.md`

## Global constraints

- **Wording:** no "boy/his/him" in the UI. Guide text only via `G()` (Owner only). Keep UI text minimal.
- **Mobile:** must fit 320, 360 and 390 px wide with no horizontal scroll. The mobile top bar is 57 px and the bottom
  nav is 61 px.
- **Privacy:** never copy Members Data contact, medical or address fields, notes, "marked by", or parent-typed leave
  reasons into `memberView`.
- **Feature switch:** nothing is written to `memberView`, `memberCodes` or `memberLogins` while `config/memberView.on`
  is not `true`.
- **Commits:** no model identifiers in code or commits, except the required footer.
- **Deployment:** preview branch `member-login` only. Never push to `main` without the Owner's "Go live".

## Changes from the spec, made during planning

- **Separate username list for members.** Member usernames live in `memberNames/{username}` → `{email, uid}`, not in
  staff `logins/`. A member could otherwise claim a staff username and break that staff sign-in.
  - Member Auth email: `m.<username>.<6 random>@staff.5thkj.app`.
  - Staff sign-in never resolves to a member account, and the reverse is also true.
- **Rules lock with a grace period for offline saves.** The rules lock non-Run marking at **midnight** Malaysia time
  (16:00 UTC) on the parade day. The app locks at 6 pm. The extra 6 hours lets marks a leader saved offline before
  6 pm still reach the server. The app lock is the one people see.
- **Test clock.** `nowMs()` returns `window.BB_NOW || Date.now()`, so tests can set the time of day.

## Review focus

1. **Offline before 6 pm, synced after:** a leader saves marks offline at 5:50 pm and the phone reconnects at 7 pm.
   Marks must be accepted (rules grace) and copies written.
2. **Changing the time on the phone:** a member or leader with a wrong phone clock. The app lock follows the phone
   time, but the rules follow the server. A leader can't save after midnight whatever the phone says. The member page
   uses `isDismissed` with the phone time, which is harmless because the data is the member's own.
3. **Re-sign-up with the same username after "New code":** must succeed, because the old `memberNames` entry is deleted.
4. **Member becomes Not active while signed in:** the next load shows "This login is turned off". No data is shown.
5. **Code typed in lowercase or with spaces:** it is normalised to uppercase with spaces removed before lookup.

---

### Task 1: Auto-dismiss (app + rules)

**Files:** modify `app.html` and `firestore.rules`; tests `proof/autodismiss.test.js` and `rulestest/autodismiss-rules.test.js`.

**Interfaces (produces):**
- `AUTO_CUT='18:00'`
- `nowMs()`
- `isDismissed(date) -> bool`
- `autoDismissed(date) -> bool`: true when dismissed only by the 6 pm rule
- `paradeStatus(date)`: now returns `'dismissed'` when `isDismissed`

Steps:
- [ ] **Write failing browser tests** (demo mode, `BB_NOW` set via `addInitScript`).
  - At 17:59 KL a Squad 1 leader (viewAs) can mark today; at 18:00 the row is locked and `lockNote` says dismissed.
  - The Owner can still mark at 18:00.
  - Reopen sets `keepOpen`, and a leader can mark at 19:00.
  - Dismiss by hand clears `keepOpen`.
  - The Command pill reads "Dismissed", with "auto" shown to the Owner only.
  - "Dismissed by" reads "Auto (6:00 pm)".
  - A past open parade (seed's last Saturday) shows Dismissed.
- [ ] **Implement:**
  - Route every `status==='dismissed'` check through `paradeStatus`.
  - Make `ACT.reopen` write `{status:'open',keepOpen:true}`.
  - Make `ACT.dismiss` add `keepOpen:DEL`.
- [ ] **Rules:**
  - Add `function cutOf(d)` = `timestamp.date(int(d.split('-')[0]), int(d.split('-')[1]), int(d.split('-')[2])) + duration.value(16,'h')`.
  - Add the condition to the non-Run `update` branch: `(resource.data.get('keepOpen', false) == true || request.time < cutOf(date))`.
  - Add the same condition to `create`.
- [ ] **Emulator tests:**
  - A leader writes to a parade whose date is today+1: allowed.
  - A leader writes to yesterday's parade: refused, but allowed with `keepOpen:true`.
  - Run parades writes to yesterday: allowed.
  - Update the old rules tests that used fixed past dates (`2026-11-21`) to use dates computed from now.
- [ ] Run the new and old suites. Commit.

### Task 2: Member copies (build + write + hook + backstop)

**Files:** modify `app.html`; test `proof/memberview.test.js`.

**Interfaces (produces):**
- `mvOn() -> bool`
- `mvParts(pid) -> {att, badges, cs, leave, profile}`. Each is a plain object:
  - `att = {marks:{date:s}}`: all dates where this person has a mark ≠ `U`, including open parades. The member page
    filters.
  - `badges = {list:[{name, dates:[iso], level:''|'basic'|'advanced'}]}`, built from `regBadges` / `bgTimes`.
  - `cs = {total, level, next, list:[{date, hours, what}]}`, built from `csInfo`.
  - `leave = {list:[{ref, dates, status, declineWhy}]}`: requests with `pid` equal to this person, newest first.
  - `profile = {name: stripRank-free display name, rank, squad, section: DIV_LABEL, joined}`.
- `mvWritable(part, pid) -> bool`:
  - `att`: `canMark` on the person's group (ignoring the dismissed lock) or `canEdit('run')`;
  - `badges`: `canEdit('badges')||canEdit('roster')`;
  - `cs`: `canEdit('cs')`;
  - `leave`: `canEdit('leave')`;
  - `profile`: `canEdit('roster')||canEdit('promo')`.
- `mvTouched(ops) -> [pid]`
- `mvSync(pids, force) -> Promise<n>`
- `mvStatusOps(date) -> ops` for `memberView/_status`
- `mvBackstop()`
- `mvHash(obj)`: a short djb2 hash of JSON

Steps:
- [ ] **Write failing tests** (demo, Owner).
  - With the switch off, marking writes no `memberView` docs.
  - Turn it on via `config/memberView`, then:
    - marking a member writes `memberView/<pid>/parts/att` with that mark;
    - clearing the mark removes the date;
    - giving a badge updates `badges`;
    - adding CS hours updates `cs`;
    - approving leave updates `leave` and `att`;
    - promoting a rank updates `profile`.
  - No part contains the strings phone, address, medical, byName or note.
  - Dismiss writes `_status.dismissed[date]`.
  - Reopen writes `_status.keepOpen[date]`.
  - The backstop rewrites a part that was hand-corrupted, and leaves untouched ones unwritten (count check).
  - As Squad 1 leader, marking writes only the `att` part, and only for Squad 1 members.
- [ ] **Implement.**
  - Wrap `Store.commit` so that after `rawCommit(withLog(ops))` resolves or is queued, it calls
    `mvSync(mvTouched(ops))` in a `setTimeout(0)`. Skip this when the ops are themselves `memberView` writes.
  - `mvSync` writes whole parts (no merge) plus `memberView/_index` merge `{[pid]:{part:hash}}`. Errors are caught and
    stored in `MV.err` (Owner notice on the Member logins page).
  - Exclude `memberView/*` from `withLog` and from backup.
- [ ] **Backstop:** after `ready`, if the user is the Owner or has `run` and `mvOn()`, subscribe once to
  `memberView/_index`, compare hashes for all active members in the Members section, and `mvSync` the mismatches.
- [ ] Run the tests. Commit.

### Task 3: Member logins page (staff)

**Files:** modify `app.html` (AREAS `mlogin`, NAV entry under Records, the view, print slips, the switch,
`firestore.rules`); test `proof/mlogins.test.js`.

**Interfaces (produces):**
- Firestore docs:
  - `memberCodes/{CODE}` = `{pid, name, squad, by, at, exp}`, where `exp` is an ISO time 60 days on;
  - `memberLogins/{uid}` = `{pid, username, code, active, at, lastIn}`;
  - `memberNames/{username}` = `{email, uid}`.
- `mlCode() -> 6 chars from 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'`
- `mlState(pid) -> 'on'|'code'|'none'|'off'`

Steps:
- [ ] **Write failing tests:**
  - **Visibility:** an Owner sees the page. A squad leader without `mlogin` doesn't see it in the nav, and the route
    is blocked.
  - **Switch:** it is off by default with an Owner notice. Switching it on writes `config/memberView.on` and runs the
    full build (count toast).
  - **Give code:** creates a code doc. The state becomes "Code not used" and the code is shown.
  - **New code on a member with a login:** sets the login `active:false`, deletes `memberNames/<u>`, and creates a new
    code.
  - **Turn off / Turn on** toggle `memberLogins.active`.
  - **Not active people** show as "Turned off", without the Give code button.
  - **Print** for a squad opens a print view with one slip per member that has no login (or a code), and shows the
    `/me/` URL.
  - **Layout:** no horizontal overflow at 320, 360 and 390 px. The table becomes cards on a phone.
- [ ] **Implement:**
  - Area `{id:'mlogin',label:'Member logins',levels:['change']}`, added to `ALL_AREAS`, the admin `dutyAccess`, and
    the rules `dutyAcc` admin lists.
  - The page.
  - A "Member login" line on the profile for `mlogin` logins.
- [ ] **Rules:**
  - `memberCodes`: `get` by anyone; `list` and write by `canWrite('mlogin')`. A member update may set only
    `used`/`uid` when `getAfter(memberLogins/uid).code == code`.
  - `memberLogins`:
    - read: own uid, or `canRead('mlogin')`;
    - create by the member (checks below);
    - update by `canWrite('mlogin')` (`active` only), or by the owner uid (`lastIn` only, set to `request.time`).
  - `memberNames`: `get` by anyone. Create by the member when `getAfter(memberLogins/uid).username == u` and the email
    equals the token email. Delete by `canWrite('mlogin')`.
  - `memberView/{pid}/parts/{part}`: read as in the spec; write per part as in `mvWritable`. `memberView/_index`
    read/write by the Owner or `run`. `memberView/_status` read by an active member login or staff, and written by `run`.
  - `config/memberView`: read by anyone signed in; write by the Owner or `canWrite('mlogin')`.
  - Note: `memberView/_status` and `_index` are docs in the same collection as pid docs. The pid documents themselves
    are never written; only their `parts` subcollection is.
- [ ] Run the tests. Commit.

### Task 4: `/me/` member page

**Files:** create `me.html`; modify `build.js` (add `['me.html','me',true,{path:'me/'}]` with `sdk(['app','auth','firestore'])`),
the `site.html` footer and menu link "Member login", and the `README.md` pages list; test `proof/mepage.test.js`.

**Interfaces:**
- Consumes the docs from Tasks 2 and 3.
- Demo mode reads and writes the same localStorage DB as the Parade HQ demo (`bb5kj-parade-demo-v3`), with fake auth
  stored in `memberAuth/<username>` `{pw, uid}`. Only demo mode does this.

Steps:
- [ ] **Write failing tests** (demo, end to end).
  - The Owner turns the feature on and gives a code to a Squad 2 member.
  - `/me/`:
    - "First time?" accepts the code in lowercase with spaces and shows the name and squad.
    - A weak password (under 8) is refused. A taken username is refused.
    - Creating the login lands on the record.
  - **Record page:**
    - The hero shows the name, rank, squad and section.
    - Attendance shows only dismissed dates, with today hidden before 6 pm and shown after.
    - The % equals the staff profile `pfAtt(pid,y).rate`, both shown to 1 decimal.
    - The year switch works.
    - Badges, Community Service and leave match the staff side.
  - **Codes:** a used code is refused the second time, and an expired code is refused.
  - **Sign out** returns to sign-in, and signing in again works.
  - **Not active:** the member set Not active in Parade HQ sees "This login is turned off".
  - **New code** in Parade HQ means the old login is refused, and the new code with the same username works.
  - **Wrong login type:** a staff username on `/me/` gives "This is a staff login." A member login on Parade HQ gives
    "This is a member login." and is signed out.
  - **Switch off:** the page says Member login isn't open yet.
  - **Layout:** no horizontal overflow at 320, 360 and 390 px plus desktop. Every tap target is at least 44 px high.
    Dark mode is readable.
- [ ] **Implement** `me.html` with the look of `leave.html` (same fonts and tokens), the mockup layout, and
  `lastIn` written once per load.
- [ ] Run the tests. Commit.

### Task 5: Whole-branch verification

- [ ] **Emulator:** a full member flow test (`rulestest/member-emu.test.js`, auth + firestore):
  - real sign-up batch;
  - a member reads only their own parts;
  - another member's parts, `parades`, `people` and `register` are refused;
  - forged `memberLogins` with a wrong code is refused;
  - a staff member can't create `memberLogins` for someone else;
  - a leader can write `att` only for their own squad.
- [ ] Run all the old emulator suites (`runemu2.sh` list) against the new rules.
- [ ] Run the full browser suite (`runall.sh`) and rerun load-sensitive failures alone.
- [ ] Do a second pass by hand: screenshots at 320, 360 and 390 px plus desktop of `/me/` (sign in, setup, record,
  turned off) and the Member logins page (light and dark). Read every screenshot.
- [ ] Update `ROLES.md` (the Member logins area) and `README.md` (the rules publish step and how to turn it on).
- [ ] Commit, push `member-login`, and send the screenshots. Ask "Want me to put this live?"
