# Page override: Parade HQ (staff app)

Applies to `app.html` (built to `attendance/`) and the Inventory app (`inventory-app/`, built to `inventory/`). Everything not listed here follows `../MASTER.md`.

- **Style:** Minimalism & Swiss. Density is a step tighter than the website:
  - card padding 20px (16px on phones)
  - grid gaps 16px
  - page title 28px Lexend
- **Menu:** Night Blue side menu on desktop. The current page is marked by a 4px Badge Gold bar and a lighter background. Phones keep the 5-tab bottom bar, with the current tab's icon and label in Brigade Blue (Dark Gold in the menu sheet).
- **Roll marking:**
  - Status buttons are at least 44px tall with 8px gaps.
  - The chosen status fills with its status colour and keeps its word.
  - No confirmation step.
- **Stat cards:**
  - Label, then number, then note. The number is Atkinson 700 at 36px (30px on phones), tabular.
  - The key stat (Attendance rate) sits on Night Blue with the number in Dark Gold.
- **Charts:** Brigade Blue bars, with the latest parade in Badge Gold. Dashed gridlines, and Atkinson 13px labels.
- **Calendar and date strip:**
  - Date numbers are Atkinson 700.
  - Parade days have a 2px Brigade Blue outline.
  - The chosen day is filled Brigade Blue.
  - Today gets a Badge Gold underline.
- **Tables:** Mist header row with 14px/700 Slate labels. Numbers are right-aligned and tabular. Rows are 48px or taller.

## Professional layer (December 2026)

The last block in the app's stylesheet. It overrides the rules above where they differ.

- **Top bar (computers):** sticky, see-through, with a hairline under it. The left side shows where you are: *Parade HQ › menu group › page*. When a record inside a page is open, it ends with the page as a link, then *Details*. The people search shows a `/` key hint; pressing `/` anywhere (not while typing) jumps to it.
- **Page header:** a 48px rounded icon tile (Sky tint, Brigade Blue icon) for the page, then the title and one line under it. Actions stay on the right.
- **Menu:** 40px rows on computers, group labels in small spaced capitals, the current page's icon in Dark Gold, and the signed-in person pinned to the bottom.
- **Phone menu bar:** the current tab gets a soft pill behind its icon instead of the top bar.
- **Tabs (`.seg`):** a quiet grey track; the chosen tab is raised white (lighter navy in dark mode) with Brigade Blue text.
- **Notices:** the demo note and the backup reminder sit on one quiet line. The reminder has **Later**, which hides it until Parade HQ is opened again.
- **Stat cards:** the page icon sits in a 36px tile in the top-right corner.
- **Tables:** a quieter header in 13px muted labels and a light tint on the row under the pointer.
- **Pop-ups:** a navy-tinted, blurred backdrop. On computers the actions sit on the right at their natural width, with a danger action (Delete, Reset) on the left; the footer is lightly tinted.
- **Staff page:** a summary strip of four figures, **Logins** / **Duties** (or **Roles**) tabs, and a directory: name with @username, chips for the duty or roles, Active/Revoked, and **Manage**. On phones each login is two lines (name with Manage, then chips), and Revoked shows as a tag beside the name. Adding and editing happen in pop-ups, with the dangerous actions grouped at the bottom of **Manage**.
- **Drag to reorder:** wherever ↑/↓ arrows set an order, a six-dot handle sits just before them. While dragging, the row lifts with a Brigade Blue outline (a tinted row in tables), its handle fills Brigade Blue, and the other rows slide aside (no slide with reduced motion).
- **Offline chip:** when there is no signal, an amber pill (cloud with a line through it, “Offline”, and a count of changes waiting) sits in the header: before the theme button on computers, before the avatar on phones (solid amber on the navy phone header). While changes are being sent on a slow line it turns grey with a turning arrow, “Sending…”. It is hidden when everything is sent. Tapping it explains what happens.
- **Install card:** phones only, on the Command page until installed or “Not now”: the app icon (crest emblem on navy, `img/app/`), a one-line reason, then Not now (ghost) and Install / Show me how (primary).
- **Leave requests:** one card per request: the child's name with squad, reference and time; the boy it matched in a tinted strip (amber "Which boy is this?" with **Choose** when unclear); a chip per day with his current mark ("sent late" or "changed by hand" in amber); reason and parent with a WhatsApp link; then Approve / Decline (or Reply on WhatsApp / Undo). Above: four stat cards and a "The leave form" card with the link, Copy and Share on WhatsApp.
