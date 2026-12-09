# Stack health

Each Squadron project's stack at a glance: versions at or near their end of life, and the known vulnerabilities of its Composer and npm packages.

## Use

- **Stack health** in an agent's toolbar opens the panel for the agent's project. **Scan** reads, from the project's last commit:
  - the versions of **PHP** (`.lando.yml`, then `composer.json`), **Symfony**, **Drupal** and **Sylius** (`composer.lock`), **Node.js** (`.nvmrc`, `.lando.yml`, then `package.json`) and **MariaDB** or **MySQL** (`.lando.yml`), each against [endoflife.date](https://endoflife.date): supported, end of life within 6 months, or past it, with the latest release of its branch;
  - `composer audit --locked` on `composer.lock`: each package with its advisories, severity, CVE and link, and the abandoned packages;
  - `npm audit --package-lock-only` on `package-lock.json`: the packages by severity, direct or transitive.
- The panel counts what needs you and groups the findings: Needs you, Coming up, Can wait and Fine. Each line explains itself in the detail, with its advisory, npmjs.com or endoflife.date link. Filter with `/`, narrow by source, sort, and move with `j` / `k`.
- **Fix with an agent** opens New agent in the project with every update to make. Select lines (checkbox or `x`) to send only those; a selected abandoned package is added too.
- A scanned project is scanned again every day. When something new comes up (a new advisory, a version past its end of life), a notification says so and the project's button gets a badge.
- The panel, notifications and messages follow Squadron's language; the text sent to agents is in English.
- Agents can call `stack_report` to scan their project and read the report. Claude Code asks you first.

## What it asks Squadron for

- **Run `git`**: to find the project's root and read its files as committed.
- **Run `docker`**: `composer audit` in `composer:2.11.3` and `npm audit` in `node:22.24.0-slim`, both pinned by digest. Only the lock files and their `composer.json` / `package.json`, as committed, go to the container on its standard input: nothing of the project is mounted. The containers run as `nobody`, with network to reach Packagist's and npm's advisory databases.
- **Network `endoflife.date`**: the end-of-life dates.

## Build

```sh
rustup target add wasm32-wasip2
cargo test
cargo build --release --target wasm32-wasip2
```

Needs Squadron 0.86 or later. Then in Squadron: Settings › Extensions › Add an extension › A folder on this computer.
