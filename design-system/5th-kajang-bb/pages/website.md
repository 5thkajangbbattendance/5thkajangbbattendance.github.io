# Page override: public website

Applies to `site.html` (built to `index.html`), `notices.html`, `form.html`, `uniform.html` and `uniform/receipt.html`. Everything not listed here follows `../MASTER.md`.

- **Style:** Accessible & Ethical, with soft corners. Sections have 64px vertical padding (48px on phones) and alternate between white and Hall Grey.
- **Hero:**
  - A real company photo under a Night Blue overlay at 72%.
  - The heading in white Lexend 700.
  - One plain sentence about when and where we meet.
  - Two buttons: "Join us" (Accent, Badge Gold) and a white-outline secondary button.
  - No slogans and no stat strip.
- **Headings:** website section titles are Lexend 700 at 36px, left-aligned, with no label above them.
- **Numbers on the website:** age ranges, event date tiles, prices and order totals use Atkinson 700 with tabular figures.
- **Forms:**
  - Visible labels above every field.
  - 48px fields on phones.
  - Errors next to the field.
  - A line saying what the details are used for.
- **Receipt:** print-first. Brigade Blue header band with a gold rule, an Atkinson order number and total, and status badges with words.
- **Dates on public pages:** every date question (Forms: Date, and Date and time with a time box beside it) uses the shared calendar from `bb-calendar.html`, which build.js puts into the page. Never the browser's date picker.
- **Leave page (`/leave/`):** the same layout as the forms page: a cover card with only the title "Apply for leave" (plus the officers' note, if set), then question cards: full name, squad, days, reason (worded for members and parents alike). Days are picked with a **Choose days** button that opens the shared calendar (`bb-calendar.html`, the same look as Parade HQ's: Monday first, Saturdays shaded; a bottom sheet on phones, a pop-up next to the button on computers). Tapping a day chooses it, tapping again takes it off, **Done** closes it; never the browser's own date box. Chosen days show as ticked tiles in a two-column grid (date in bold, "Tomorrow" / "Next week" underneath; untick to remove). The reason is one text box. After sending, the button is **Apply again**.
