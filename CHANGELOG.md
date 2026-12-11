## 0.2.1 · 2026-12-11

- Maintenance: no change in use.

## 0.2.0 · 2026-12-09

- Redesigned panel: a card counts what needs you, and the findings are grouped into Needs you, Coming up, Can wait and Fine, each line explained in the detail with its advisory, npmjs.com or endoflife.date link.
- Filter with `/`, narrow by source, sort by severity or name, and move with `j` / `k`.
- Select lines, then Fix N with an agent opens New agent with only those, abandoned packages included when you select them.
- The panel, notifications and messages follow Squadron's language.
- The badge of new alerts shows on the button of the project they belong to only.
- Audits read the lock files of the last commit, no longer the working folder, in pinned Composer and Node images; nothing of the project is mounted.
- Needs Squadron 0.86.

## 0.1.0 · 2026-11-24

- First version: versions of PHP, Symfony, Drupal, Sylius, Node.js and the database against their end of life, and `composer audit` and `npm audit` on the locked packages.
- Scanned again every day, with a notification for what is new.
- Fix with an agent opens New agent with the list of updates; agents can read the report with `stack_report`.
