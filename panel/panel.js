const me = Math.random().toString(36).slice(2)
const send = (type, extra = {}) => squadron.send({ ...extra, type, to: me })
const state = { report: undefined, busy: false, error: '', opened: null, pending: 0, pick: '', shut: new Set(['later', 'fine']), source: 'all', query: '', sort: 'sev', picked: new Set() }

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v)
    else if (k in el && !k.startsWith('aria') && !k.startsWith('data')) el[k] = v
    else el.setAttribute(k, v)
  }
  el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false))
  return el
}

const mono = (s) => h('span', { className: 'mono' }, s)
const code = (s) => h('code', {}, s)
const quote = (s) => `« ${s} »`

const TEXT = {
  en: {
    locale: 'en-GB',
    sev: { critical: 'Critical', high: 'High', medium: 'Medium', moderate: 'Moderate', low: 'Low', '': 'Unrated' },
    groups: {
      needs: ['Needs you', 'Past end of life, high or critical vulnerabilities, audits that did not run'],
      soon: ['Coming up', 'Support ends within six months'],
      later: ['Can wait', 'Medium and low vulnerabilities, abandoned packages'],
      fine: ['Fine', 'Supported, nothing known'],
    },
    sources: { all: 'All', versions: 'Versions', composer: 'Composer', npm: 'npm' },
    loading: 'Loading…',
    needs: (n) => (n > 1 ? ' things need you' : ' thing needs you'),
    nothing: ' Nothing needs you',
    eol: (n) => `${n} version${n > 1 ? 's' : ''} past end of life`,
    vulns: (n) => `${n} package${n > 1 ? 's' : ''} with high or critical vulnerabilities`,
    failed: (n) => `${n} audit${n > 1 ? 's' : ''} that did not run`,
    onlyLater: 'Only updates that can wait, in Coming up and Can wait below.',
    allClear: 'Versions supported and no known vulnerability.',
    scanning: 'Scanning… up to a minute',
    scanned: (w) => `Scanned ${w} · again every day`,
    scan: 'Scan',
    scanAgain: 'Scan again',
    fixAll: 'Fix with an agent',
    fixAllOther: 'Fix all with an agent',
    fixN: (n) => `Fix ${n} with an agent`,
    selected: (n) => [h('b', {}, n), ' selected'],
    deselect: 'Deselect',
    openedAll: 'New agent is open with every update listed. Check it and start it.',
    openedSome: (n) => `New agent is open with the ${n} selected update${n > 1 ? 's' : ''}. Check it and start it.`,
    filter: 'Filter  /',
    filterLabel: 'Filter findings',
    sourceLabel: 'Source',
    sortLabel: 'Sort',
    bySev: 'Severity',
    byName: 'Name',
    versions: 'Versions',
    findings: 'Findings',
    noMatch: 'No finding matches this filter.',
    keys: 'j k move · x select · / filter · esc clear',
    select: (s) => `Select ${s}`,
    selectGroup: (s) => `Select all in ${s}`,
    didNotRun: (k) => `${k} did not run`,
    needDocker: 'Docker is needed for the audits',
    version: {
      eol: (d) => ['End of life since ', mono(d)],
      soon: (d) => ['End of life on ', mono(d)],
      ok: (d) => ['Supported until ', mono(d)],
      unknown: () => 'Not found on endoflife.date',
    },
    advisories: (n) => `${n} advisor${n > 1 ? 'ies' : 'y'}`,
    direct: 'direct',
    transitive: 'transitive',
    abandoned: (by) => (by ? ['Abandoned · use ', code(by)] : 'Abandoned · no replacement named'),
    cleanComposer: 'Composer packages',
    cleanNpm: 'npm packages',
    noVuln: 'No known vulnerability',
    pickHint: 'Pick a line to see what it means and what the agent will do.',
    inUse: 'In use',
    branch: 'Branch',
    latest: 'Latest of branch',
    endOfLife: 'End of life',
    prose: {
      eol: 'This branch gets no more fixes, security ones included. The agent moves off it, on the same major version when it can, then checks tests, cache and build.',
      soon: 'Support ends in less than six months. Select it to plan the upgrade with the rest.',
      ok: 'Nothing to do. The next scan checks it again.',
      unknown: 'endoflife.date has no branch matching this version.',
    },
    onEol: (l) => `${l} on endoflife.date ↗`,
    locked: 'Locked version',
    advisoriesLabel: 'Advisories',
    openAdvisory: 'Open the advisory ↗',
    dependency: 'Dependency',
    directLong: 'Direct, in package.json',
    transitiveLong: 'Transitive, pulled by another package',
    fixedVersion: 'Fixed version',
    available: 'Available',
    noneYet: 'None yet',
    npmProse: { nofix: 'npm audit knows no fixed version yet: the agent can only replace or pin the package that pulls it.', direct: 'Updating it in package.json is usually enough.', transitive: 'The fix comes through the package that pulls it in, or an override.' },
    onNpm: (n) => `${n} on npmjs.com ↗`,
    abandonedProse: (by) => (by ? ['Its author no longer maintains it and points to ', code(by), '.'] : 'Its author no longer maintains it and names no replacement.'),
    abandonedFix: 'Fix all leaves it out. Select it to have the agent replace it.',
    dockerProse: 'The audits run in Docker. Start Docker, then scan again.',
    noOutput: 'No output.',
    cleanProse: (tool, file) => [code(tool), ' found no known vulnerability in ', code(file), '.'],
    startTitle: 'Check this project’s stack',
    startSteps: ['Reads the versions of PHP, Symfony, Drupal, Sylius, Node.js and the database, and checks them on endoflife.date.', 'Runs composer audit and npm audit on the lock files, in Docker.', 'Scans again every day and tells you what is new.'],
    upToAMinute: 'Up to a minute…',
  },
  fr: {
    locale: 'fr-FR',
    sev: { critical: 'Critique', high: 'Élevée', medium: 'Moyenne', moderate: 'Modérée', low: 'Faible', '': 'Non notée' },
    groups: {
      needs: ['À traiter', 'Fin de vie dépassée, failles élevées ou critiques, audits qui n’ont pas tourné'],
      soon: ['Bientôt', 'Fin du support dans moins de six mois'],
      later: ['Peut attendre', 'Failles moyennes et faibles, paquets abandonnés'],
      fine: ['OK', 'Supporté, rien de connu'],
    },
    sources: { all: 'Tout', versions: 'Versions', composer: 'Composer', npm: 'npm' },
    loading: 'Chargement…',
    needs: (n) => (n > 1 ? ' choses vous attendent' : ' chose vous attend'),
    nothing: ' Rien ne vous attend',
    eol: (n) => `${n} version${n > 1 ? 's' : ''} en fin de vie`,
    vulns: (n) => `${n} paquet${n > 1 ? 's' : ''} avec des failles élevées ou critiques`,
    failed: (n) => `${n} audit${n > 1 ? 's' : ''} qui n’${n > 1 ? 'ont' : 'a'} pas tourné`,
    onlyLater: `Seulement des mises à jour qui peuvent attendre, dans ${quote('Bientôt')} et ${quote('Peut attendre')} ci-dessous.`,
    allClear: 'Versions supportées et aucune faille connue.',
    scanning: 'Analyse… jusqu’à une minute',
    scanned: (w) => `Analysé le ${w} · chaque jour`,
    scan: 'Analyser',
    scanAgain: 'Relancer l’analyse',
    fixAll: 'Corriger avec un agent',
    fixAllOther: 'Tout corriger avec un agent',
    fixN: (n) => `Corriger ${n} avec un agent`,
    selected: (n) => [h('b', {}, n), n > 1 ? ' sélectionnés' : ' sélectionné'],
    deselect: 'Désélectionner',
    openedAll: `${quote('Nouvel agent')} est ouvert avec toutes les mises à jour. Vérifiez-le puis lancez-le.`,
    openedSome: (n) => `${quote('Nouvel agent')} est ouvert avec ${n > 1 ? `les ${n} mises à jour sélectionnées` : 'la mise à jour sélectionnée'}. Vérifiez-le puis lancez-le.`,
    filter: 'Filtrer  /',
    filterLabel: 'Filtrer les constats',
    sourceLabel: 'Source',
    sortLabel: 'Trier',
    bySev: 'Gravité',
    byName: 'Nom',
    versions: 'Versions',
    findings: 'Constats',
    noMatch: 'Aucun constat ne correspond à ce filtre.',
    keys: 'j k se déplacer · x sélectionner · / filtrer · échap effacer',
    select: (s) => `Sélectionner ${s}`,
    selectGroup: (s) => `Tout sélectionner dans ${quote(s)}`,
    didNotRun: (k) => `${k} n’a pas tourné`,
    needDocker: 'Les audits ont besoin de Docker',
    version: {
      eol: (d) => ['Fin de vie depuis le ', mono(d)],
      soon: (d) => ['Fin de vie le ', mono(d)],
      ok: (d) => ['Supportée jusqu’au ', mono(d)],
      unknown: () => 'Inconnue d’endoflife.date',
    },
    advisories: (n) => `${n} avis`,
    direct: 'directe',
    transitive: 'transitive',
    abandoned: (by) => (by ? ['Abandonné · remplacé par ', code(by)] : 'Abandonné · aucun remplaçant indiqué'),
    cleanComposer: 'Paquets Composer',
    cleanNpm: 'Paquets npm',
    noVuln: 'Aucune faille connue',
    pickHint: 'Choisissez une ligne pour voir ce qu’elle signifie et ce que fera l’agent.',
    inUse: 'Utilisée',
    branch: 'Branche',
    latest: 'Dernière de la branche',
    endOfLife: 'Fin de vie',
    prose: {
      eol: 'Cette branche ne reçoit plus de correctifs, même de sécurité. L’agent la quitte, sur la même version majeure quand il le peut, puis vérifie tests, cache et build.',
      soon: 'Le support s’arrête dans moins de six mois. Sélectionnez-la pour planifier la montée de version avec le reste.',
      ok: 'Rien à faire. La prochaine analyse la vérifie à nouveau.',
      unknown: 'endoflife.date ne connaît aucune branche pour cette version.',
    },
    onEol: (l) => `${l} sur endoflife.date ↗`,
    locked: 'Version verrouillée',
    advisoriesLabel: 'Avis',
    openAdvisory: 'Ouvrir l’avis ↗',
    dependency: 'Dépendance',
    directLong: 'Directe, dans package.json',
    transitiveLong: 'Transitive, tirée par un autre paquet',
    fixedVersion: 'Version corrigée',
    available: 'Disponible',
    noneYet: 'Aucune pour l’instant',
    npmProse: { nofix: 'npm audit ne connaît pas encore de version corrigée : l’agent peut seulement remplacer ou épingler le paquet qui la tire.', direct: 'La mettre à jour dans package.json suffit en général.', transitive: 'Le correctif passe par le paquet qui la tire, ou par un override.' },
    onNpm: (n) => `${n} sur npmjs.com ↗`,
    abandonedProse: (by) => (by ? ['Son auteur ne le maintient plus et renvoie vers ', code(by), '.'] : 'Son auteur ne le maintient plus et n’indique aucun remplaçant.'),
    abandonedFix: `${quote('Tout corriger')} le laisse de côté. Sélectionnez-le pour que l’agent le remplace.`,
    dockerProse: 'Les audits tournent dans Docker. Démarrez Docker, puis relancez l’analyse.',
    noOutput: 'Aucune sortie.',
    cleanProse: (tool, file) => [code(tool), ' n’a trouvé aucune faille connue dans ', code(file), '.'],
    startTitle: 'Vérifier la stack de ce projet',
    startSteps: ['Lit les versions de PHP, Symfony, Drupal, Sylius, Node.js et de la base de données, et les vérifie sur endoflife.date.', 'Lance composer audit et npm audit sur les fichiers lock, dans Docker.', 'Relance l’analyse chaque jour et vous signale ce qui est nouveau.'],
    upToAMinute: 'Jusqu’à une minute…',
  },
}
let t = TEXT[squadron.lang] || TEXT.en

const RANK = { failed: 9, critical: 8, eol: 7, high: 6, medium: 5, moderate: 5, soon: 4, low: 3, unknown: 2, abandoned: 1, ok: 0 }
const day = (d) => (d ? new Date(d + 'T00:00:00').toLocaleDateString(t.locale, { day: 'numeric', month: 'short', year: 'numeric' }) : '—')
const when = (ms) => new Date(ms).toLocaleString(t.locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const tone = (sev) => (RANK[sev] >= 6 ? 'bad' : RANK[sev] === 5 ? 'mid' : '')
const chip = (sev) => h('span', { className: 'sev ' + tone(sev) }, t.sev[sev] || t.sev[''])
const worst = (list) => list.reduce((a, b) => ((RANK[b] || 0) > (RANK[a] || 0) ? b : a), '')
const GROUPS = ['needs', 'soon', 'later', 'fine']

function items(r) {
  const out = []
  for (const [kind, data, source] of [['composer audit', r.composer, 'composer'], ['npm audit', r.npm, 'npm']]) {
    if (data !== null) continue
    out.push({ key: 'x:' + source, source, group: 'needs', tone: 'err', type: 'failed', rank: RANK.failed, name: t.didNotRun(kind), sub: () => t.needDocker, note: (r.notes.find((n) => n.startsWith(kind)) || '').replace(/^.*?could not run:\s*/, '') })
  }
  for (const v of r.versions) {
    const status = t.version[v.status] ? v.status : 'unknown'
    const group = { eol: 'needs', soon: 'soon', ok: 'fine' }[status] || 'later'
    out.push({ key: 'v:' + v.product, source: 'versions', group, tone: status === 'eol' ? 'err' : '', type: 'version', rank: RANK[status], select: status === 'eol' || status === 'soon', name: v.label, ver: v.version, sub: () => t.version[status](day(v.eol)), status, v })
  }
  for (const p of r.composer || []) {
    const sev = worst(p.advisories.map((a) => a.severity))
    out.push({ key: 'c:' + p.name, source: 'composer', group: RANK[sev] >= 6 ? 'needs' : 'later', tone: RANK[sev] >= 6 ? 'err' : '', type: 'composer', rank: RANK[sev] || RANK.unknown, select: true, code: true, name: p.name, sev, sub: () => [chip(sev), ` ${t.advisories(p.advisories.length)} · Composer`], p })
  }
  for (const p of r.npm ? r.npm.packages : [])
    out.push({ key: 'n:' + p.name, source: 'npm', group: RANK[p.severity] >= 6 ? 'needs' : 'later', tone: RANK[p.severity] >= 6 ? 'err' : '', type: 'npm', rank: RANK[p.severity] || RANK.unknown, select: true, code: true, name: p.name, sev: p.severity, sub: () => [chip(p.severity), ` ${p.direct ? t.direct : t.transitive} · npm`], p })
  for (const [n, by] of r.abandoned) out.push({ key: 'a:' + n, source: 'composer', group: 'later', type: 'abandoned', rank: RANK.abandoned, select: true, code: true, name: n, sub: () => t.abandoned(by), by })
  if (r.composer && !r.composer.length) out.push({ key: 'ok:composer', source: 'composer', group: 'fine', type: 'clean', rank: 0, name: t.cleanComposer, sub: () => t.noVuln, tool: 'composer audit', file: 'composer.lock' })
  if (r.npm && !r.npm.packages.length) out.push({ key: 'ok:npm', source: 'npm', group: 'fine', type: 'clean', rank: 0, name: t.cleanNpm, sub: () => t.noVuln, tool: 'npm audit', file: 'package-lock.json' })
  for (const i of out) i.find = [i.name, i.ver, t.sev[i.sev], i.by, t.sources[i.source], t.groups[i.group][0]].filter(Boolean).join(' ').toLowerCase()
  return out
}

function visible(list) {
  const q = state.query.trim().toLowerCase()
  return list
    .filter((i) => (state.source === 'all' || i.source === state.source) && (!q || i.find.includes(q)))
    .sort((a, b) => (state.sort === 'name' ? a.name.localeCompare(b.name) : b.rank - a.rank || a.name.localeCompare(b.name)))
}

const title = (i) => (i.code ? code(i.name) : [i.name, i.ver && [' ', mono(i.ver)]])

function scan() {
  state.busy = true
  state.error = ''
  state.opened = null
  render()
  send('scan')
}

function fix(only) {
  state.pending = only.length
  state.opened = null
  send('fix', only.length ? { only } : {})
}

function focusKey(key, what = '.item') {
  const el = document.querySelector(`${what}[data-key="${CSS.escape(key)}"]`)
  if (!el) return
  el.focus({ preventScroll: true })
  el.scrollIntoView({ block: 'nearest' })
}

function pick(key) {
  state.pick = key
  render()
  focusKey(key)
}

function toggle(key, what) {
  state.opened = null
  if (state.picked.has(key)) state.picked.delete(key)
  else if (key) state.picked.add(key)
  render()
  focusKey(key, what)
}

function reveal(key, list) {
  const i = list.find((x) => x.key === key)
  if (!i) return
  if (state.source !== 'all' && state.source !== i.source) state.source = 'all'
  if (state.query && !i.find.includes(state.query.trim().toLowerCase())) state.query = ''
  state.shut.delete(i.group)
  pick(key)
}

function hero(r, list) {
  const needs = list.filter((i) => i.group === 'needs')
  const n = (...types) => needs.filter((i) => types.includes(i.type)).length
  const said = [n('version') && t.eol(n('version')), n('composer', 'npm') && t.vulns(n('composer', 'npm')), n('failed') && t.failed(n('failed'))].filter(Boolean)
  const fixable = list.some((i) => i.select && i.type !== 'abandoned')
  const picked = state.picked.size > 0
  return h(
    'section',
    { className: 'hero' + (needs.length ? ' waiting' : ''), 'aria-labelledby': 'hero-title' },
    h(
      'div',
      {},
      h('h2', { id: 'hero-title' }, needs.length ? [h('span', { className: 'count' }, needs.length), t.needs(needs.length)] : [h('span', { className: 'check', 'aria-hidden': 'true' }, '✓'), t.nothing]),
      h('p', {}, needs.length ? said.join(', ') + '.' : fixable ? t.onlyLater : t.allClear),
      h('p', { className: 'when' }, state.busy ? [h('span', { className: 'spin', 'aria-hidden': 'true' }), t.scanning] : t.scanned(when(r.at))),
    ),
    h(
      'div',
      { className: 'hero-actions' },
      h('button', { onclick: scan, disabled: state.busy }, t.scan),
      fixable && h('button', { className: picked ? '' : 'primary', onclick: () => fix([]), disabled: state.busy }, picked ? t.fixAllOther : t.fixAll),
    ),
  )
}

function strip(r, list) {
  return h(
    'ul',
    { className: 'strip', 'aria-label': t.versions },
    r.versions.map((v) => {
      const i = list.find((x) => x.key === 'v:' + v.product)
      const said = [].concat(i.sub()).map((x) => (typeof x === 'string' ? x : x.textContent)).join('')
      return h('li', {}, h('button', { className: 'ver ' + i.status, 'aria-current': String(state.pick === i.key), title: said, onclick: () => reveal(i.key, list) }, h('span', { className: 'dot', 'aria-hidden': 'true' }), v.label, ' ', mono(v.version), h('span', { className: 'vh' }, ', ' + said)))
    }),
  )
}

function toolbar(list) {
  const count = (k) => list.filter((i) => i.group !== 'fine' && (k === 'all' || i.source === k)).length
  return h(
    'div',
    { className: 'toolbar' },
    h('input', {
      type: 'search',
      id: 'q',
      placeholder: t.filter,
      'aria-label': t.filterLabel,
      value: state.query,
      oninput: (e) => {
        state.query = e.target.value
        render()
        const f = document.getElementById('q')
        f.focus()
        f.setSelectionRange(f.value.length, f.value.length)
      },
    }),
    h('div', { className: 'segments', role: 'group', 'aria-label': t.sourceLabel }, Object.entries(t.sources).map(([k, label]) => h('button', { 'aria-pressed': String(state.source === k), onclick: () => ((state.source = k), render()) }, label, h('span', { className: 'n' }, count(k))))),
    h('div', { className: 'segments sort', role: 'group', 'aria-label': t.sortLabel }, [['sev', t.bySev], ['name', t.byName]].map(([k, label]) => h('button', { 'aria-pressed': String(state.sort === k), onclick: () => ((state.sort = k), render()) }, label))),
  )
}

function master(list) {
  const shown = visible(list)
  const filtering = state.query.trim() || state.source !== 'all'
  if (!shown.length) return h('nav', { className: 'master', 'aria-label': t.findings }, h('p', { className: 'none' }, t.noMatch))
  return h(
    'nav',
    { className: 'master', 'aria-label': t.findings },
    GROUPS.map((g) => {
      const rows = shown.filter((i) => i.group === g)
      if (!rows.length) return null
      const [label, help] = t.groups[g]
      const shut = !filtering && state.shut.has(g)
      const sel = rows.filter((i) => i.select)
      const on = sel.filter((i) => state.picked.has(i.key)).length
      return h(
        'div',
        { className: 'group' },
        h(
          'div',
          { className: 'ghead' },
          sel.length
            ? h('input', { type: 'checkbox', checked: on === sel.length, indeterminate: on > 0 && on < sel.length, 'data-key': 'g:' + g, 'aria-label': t.selectGroup(label), onchange: () => (sel.forEach((i) => (on === sel.length ? state.picked.delete(i.key) : state.picked.add(i.key))), toggle('', 'input'), focusKey('g:' + g, 'input')) })
            : h('span', { className: 'cb-space' }),
          h(
            'button',
            { className: 'group-head', 'aria-expanded': String(!shut), title: help, onclick: () => (shut ? state.shut.delete(g) : state.shut.add(g), render()) },
            h('span', { className: 'chev', 'aria-hidden': 'true' }, shut ? '▸' : '▾'),
            h('span', { className: 'glabel' }, label),
            h('span', { className: g === 'needs' ? 'gcount wait' : 'gcount' }, rows.length),
          ),
        ),
        !shut &&
          h(
            'ul',
            {},
            rows.map((i) =>
              h(
                'li',
                { className: 'line' + (g === 'needs' ? ' needs' : '') },
                i.select ? h('input', { type: 'checkbox', checked: state.picked.has(i.key), 'data-key': i.key, 'aria-label': t.select(i.name), onchange: () => toggle(i.key, 'input') }) : h('span', { className: 'cb-space' }),
                h('button', { className: 'item ' + (i.tone || ''), 'data-key': i.key, 'aria-current': String(state.pick === i.key), onclick: () => pick(i.key) }, h('span', { className: 'ititle' }, title(i)), h('span', { className: 'isub' }, i.sub())),
              ),
            ),
          ),
      )
    }),
  )
}

function facts(rows) {
  return h('dl', { className: 'facts' }, rows.map(([k, v, isMono]) => [h('dt', {}, k), h('dd', { className: isMono ? 'mono' : '' }, v)]))
}

function detail(i) {
  if (!i) return h('section', { className: 'detail none' }, h('p', {}, t.pickHint))
  const body = []
  if (i.type === 'version') {
    const v = i.v
    body.push(
      h('p', { className: 'state ' + i.status }, i.sub()),
      facts([[t.inUse, v.version, 1], [t.branch, v.cycle, 1], [t.latest, v.latest || '—', 1], [t.endOfLife, day(v.eol), 1]]),
      h('p', { className: 'prose' }, t.prose[i.status]),
      h('a', { href: `https://endoflife.date/${v.product}`, className: 'ext' }, t.onEol(v.label)),
    )
  } else if (i.type === 'composer') {
    body.push(
      facts([[t.locked, i.p.version, 1], [t.advisoriesLabel, String(i.p.advisories.length), 1]]),
      h('ul', { className: 'advs' }, i.p.advisories.map((a) => h('li', {}, h('div', { className: 'adv-head' }, chip(a.severity), a.cve && h('span', { className: 'mono dim' }, a.cve)), h('p', {}, a.title), a.link && h('a', { href: a.link, className: 'ext' }, t.openAdvisory)))),
    )
  } else if (i.type === 'npm') {
    body.push(
      h('div', { className: 'adv-head' }, chip(i.p.severity)),
      facts([[t.dependency, i.p.direct ? t.directLong : t.transitiveLong], [t.fixedVersion, i.p.fix ? t.available : t.noneYet]]),
      h('p', { className: 'prose' }, !i.p.fix ? t.npmProse.nofix : i.p.direct ? t.npmProse.direct : t.npmProse.transitive),
      h('a', { href: `https://www.npmjs.com/package/${i.p.name}`, className: 'ext' }, t.onNpm(i.p.name)),
    )
  } else if (i.type === 'abandoned') {
    body.push(h('p', { className: 'prose' }, t.abandonedProse(i.by)), h('p', { className: 'prose dim' }, t.abandonedFix))
  } else if (i.type === 'failed') {
    body.push(h('pre', { className: 'out' }, i.note || t.noOutput), h('p', { className: 'prose' }, t.dockerProse), h('button', { onclick: scan, disabled: state.busy }, t.scanAgain))
  } else if (i.type === 'clean') {
    body.push(h('p', { className: 'prose' }, t.cleanProse(i.tool, i.file)))
  }
  return h('section', { className: 'detail', 'aria-labelledby': 'd-title' }, h('h3', { id: 'd-title', className: i.code ? 'mono' : '' }, title(i)), ...body)
}

function footer() {
  const n = state.picked.size
  return h(
    'footer',
    { className: 'foot' },
    state.opened !== null
      ? h('span', { className: 'ok', role: 'status' }, state.opened ? t.openedSome(state.opened) : t.openedAll)
      : n
        ? [h('span', { className: 'sel' }, t.selected(n)), h('button', { className: 'ghost', onclick: () => (state.picked.clear(), render()) }, t.deselect)]
        : h('span', { className: 'keys' }, t.keys),
    n > 0 && h('button', { className: 'primary', onclick: () => fix([...state.picked]), disabled: state.busy }, t.fixN(n)),
  )
}

function start() {
  return h(
    'section',
    { className: 'start', 'aria-labelledby': 'start-title' },
    h('h2', { id: 'start-title' }, t.startTitle),
    h('ol', {}, t.startSteps.map((s) => h('li', {}, s))),
    state.error && h('p', { className: 'err-line', role: 'alert' }, state.error),
    h('div', { className: 'start-actions' }, h('button', { className: 'primary', onclick: scan, disabled: state.busy }, t.scan), state.busy && h('span', { className: 'dim' }, h('span', { className: 'spin', 'aria-hidden': 'true' }), t.upToAMinute)),
  )
}

function render() {
  document.documentElement.lang = t === TEXT.fr ? 'fr' : 'en'
  const r = state.report
  const app = document.getElementById('app')
  if (r === undefined) return app.replaceChildren(h('p', { className: 'dim' }, t.loading))
  if (r === null) return app.replaceChildren(start())
  const list = items(r)
  for (const k of state.picked) if (!list.some((i) => i.key === k && i.select)) state.picked.delete(k)
  if (!list.some((i) => i.key === state.pick)) state.pick = (visible(list).find((i) => i.group === 'needs' || i.group === 'soon') || {}).key || ''
  app.replaceChildren(
    hero(r, list),
    state.error && h('p', { className: 'err-line', role: 'alert' }, state.error),
    strip(r, list),
    toolbar(list),
    h('div', { className: 'split' + (state.busy ? ' stale' : '') }, master(list), detail(list.find((i) => i.key === state.pick))),
    footer(),
  )
}

document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || !state.report) return
  const inField = e.target.matches && e.target.matches('input[type=search]')
  if (e.key === '/' && !inField) return e.preventDefault(), document.getElementById('q').focus()
  if (inField) {
    if (e.key === 'Escape') (state.query = ''), render(), document.getElementById('q').focus()
    if (e.key === 'ArrowDown') e.preventDefault(), document.querySelector('.item') && pick(document.querySelector('.item').dataset.key)
    return
  }
  if (e.key === 'Escape') return state.picked.size && ((state.opened = null), state.picked.clear(), render(), focusKey(state.pick))
  const onItem = e.target.closest && e.target.closest('.item')
  const all = [...document.querySelectorAll('.item')]
  const at = all.findIndex((b) => b.dataset.key === state.pick)
  if (e.key === 'j' || (onItem && e.key === 'ArrowDown')) e.preventDefault(), all.length && pick(all[Math.min(at + 1, all.length - 1)].dataset.key)
  else if (e.key === 'k' || (onItem && e.key === 'ArrowUp')) e.preventDefault(), all.length && pick(all[Math.max(at - 1, 0)].dataset.key)
  else if (e.key === 'x' || (onItem && e.key === ' ')) {
    e.preventDefault()
    if (document.querySelector(`input[data-key="${CSS.escape(state.pick)}"]`)) toggle(state.pick, '.item')
  }
})

squadron.on((msg) => {
  if (!msg || msg.to !== me) return
  if (msg.type === 'report') {
    state.report = msg.report
    state.busy = false
  } else if (msg.type === 'opened') {
    state.opened = state.pending
    state.picked.clear()
  } else if (msg.type === 'error') {
    state.busy = false
    state.error = msg.message
    if (state.report === undefined) state.report = null
  }
  render()
})

squadron.language((l) => {
  t = TEXT[l] || TEXT.en
  render()
})

render()
send('ready')
