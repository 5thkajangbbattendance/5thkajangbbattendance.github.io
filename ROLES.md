# Roles and permissions

Parade HQ uses roles, like Discord:

- The Owner makes roles, such as **Squad 2 Leader**, **Uniform Team**, **Notice Editors** or **Committee**.
- Each role chooses **See** or **Change** for each area of Parade HQ, and **See** or **Mark** for each attendance group.
- A login can hold **any number of roles** and gets everything they give together.
- The **Everyone** role (like Discord's @everyone) gives something to every login. It starts with nothing.
- The **Owner** always has everything and can't lose it.

The database rules check every permission, not just the menu. An area a login can't see can't be read, even by someone poking at the database directly.

## Switching on roles (once)

1. **Publish the latest database rules.** In the Firebase console, open **Firestore Database → Rules**, replace everything with the contents of [firestore.rules](firestore.rules), and click **Publish**.
2. **Set up roles.** Sign in to Parade HQ as the Owner and open **Staff**. Click **Set up roles**, then confirm.

Parade HQ then:

- makes one role for each old duty: Admin, Parade Commander, Squad 1–4 Leader, Community Services, Website and Uniform, plus Everyone;
- gives each login the role matching its duty.

**Nobody's access changes.** Before you press the button, everything keeps working on the old duties. The new rules understand both.

## What a role can give

| Area | Choices | What it opens |
|---|---|---|
| **Home (Command)** | See | The Command page: the parade at a glance for the attendance groups the role can see, the to-do list and the next duty roster. |
| **Calendar** | See | Every parade day on a calendar, with the marks of the attendance groups the role can see. |
| **Duty roster** | See · Change | Who is on duty each Saturday, with WhatsApp sharing. Change: fill in and edit the roster and the list of duties. |
| **Member profiles** | See | One page per member, and the search box at the top: every member, with rank, squad and attendance. It needs no other permission. Members Data, badges, service hours, leave and orders show only with those permissions too. |
| **Attendance**, per group: Officers, Primers, Helper, Squad 1–4 | None · See · Mark | **See**: the group on Members (squads) and Staff Attendance (officers, primers, helper), and on Home and Calendar if the role has those pages. **Mark**: also take attendance for it on open parades: Present, Late, Half-day or Absent. **Leave** is only for logins with Run parades or Leave requests › Change, so leave comes through Leave requests; a member already on Leave can't be changed by a squad leader. |
| **Run parades** | Change | Open, dismiss and reopen parades, parade-off days, Set Marks, and correcting marks after dismissal. Includes marking every group. |
| **Leave requests** | See · Change | Leave that parents apply for on the website (`/leave/`). Change: approve (marks the member as Leave), decline, and the leave form settings. Approving also needs Mark for the boy's group (Run parades covers every group). Roles made before this was added do not have it: give it on the Staff › Roles page. |
| **Reports** | See | The Report page, Excel and print, for every group. Each member's year is on Member profiles (give that permission too). It does not open Members or Staff Attendance: give the groups for that. |
| **Roster & members data** | See · Change | Roster, Members Data, register |
| **Change record** | See | Who changed which mark, and when |
| **Community Services** | See · Change | Services, hours, badges, groups |
| **Website** | See · Change | Posts, Our team, Site details |
| **Notice board & forms** | See · Change | Notices, forms and form responses |
| **Enquiries** | See · Change | Recruitment enquiries |
| **Uniform orders** | See · Change | Orders, payment proof, collection checklist, photos |
| **Uniform setup** | Change | Uniform items and prices, opening and closing ordering, Uniform page header, payment methods |
| **Photo storage settings** | Change | Connect, change or disconnect Google Drive. The setting is on the Uniform orders page, so the role also needs Uniform orders. |
| **Inventory** | See · Change · Change + import · Manage | The stock list. *Change + import* adds CSV import. *Manage* also sets up the Google Sheet. |
| **Staff board** | See | The Staff page and who holds which role, read-only |
| **Activity log** | See | Every change made in Parade HQ: who, when, and what changed |
| **Member logins** | Change | Give members one-time codes, print code slips, turn member logins off or on, and the Member login switch |

**Every page needs its own permission.** Nothing opens just because a role can see an attendance group: Home, Calendar, Duty roster and Member profiles each have their own tick in the **Pages** section at the top of the role editor. A login with a squad and nothing else opens only Members.

**If you set up roles before the Pages section arrived:** your roles don't have these four pages yet, so those logins no longer see them. Open **Staff › Roles**, click **Edit** on each role that should have them, tick them under **Pages**, and save. Editing the duty roster is now **Duty roster › Change** (it used to come with Run parades). The Roles tab shows a reminder until at least one role has a page.

**Change** always includes See. With See only, a page opens **view only**: the editing buttons are hidden, pop-ups offer only Close, and the page says "View only".

Only the Owner can make logins, change usernames and passwords, set the recovery key, make or change roles, and change the colour accent.

## Everyday use

All of this is on the **Staff** page.

- **Make a role:** open the **Roles** tab and click **New role**. Then:
  1. Give it a name and a colour.
  2. Pick the choices for each group and area.
  3. Tick its members.
  4. Click **Make role**.
- **Change a role:** click **Edit**. Everyone holding it gets the change at once, and anyone signed in reloads into their new access.
- **Give or take a role:** on the **Logins** tab, use **Add role** on a login, or the **×** on one of its role chips. Each login shows a one-line summary of what it can do.
- **Rank the roles:** the **Roles** tab lists roles highest at the top and lowest at the bottom, like Discord. The Owner is always above every role and **Everyone** always last. Drag a role by its handle (the six dots), or use the ↑ and ↓ arrows; a new role starts at the bottom. The ranking sets the order roles appear in everywhere: the Roles tab, each login's role chips, the tick boxes, and the Logins list (each login sits by its highest role). It never changes what anyone can do.
- **Copy a role:** **Edit**, then **Duplicate**. This is handy for "the same, plus one more thing".
- **Delete a role:** **Edit**, then **Delete**. Parade HQ says who loses what. Their other roles stay.
- **New login:** on the Staff page, press **New login** and tick one or more roles. **Manage** on a login changes its roles too.
- **Remove someone:** **Revoke** signs them out and blocks sign-in but keeps their post, so you can **Reinstate** them later. **Delete** removes the login for good: they're signed out at once, the username is free to use again, and past marks keep their name.
- **Try it out:** in the demo, **Settings → Preview as** shows Parade HQ exactly as each login sees it.

### Examples

| You want | Make a role with |
|---|---|
| A committee member who can check orders and enquiries but not change them | Uniform orders: See, Enquiries: See |
| The Uniform officer to also post notices | A "Notice Editors" role (Notice board & forms: Change), added to them alongside Uniform |
| A leader who marks two squads | Their squad's leader role plus another squad's leader role, or one role with both squads on Mark |
| An officer who prints reports but marks no one | Reports: See |
| A squad leader who sees their squad on Home and Calendar, and their members' profiles | Squad: Mark, plus Pages: Home, Calendar, Member profiles |
| The person who fills in the duty roster | Duty roster: Change |

## Good to know

- **A parade is one record.** It holds every group's marks for that day, so the database can't hide part of it. Anyone who can see *any* attendance group could technically read that day's whole parade, just as Squad Leaders could before roles. The screens show only their groups, and marking is fully limited to the groups they can mark.
- **Role changes save in one go.** Parade HQ works out each affected login's combined access and saves it with the role, all or nothing. The database rules read that saved copy, so they never need to add up roles themselves.
- **A login with no roles** gets only what Everyone gives. It sees "Nothing to open yet" until you give it a role.

## Member login

Member login is for **Senior members only** (BB section Senior on the Roster). They (and their parents, on the same login) sign in on the website under **Member login** (`/me/`) and see only their own record: attendance for dismissed parades, badges, Community Service hours and their leave requests. They can't change anything or see anyone else.

**Turning it on (once).** Publish the latest [firestore.rules](firestore.rules), then open **Records → Member logins** as the Owner and press **Turn on**. Parade HQ prepares every member's page; after that each save keeps them up to date. **Rebuild all** redoes every page if one ever looks out of date.

**Giving logins.** Press **Give code** for one member, or **Codes for … without a login** for a squad, then **Print codes**: A4 slips to cut and hand out. A member types the code once and chooses their own username and password. Codes last 60 days. Forgot the password? Press **New code**: the old login stops working and the member sets up again (the same username is fine). **Turn off** stops a login until you turn it on again; a member set **Not active** on the roster loses access straight away.

**Who can do it.** The Owner and the starting Admin role. Give **Member logins: Change** in a role for anyone else. If you set up roles before this feature arrived, add it to the Admin role yourself.

**Marking hours.** Squad leaders and other markers can mark on **Saturdays from 1:00 pm to 5:00 pm**. At any other time the parade is closed to them. Logins that run parades (Owner, Admin) can always mark, and can press **Open for marking** on Command (or on the Members page) to let squad leaders mark another day or earlier; **Close marking** undoes it. Every parade counts as dismissed at **5:00 pm** on its date; **Reopen parade** keeps it open until you dismiss it again. Leave requests can still be approved or declined ahead of the day. Member pages show a parade only once it is dismissed.

## Activity log

**Records → Activity** lists every change made in Parade HQ, newest first and grouped by day. Each entry shows:

- who made it, and when;
- what it was, such as *Order U-P2D8W*, *Notice “Camp 2026”*, *Role “Committee”* or *Item “Brigade Tee”*;
- what changed, field by field: *Status: Paid → Ready*.

You can filter by area or person, and search for an order number, name or value. Attendance marks stay on the **Changes** page. Opening, dismissing and parade-off days appear in both.

**Turning it on (once).** Publish the latest [firestore.rules](firestore.rules), then open **Activity** as the Owner and press **Turn on activity log**. Changes made before that weren't recorded.

**Who sees it.** The Owner and the starting Admin role. You can give it to anyone else with **Activity log: See** in a role. If you set up roles before this feature arrived, add **Activity log: See** to the Admin role yourself.

**Can it be trusted?** Each entry is saved in the same save as the change, so you never get one without the other. The database only accepts an entry in the signed-in person's own name, with the server's clock. Nobody, not even the Owner, can edit or delete an entry. The one gap: someone technical who skips Parade HQ and writes straight to the database wouldn't be logged. Closing that needs Firebase's paid plan.

**What's left out.** Bookkeeping fields such as "updated at". Long text is shortened. Photos are counted ("2 photos → 3 photos") rather than stored. The recovery key's value is never recorded, only that it changed.
