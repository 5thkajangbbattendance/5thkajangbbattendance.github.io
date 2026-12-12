# The 5th Kajang Boys' Brigade: website and Parade HQ

Two parts, one free setup (**GitHub Pages** for hosting, **Firebase** Spark plan for data and sign-in, no credit card):

| Part | Address | Who |
|---|---|---|
| **Public website** | `https://5thkajangbbattendance.github.io/` | Everyone: parents, members, the church, new families |
| **Uniform order** | `https://5thkajangbbattendance.github.io/uniform/` | Parents and members ordering uniform parts |
| **Parade HQ** (attendance) | `https://5thkajangbbattendance.github.io/attendance/` | Staff only, username and password |

Until `firebase-config.js` is filled in, both run as a preview: the website shows the six past events from the old Wix site plus two upcoming events marked "Example", and Parade HQ runs as a single-device demo with invented names (Settings → "Preview as" lets you try each duty).

## Public website

Home page sections: hero, About us, What we do (activities and the Pre-Junior, Junior and Senior sections), **What's coming up**, **Past events & camps** (with photo details), **Our team**, **Join us** (with a "Register your interest" form for recruitment) and **Contact us**. The menu, Join us and footer link to the separate **Uniform order** page (`/uniform/`). It has a light/dark switch and theme colours in the footer, and a **Staff sign in** button that opens Parade HQ.

Staff manage it from Parade HQ (Owner and Admin):

- **Website → New post**: title, Event / Camp / News, date (and end date), time, place, summary, description, cover photo (taken straight from a phone; it is shrunk in the browser before saving), Published or Draft. Future dates show under "What's coming up"; once the date passes they move to "Past events & camps" automatically.
- **Website → Import the 6 events from the old website**: copies the old Wix events in so you can edit them.
- **Website → Our team**: add, edit (name, role, photo from your phone), remove and reorder the people under "Our team" on the public site. Until you add anyone, the site shows the seven officers from the old Wix site; **Import the 7 officers** copies them in so you can edit them.
- **Website → Site details**: meeting time, venue, map search words, email, phone/WhatsApp, Instagram, Facebook, recruitment note and the Join us paragraph.
- **Uniform order page** (`/uniform/`, built from `uniform.html`): four steps on one screen at a time: 1 Section (Pre-Junior, Junior or Senior), 2 Parts (sizes, quantities, size charts, running total in the bottom bar), 3 Details (Existing member with name and squad, or New member with name and age, plus parent and phone), 4 Review and send. Parents get an order number such as `U-7KQ3M`. If saving fails, they can send the same order on WhatsApp or by email.
- **Website → Uniform items**: change prices, sizes, the details parents must type (shoe size, name on the tag…), size charts and stock ("Out of stock"), or add, remove and reorder parts. Each part can have a photo (otherwise an icon is shown) and can be hidden with **Show on the website**. Until you press **Load the current price list**, the page shows the built-in list (20 parts; the new Senior Brigade Tee is hidden until you set its price). **Website → Site details → Uniform payment instructions** is shown with the form and on the thank-you message; put bank or DuitNow details there.
- **What happens next** (Website → Payment, or Uniform setup → Payment): your own title, text and picture for each of the three steps parents see after ordering (pay, payment proof, collection), with `{total}`, `{method}`, `{ref}`, `{phone}` and `{child}` filled in for each order.
- **Payment methods** (Website → Payment): add, edit, hide, reorder or remove the ways parents can pay (type, name, details and an optional QR code). Parents choose one on the Uniform page's review step; after sending they see the amount, their order number as the reference, and the QR (with **Save QR to my phone**) or instructions. Starts with Touch 'n Go eWallet (DuitNow QR, `img/uniform/payment-qr-tng.png`, cropped so no name shows) and Cash. Each method can name who receives payment proof (name and WhatsApp number); parents then get a **Send payment proof** button with the order number and amount filled in (without one, the first WhatsApp officer or the main number is used). The order page and the Excel file show **Pays by**. Uploaded QR codes are kept as sharp PNGs so they still scan.
- **Receipts**: after ordering, parents press **Download receipt (PDF)** for an A4 receipt (`uniform/receipt.html`): order number, date, status, member, parent, parts, total, payment details with the QR while unpaid, and who to send proof to. In Parade HQ, **Download parent copy** on any order reissues it with the current status (a PAID stamp once paid). The order travels in the link itself, so nothing extra is stored.
- **Inventory** (Parade HQ → Company → Inventory; Owner, Admin, Commander, Squad Leader and Uniform logins): a React + Vite app in `inventory-app/`, built into `inventory/` and shown inside Parade HQ, following its theme and accent colour. Opening `/inventory/` on its own goes to Parade HQ → Inventory. section tabs at the top (All sections, Pre-Junior, Junior, Senior, Officers, Primers; each item belongs to one section and a category such as Uniform or Used Uniform, and a tab narrows the cards, Reorder Alert and table to that section), four summary cards (Total Items, Total Inventory Value, Low Stock Items, Out of Stock Items, worked out from every item and updated whenever the inventory changes), then a table of items (Item Name, Category, Stock Level, Reorder Threshold, Unit Price, Total Value, Status) with an add form and Edit / Delete on each row (Delete asks first). Total Value is always Stock Level × Unit Price, worked out as you type; Status is a coloured badge worked out from the numbers: green In Stock, amber Low Stock (at or below the reorder threshold, above 0) or red Out of Stock (0). A **Reorder Alert** panel above the table lists every Low Stock and Out of Stock item (Out of Stock first) and updates as stock changes. Above the table: a search box that filters as you type (item name or category), a Category dropdown and a Status filter (All, In Stock, Low Stock, Out of Stock); click a column header to sort it ascending, then descending (on phones, a Sort by menu). Search, filters and sorting all apply together. When nothing matches, the table says what was searched for and offers to clear it. **Export CSV** downloads only the rows currently shown. **Import CSV** (Owner, Admin, Uniform) adds or updates many items from a CSV file, with a preview of every row first and a downloadable template. Items are saved in the database (`inventoryItems`) and update live on every officer's screen; in demo mode the page uses 5 sample items. A **Google Sheet** copy can update by itself after every save: see [SHEET-SETUP.md](SHEET-SETUP.md). See `inventory-app/README.md`. Sections: Pre-Junior, Junior, Senior, Officers, Primers and **General (Company)** for company-wide items such as the company shirt. Each item has a unit of measure (UOM): **pcs**, **pair**, **set** or **box**, shown next to the stock level and reorder level ("8 pairs") and included in Export/Import CSV and the Google Sheet copy.
- **Uniform page header** (Website → Uniform items): edit the small heading, title, description and the tags (icon and text), or reset to the original wording.
- **Payment proof**: in Website → Payment, tick which WhatsApp officers receive proof for each method (or add someone else); parents get one button per person.
- **WhatsApp officers** (Website → Site details): add up to 8 officers with name, role and WhatsApp number. When uniform ordering is closed, parents see them as cards and choose who to message (the message is pre-filled). With no officers listed, the page uses the main Phone / WhatsApp number.
- **Ordering rounds** (top of Uniform orders): **Close orders** with a message parents see on the Uniform page instead of the form; **Open a new round** (or **Start a new round** while open) with a name, an optional message and an optional automatic closing date and time (Malaysia time); **Reopen** the last round; **Change closing time**. Each round has its own order list, so orders from different rounds never mix; choose the round under *Showing orders from* (or *Before rounds* for orders sent before rounds were set up, or *All rounds*). Totals, Parts to prepare and the Excel download follow the chosen round. **Round history** shows every open, close and reopen with who did it and why. The database refuses new orders while ordering is closed or after the closing time.
- **Uniform orders**: every order, with status New → Paid → Ready → Collected (or Cancelled), payment proofs parents upload after ordering (marked **From parent**; the status only changes when an officer sets it, see [DRIVE-SETUP.md](DRIVE-SETUP.md#payment-proofs-from-parents)), a WhatsApp button, a **Parts to prepare** total for new and paid orders (for ordering from the supplier), and **Download Excel** (an .xlsx file: Orders, one row per order with each order number linking to its sheet; To prepare, totals by part and size; then one sheet per order, named by its order number, with the order, member, parent, parts table, total and notes). New orders show a red badge, a banner on the overview and pop-up alerts, like enquiries. Prices are saved with each order, so changing a price later does not change old orders. **Payment proof** (Paid, Ready and Collected orders): add the parent's receipt or transfer screenshot (photo, screenshot or PDF; drag, paste with Ctrl+V or take a photo), then **Yes, it matches** records who checked the amount. **Collection** (Ready and Collected orders): tick each part as it is handed over (who and when are recorded), add **handover photos**, then **Mark order as collected**. The orders list flags *No payment proof*, *Proof not checked* and *n of m handed over*. Photos are saved privately in Google Drive through a small Apps Script you deploy once: see [DRIVE-SETUP.md](DRIVE-SETUP.md).
- **Notice board** (`/notices/`, built from `notices.html`; Parade HQ → Notice board): announcements with a title, type (Announcement, Event, Camp, Form, Reminder), message (links become clickable), an optional picture, up to 3 buttons (each opens one of your forms or any web link), a posted date, an optional **Show until** date (the notice hides itself afterwards), **Pin to the top**, and **Show on the notice board** (untick to keep it as a hidden draft). So parents notice them, the home page shows the latest notice in a bar at the very top (with NEW, **Read more** and "+2 more"; parents can hide it until a newer notice is posted), a **Latest notices** section with the top 3 (with a **Fill in the form** button when the form is open), and a red count on the **Notices** menu link (a red dot on the phone menu button) for notices that phone has not seen yet. On the notice board itself, unseen notices get a NEW tag, the first pinned notice is shown large, and notices without a picture get a navy banner with their type icon. Parents can filter by type, enlarge pictures and share a notice's link.
- **Forms** (`/form/?id=…`, built from `form.html`; Parade HQ → Forms): sign-up forms like Google Forms that are not listed anywhere on the website. Start from a template (Blank, Event attendance, Camp registration, Feedback), then edit the cover picture, title, description, event date, time, place, closing date and time (Malaysia time; the form closes by itself), the message after sending, and the questions: short answer, paragraph, multiple choice, checkboxes, dropdown, Yes/No, squad, date, number, phone, email, an agree box and section headings, each with a hint and **Required**. Edits save automatically. Status: **Draft** (only staff; parents see "not open yet"), **Open**, **Closed** (parents see a closed message with the WhatsApp officers). New responses show a red count on the **Forms** menu (and "N new" on the form's card and Responses tab, plus a line under *Needs attention* on the overview and a pop-up while Parade HQ is open), like uniform orders; opening a form's Responses tab marks them seen for all staff and highlights the new rows while you look. **Responses** shows totals, a summary with bars per choice ("Show names" lists who chose what), a searchable table, every answer per response with a WhatsApp button, and **Download Excel** (Responses and Summary sheets). **Share** gives the link, a WhatsApp share button, a QR code to print, **Put on the Notice board** (fills in a notice with the form's title, description, picture and button), **Make a copy** (for next year) and **Delete**. Parents get a reference such as `F-7KQ3M`, a copy of their answers, **Fill in for another child** (keeps the parent's details), and their answers are kept on the phone if the page is refreshed before sending. The database accepts responses only while a form is open and before its closing time; only Owner, Admin and Website logins can read them.
- **Enquiries**: every form sent from the website, with WhatsApp and email buttons. Mark each as Contacted or Closed. New enquiries show a red badge on the Enquiries menu and a banner on the overview for Owner and Admin, and pop up while Parade HQ is open (tap **Turn on alerts** on the Enquiries page for desktop/phone pop-ups).
- **Email copies (off by default)**: enquiries are kept in Parade HQ → Enquiries. If you ever want an email copy too, enter an address under **Website → Site details → Email copy of enquiries**; it is sent through the free FormSubmit relay, which needs a one-time **Activate Form** click in that inbox. If saving fails, the visitor is offered WhatsApp and email links instead.

Photos from the old site are in `img/` (events, team, site). To change the activity cards, edit `ACTIVITIES` near the top of the script in `site.html`, then run `node build.js`. The team list is managed in Parade HQ (Website → Our team).

The form keeps out bots with a hidden field, and the database rules accept only the expected fields and sizes. Parents' details can only be read by Owner and Admin.

## Backups

The Owner can back up everything any time from **Settings → Back up to Google Drive**, or from the reminder, which shows when there's been no backup for 30 days. Two files are saved in **5th Kajang BB · Backups** in the Owner's Google Drive (nothing is saved on the computer):
- **`5th Kajang BB backup <date> <time>.xlsx`**: one sheet per part (roster, attendance marks, Members Data, Community Services, orders, forms and responses, enquiries, inventory, staff and roles, activity log, settings), to open and read.
- **`… (restore file).json`**: every record exactly as stored, for putting records back if ever needed.

This uses the same Google script as the photos (see [DRIVE-SETUP.md](DRIVE-SETUP.md#backups)). Only the Owner can save backups. If Drive isn't connected, or saving fails, Parade HQ offers to download the two files instead. Photos aren't inside; they're already in Google Drive. The recovery key is never included.

## Parade HQ sections, roles and duties

**Roles, like Discord:** the Owner makes roles on the **Staff** page. Each role gives See or Change for each area and See or Mark for each attendance group, and a login can hold several roles. **Records → Activity** logs every change made in Parade HQ (who, when, what changed); see the Activity log section of ROLES.md. See **[ROLES.md](ROLES.md)** for how to switch them on (publish the rules, then **Set up roles**) and use them. Setting up turns each duty below into a starting role, so nobody's access changes.

Until roles are set up, each login has one duty, set by the Owner under **Staff**. What each duty can see and do (enforced by both the app and `firestore.rules`):

| Duty | Sees | Can change |
|---|---|---|
| **Owner** | Everything | Everything, including issuing logins, changing anyone's username and password, duties and the recovery key |
| **Admin** | Everything (Staff page read-only) | Everything else: all squads, roster, records, Members Data, Community Services, website, enquiries |
| **Parade Commander** | Overview and Calendar for officers, primers and helpers only | Marks officers, primers and helpers on open parades |
| **Squad Leader** | Overview and Calendar for their own squad only | Marks their own squad on open parades |
| **Community Services** | Community Services only (cannot read attendance) | Services, hours, badges, groups |
| **Website** | Website, Notice board, Forms, Enquiries and Uniform orders only (cannot read attendance, members or community services) | Posts, team, notices, forms and their responses, uniform items, site details, enquiries, uniform orders |
| **Uniform** | Uniform orders and Uniform setup only (cannot read attendance, members, enquiries or the rest of the website) | Uniform orders, ordering rounds, uniform items and prices, the Uniform page header, payment methods |

| Section | What it does |
|---|---|
| Command | Parade overview for what you may see: on the roll, on parade, still to mark, attendance rate, status bar, strength trend, formation. Owner/Admin also get the squad award, **dismiss**, and **parade off**. |
| Parade Desk | Mark officers, primers and helpers. All Present / All Absent fill only people still unmarked; Revoke All clears. |
| Members | Mark member squads. A Squad Leader sees only their own squad. |
| Set Marks | Owner/Admin: many people across many dates. "Add range" adds Saturdays only. Parade-off dates are skipped. |
| Duty roster | Pick a date (arrows step a week, or type any date) to see or fill in who is on duty; **Planned** lists the dates already filled in and **Past rosters** the earlier ones. **Duty list** sets the duties and who each picks from. Every officer login can see it; logins that run parades fill it in. **Send on WhatsApp** opens WhatsApp with the day's list. Command shows this Saturday's duties. Saved in `duties/{date}`. |
| Report | Owner/Admin: official report for a parade date. **Download Excel**. |
| Year Record | Owner/Admin: one person's year, month by month. |
| Calendar | Month view with strength per parade day. |
| Changes | Owner/Admin: every mark change, who and when. Cannot be edited. |
| Roster | Owner/Admin: add, edit, drop, arrange, **Import CSV**. |
| Promotion | Its own role permission (**Promotion**: See or Change on the Staff › Roles page; only the Owner has it until a role is given it). Change can update only ranks, rank history and BB sections, enforced by `firestore.rules`. **Ranks**: rank counts (tap one to filter), each person's attendance this year, a rank list and ↑ button per person, or tick several and **Promote one rank** / **Set rank to…**; nothing saves until **Review & save**. Each change is kept on the person (`rankHistory`, `rankSince`) and copied to Members Data. **BB section (by age)**: the year-end move from Pre-Junior to Junior to Senior by the age they turn that year (Members Data birth dates; defaults Junior from 10, Senior from 13, finished at 19). **Ranks** also has a ↓ Demote button per person and **Demote one rank** for everyone ticked. **History**: every promotion, demotion and BB section move (from the age tab, the Roster or Members Data), with the date, who saved it and a reason for each person (written when saving, or added later with the pencil); filter by Ranks / BB sections and search by name or reason. **Revoke** on a save puts the ticked people back to what they were before, or to a rank or section you pick for each person (Members Data too); the original stays, marked Revoked, and the revoke is recorded with its own reason. A change can't be revoked once that person's rank or section has changed again. Roster › Edit shows each person's rank & section history. Rules: the Promotion permission can also write `sectionHistory`. |
| Members Data | Owner/Admin: personal register; the record shows the member's badges with dates. Rank and section stay in step with the Roster: a promotion or a Roster edit updates the record, and editing the record updates the Roster. Records that differ are listed with an "Update to match the Roster" button. |
| Badges | Its own role permission (**Badges**: See or Change; Admin has Change). **Give badges**: pick the section, the badge and the date received, tick the members who passed. **Members**: each member's badge sheet, tick badges and set dates (badges from earlier sections are kept). **Badge list**: badges per section (Pre-Junior, Junior, Senior or any), optional groups, add several at once, rename, move section, retire (members keep it) or delete if nobody has it. Old award names from the Excel import are moved in with **Move them in** (dates left empty). The Members Data Excel import adds badge columns straight to the badge list and to each member. Stored in `config/badges` and `register/*.badges`; rules let Badges change only those. |
| Community Services | Services with sign-in sheets, badge hours (Basics 15 h, Advanced 25 h), groups, reports. |
| Staff | Owner issues logins, sets duties, and changes anyone's username and password (**Change username / password**). Admin can view the board. Only the Owner can change their own password (Settings). |
| Website / Enquiries / Uniform orders | Owner/Admin/Website: public website posts, team, uniform price list, site details, recruitment form inbox and uniform orders. |
| Uniform setup | Uniform login: the same Uniform items and Payment tabs as Website, without the rest of the website. |

Squad Leaders and the Parade Commander technically download the whole attendance list in the background (the screens only show their own scope), so a determined person with browser developer tools could still read other squads' marks. Community Services logins cannot read attendance at all.

Attendance follows the company's rules. Each mark earns points: **P** Present 1.0 · **LT** Late 0.8 · **H** Half-day present 0.5 · **L** Leave 0.2 · **A** Absent 0.0. A member's attendance % = points ÷ parades marked × 100 (unmarked parades are not counted). A parade's strength = points ÷ members posted × 100. "On parade" counts P, LT and H. (In the database Late is stored as `L` and Leave as `E`, so marks made before these rules keep their meaning: old Excused marks count as Leave.) Dates use Malaysia time and show as DD/MM/YYYY.

## Firebase setup (one time, free)

You already created the project `thkjbb-attendance`, the Firestore database and the web app. `firebase-config.js` is filled in. Two more steps:

1. **Turn on username sign-in.** Firebase console → **Authentication → Sign-in method → Add new provider → Email/Password → Enable** (leave "Email link" off) → **Save**. You can disable the Google provider; it is no longer used.
2. **Publish the rules.** **Firestore Database → Rules**, replace everything with the contents of [`firestore.rules`](firestore.rules), then **Publish**. Do this again whenever `firestore.rules` changes (it changed when the public website was added). (You can delete the old `config/staff` document; it is no longer used.)

Then open Parade HQ at `…/attendance/`. Because no Owner exists yet, it shows **First-time setup**: choose the Owner username and password. **Do this straight away**, before sharing the link: the first person to complete setup becomes the Owner.

After that, as the Owner:

1. **Roster → Import CSV** to load your roster (columns: `Name, Section, Rank, Squad, Squad leader`).
2. **Staff → Issue a post** for each officer and squad leader (display name, username, password, duty, squad). Once roles are set up ([ROLES.md](ROLES.md)), you tick roles instead of choosing a duty.
3. **Staff → Owner recovery key**: set one and keep it safe.

Usernames become fake email addresses (`username@staff.5thkj.app`) inside Firebase; nobody receives email.

### Passwords

Only the Owner sets usernames and passwords. On the Staff page, **Change username / password** gives that person a fresh login with the new details; the old login stops working at once, and their name, duty and past marks stay. (Firebase's free plan cannot edit another person's password directly, so the app swaps in a new login. Old, unused logins remain listed under Firebase → Authentication → Users and can be deleted there if you like.)


If the Owner forgets their password, use **Forgot Owner password?** on the sign-in page with the recovery key: it creates a new Owner login and revokes the old one.

## GitHub Pages

The repository must be **public** for free GitHub Pages. That is safe: the code holds no member data, and the Firebase config is meant to be public. The rules decide who can read records.

**Settings → Pages → Deploy from a branch → `main` / root → Save.** The repository is named `5thkajangbbattendance.github.io` in the `5thkajangbbattendance` organization, so the site appears at `https://5thkajangbbattendance.github.io/`. Add `5thkajangbbattendance.github.io` to Firebase **Authentication → Settings → Authorized domains**.

Never commit roster files or exports (they contain children's names). `.gitignore` blocks `*.csv` and `*.xlsx`.

## Changing things

- **Organisation name, short code, year established:** Settings (gear) as Owner.
- **Squads, sections, ranks, awards:** edit the constants near the top of the main script in `app.html` (`GROUP_LABEL`, `RANKS`, `AWARDS`), and the matching names in `firestore.rules` if you add squads.
- **The pages themselves:** edit `site.html` (public website) or `app.html` (Parade HQ), run `node build.js` to regenerate `index.html` and `attendance/index.html`, then commit and push. Records in Firebase are not affected.
- **Look and feel:** every page follows the "Saturday" design system in [design-system/5th-kajang-bb/MASTER.md](design-system/5th-kajang-bb/MASTER.md), with page rules in `design-system/5th-kajang-bb/pages/` (`website.md`, `parade-hq.md`). It sets the UI style, colours (Brigade Blue `#1E3F7A`, Badge Gold `#A16207`, Crest Red `#C62828` and the rest), Lexend for headings, Atkinson Hyperlegible Next for body text and every number, the spacing scale, buttons, cards, chart colours and anti-patterns to avoid. Colours are CSS variables at the top of each page's `<style>`. The design layer is the block marked `"Saturday" design system layer` at the end of each stylesheet. The Owner's accent colour in Settings still recolours Brigade Blue.

## Free-plan limits

Spark allows 50,000 reads and 20,000 writes a day and 1 GB of storage. Each mark is about 2 small writes; opening the app reads roughly one document per person and per parade. A company of 60–70 with weekly parades uses a few percent at most. If a limit is ever reached, Firebase pauses until the next day; it never charges you on Spark.

## Backups

Download the Excel report after each parade, or export from the Report page now and then.
