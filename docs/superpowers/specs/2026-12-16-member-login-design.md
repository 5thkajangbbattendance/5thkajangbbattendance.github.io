# Member login and auto-dismiss: design

Date: 2026-12-16 · Status: draft, waiting for the Owner's approval

## Why

Members and their parents want to check the member's own record without asking staff: attendance, badges,
Community Service hours and their leave requests. Staff should be asked fewer questions. Parents should only ever see
marks that are final, so parades must be dismissed reliably. Today a parade is dismissed only when someone presses
the button.

## Decisions made with the Owner

- **Who signs in:** one login per member, shared by the member and their parents.
- **What the page shows:**
  - Attendance: the % for the year and every parade date with its mark, with a year switch.
  - Badges, with dates.
  - Community Service: total hours, progress to the next level, and each service.
  - Their own leave requests and the status of each.
  - Name, rank, squad and BB section.
- **How logins are given out:** a one-time code. Staff print a slip; the member enters the code and chooses their own
  username and password. Staff never know member passwords. For a forgotten password, staff issue a new code.
- **Only final marks show:** a parade appears on the member page only once it is dismissed.
- **Auto-dismiss:** parade runs Saturday 1:30–4 pm. Every parade counts as dismissed at **6:00 pm (Malaysia time) on
  the parade day** unless someone dismissed it earlier by hand or reopened it.
- **How the member's data is kept current:** Parade HQ keeps it up to date whenever staff save (approach 1 below).

## Goals

- A member signs in on their phone and sees only their own record, never anyone else's.
- The record is current: whatever staff saved appears after the parade is dismissed. Badges, hours and leave appear
  straight away.
- It works on the free Firebase plan, with no servers and no billing.
- Parade HQ stays as fast as today. Marking never fails because of this feature.

## Non-goals

- Members cannot change anything: no editing details and no applying for leave from this page (the existing leave
  form stays).
- No email password reset. Members have no real email address.
- No Chinese version of the member page for now.
- No notifications to members.

## Anti-goals (failure even if it "works")

- A member, or anyone with a code, can see another member's marks, details or parent info.
- Squad leaders' marking becomes slower, or a save is rejected because of the copies.
- Parent phone numbers, addresses, medical info, staff notes or "marked by" names leak to member logins.

## Approaches considered

1. **Parade HQ updates each member's private copy when staff save (chosen).**
   - Free and always current.
   - Cost: every save path that touches a member's record must trigger an update. This is handled centrally (see
     "Keeping copies current") with a full backstop check.
2. **Firebase Cloud Functions build the copies on the server.**
   - Fully automatic.
   - Needs the paid Blaze plan with a card on file. The Owner prefers free.
3. **Staff press "Publish to members" now and then.**
   - Simplest to build.
   - Data goes stale whenever people forget to press it.

Why copies at all: each `parades/<date>` document holds the whole company's marks. Firestore rules work per
document, so a member can't be allowed to read it without seeing everyone.

## Part 1: auto-dismiss

- **When a parade counts as dismissed:** if `status=='dismissed'`, OR status is open and not `keepOpen` and the time
  is at or after **18:00 Malaysia time (10:00 UTC) on that date**.
- **Shared helper:** one function, `isDismissed(date)`, is used everywhere `paradeStatus(date)==='dismissed'` is
  checked today (`canMark`, `lockNote`, the Command / Members header pill and buttons, Report and Changes labels).
- **Parade HQ labels:**
  - The pill shows **Dismissed** with a small "auto" hint, visible to the Owner only per the guide-wording rule.
  - "Dismissed by" shows "Auto (6:00 pm)".
- **Reopen** writes `status:'open', keepOpen:true`. A reopened parade stays open until dismissed again by hand.
- **Dismiss by hand** works as today. It also clears `keepOpen`.
- **Database rules:** the non-Run-parades update branch for `parades/{date}` adds the condition
  `resource.data.get('keepOpen', false) == true || request.time < cut(date)`. Here `cut(date)` is the date ID parsed
  with `split('-')`, passed to `timestamp.date(y,m,d)`, plus `duration.value(10,'h')`. Run parades logins are unaffected.
- **Fixed time:** the 6:00 pm time is a constant in the app and in the rules. If the parade time changes, it's a small
  code change. A settings field is not worth the extra rules lookup on every mark.
- **Effect on squad leaders:** a squad leader who hasn't finished marking by 6 pm is locked out. Run parades logins
  can still correct marks, the same as a hand dismissal today.

## Part 2: data model

All new. Nothing existing changes shape.

| Path | Holds | Written by | Read by |
|---|---|---|---|
| `memberCodes/{code}` | `{pid, name, squadLabel, by, at, used?, uid?}` | Member-logins staff; the member marks it `used` while signing up | `get` by anyone (to show the name on the setup screen); no `list` |
| `memberLogins/{uid}` | `{pid, username, code, active, at, lastIn?}` | Created by the member at sign-up (rules check the code); `active` set by staff; `lastIn` by the member | The member (own doc); member-logins staff |
| `logins/{username}` | existing username → email map, plus `member:true` | Member at sign-up (new branch); Owner as today | `get` by anyone (as today) |
| `memberView/{pid}/parts/att` | `{marks:{date:s}}`, the member's own marks for all years | Logins that can mark that member, or Run parades | That member's login |
| `memberView/{pid}/parts/badges` | `{list:[{name, dates[], level?}]}` | Badges or Roster change | That member's login |
| `memberView/{pid}/parts/cs` | `{total, level, next, list:[{date, hours, what}]}` | Community Services change | That member's login |
| `memberView/{pid}/parts/leave` | `{list:[{ref, dates[], status, declineWhy?}]}` | Leave change | That member's login |
| `memberView/{pid}/parts/profile` | `{name, rank, squad, section, joined?}` | Roster or Promotion change | That member's login |
| `memberView/_status` | `{dismissed:{date:1}, keepOpen:{date:1}, off:{date:1}}` | Run parades | Any active member login |
| `config/memberView` | `{on, built?:{at, by}}` | Owner | Staff |

Notes:
- Each part is written whole, not merged, so removed dates, badges and entries really disappear.
- What is never copied: Members Data contact, medical and address fields, notes, "marked by", Set Marks notes, and
  leave reasons typed by parents. Leave in the copy shows only ref, dates, status and decline reason. The decline
  reason is already shown to the parent today.
- **Code format:** 6 characters from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (no 0, O, 1, I or L). Codes expire after 60 days
  if unused.

## Part 3: keeping copies current

- **Feature switch:** nothing is written to `memberView` while `config/memberView.on` is false. The Owner turns it on
  after publishing the new rules, the same pattern as the Activity log. So unpublished rules can never break a save.
- **After any save (central hook):**
  - A wrapper next to `withLog` in `Store.commit` reads the op paths and collects the affected member IDs:
    - `parades/<d>` marks keys;
    - `register/<rid>` → `personOfReg`;
    - `cshours/<pid>`;
    - `services/<id>` attendance keys;
    - `leaveRequests/<id>` → `pid`;
    - `people/<pid>`.
  - After the save is queued, it rebuilds only the parts this login may write for those members, from the current
    data (`ST`).
  - It sends them as a **separate** save. If that second save fails, the marks are already saved, and the failure is
    logged quietly (Owner-only notice).
- **Dismiss, reopen or parade-off** also updates `memberView/_status`.
- **Backstop:**
  - When an Owner or Admin opens Parade HQ, it builds every member's parts in memory and compares a short fingerprint
    with `memberView/_index` (one document, `{pid:{att:hash,…}}`).
  - It rewrites only the ones that differ.
  - This covers changes the hook can't see: badge list renames, old data, and saves made before the switch was on.
- **"Rebuild all" button** on the Member logins page: does the same and reports the count.
- **Activity log:** these copy writes are excluded so they don't flood it.

## Part 4: member sign-up and sign-in (`/me/` page)

- **Source and build:**
  - New `me.html`, built by `build.js` into `me/index.html`, with the same look as the leave and uniform pages.
  - Linked from the website footer and menu as **Member login**.
- **Sign in:** username + password. This uses the same Firebase Auth as staff and the same `logins/` lookup.
  - A staff login that tries here is told "This is a staff login. Use Parade HQ."
  - A member login that tries Parade HQ is signed out with "This is a member login."
- **First time:**
  1. The member types the code. The page gets `memberCodes/{code}` and shows "✓ Name · Squad N".
  2. They choose a username (the same rules as staff usernames, and it must be free in `logins/`) and a password (8+
     characters).
  3. The page creates the Auth account, then one batch:
     - create `memberLogins/<uid>`;
     - create `logins/<username>`;
     - mark the code `used`.
     Rules check this with `getAfter`: the code exists, is unused and unexpired, and its pid matches.
  4. If the batch is refused, the new Auth account is deleted and a plain message is shown.
- **Record page** (as in the mockups):
  - Hero, Attendance card, Badges, Community Service, Leave requests, Sign out.
  - Attendance includes only dates that are dismissed by `_status` or the 6 pm rule, and not parade-off.
  - The % is worked out with the same `POINTS` and `rateOf` as the staff profile (Leave = 0.2 counts).
  - The year switch lists years with marks.
- **Access rules:**
  - Reading `memberView/{pid}/parts/*` needs `memberLogins/<uid>` to exist, with `active==true`, `pid==pid`, and
    `people/<pid>.active != false`.
  - So turning a member Not active hides their page at once.
- **Last signed in:** the page writes `lastIn` once per visit (that field only).
- **Signed in:** stays signed in on that phone until Sign out.

## Part 5: staff side, the Member logins page

- **New area** `mlogin` in `AREAS`: "Member logins", level `change`. Owner always; a role can be given it.
- **New page** under Records, as in the mockup:
  - counts (has login, code not used, no login, signed in this month);
  - squad filter and table;
  - per-member actions: Give code, Print, New code, Turn off, Turn on.
- **New code:** marks the old login `active:false`, deletes its `logins/<username>` entry so the username is free
  again, and makes a fresh code. The old Auth account stays but can read nothing.
- **Print:** A4 page of cut-out slips (one member, the shown squad, or everyone without a login), as in the mockup.
- **Settings card** (Owner): the "Member login is on / off" switch, Rebuild all, and when copies were last built.
- **Member profile (staff view):** a small "Member login: Has login · last in 2 days ago" line for logins with
  `mlogin`.

## Rollout order (for the Owner)

1. Preview branch: tests and screenshots, then the Owner says "Go live".
2. The Owner publishes the new `firestore.rules`. Auto-dismiss is then enforced by the database too.
3. The Owner turns Member login **on** (Member logins page). The first open builds every copy.
4. Print codes and hand them out at parade.

Auto-dismiss works in Parade HQ from step 1. The rules simply add the database lock in step 2.

## Testing

- **Unit-style browser tests** (demo mode):
  - `isDismissed` before and after 6 pm, `keepOpen`, hand dismiss;
  - the lock for a squad leader after 6 pm;
  - the Run parades bypass.
- **Copy content per part:**
  - nothing private is copied;
  - removed items disappear;
  - the % matches the staff profile.
- **Hook coverage:** marks, Set Marks, leave approve and undo, badge give and remove, One Year Service give, CS
  hours, service attendance, promotion, and person edit each update the right parts.
- **Emulator tests for the rules:**
  - a member reads only their own parts;
  - a member can't read another member's parts, `parades`, `register` or `people`;
  - sign-up with a used, expired or wrong code is refused;
  - a squad leader can write `att` only for their squad;
  - a squad leader's mark after 6 pm is refused, but allowed with `keepOpen`;
  - a staff login can't create `memberLogins` for someone.
- **Mobile layout:** 320, 360 and 390 px, plus desktop, for `/me/` and the Member logins page.
- **Existing suites:** the full existing suite must stay green.

## Calls made by Claude (Owner to check)
- Member logins are only for people in the roster's **Members** section (the squads). Officers, primers and helpers
  don't get them.
- Auto-dismiss also applies to special parades on other days: 6 pm on that date.
- Past parades that were never dismissed count as dismissed from the day this goes live. Squad leaders can no longer
  edit them; Run parades logins still can.
- A member with no Members Data record still gets a page, with no badges listed.

## Left to the builder

Exact fingerprint method, copy wording beyond the mockups, and the code expiry period (60 days proposed).
