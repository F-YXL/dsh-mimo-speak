/**
 * Pre-push privacy gate.
 *
 * Three layers:
 *   1. every **git-tracked file at HEAD** — exactly the set that gets published;
 *   2. every **blob reachable from any commit** (`--history`), because
 *      `git log -p` publishes the past too, not just the current tree;
 *   3. every **commit identity and message** (`--history`), author, committer
 *      and tagger, plus the tracked **file names** themselves.
 *
 * Nothing here knows who you are: the personal marker list lives in
 * `.privacy-markers`, which is git-ignored, so the guard itself never leaks
 * the strings it guards against.
 *
 * Usage:
 *   node scripts/check-privacy.mjs              # files only (safe for CI)
 *   node scripts/check-privacy.mjs --history    # files + history + identities
 *   node scripts/check-privacy.mjs --verbose    # print every hit, not just the first 20
 *
 * Exit code: 0 clean, 1 findings, 2 the scan itself failed.
 *
 * A line containing the literal token `privacy-scan:allow` is skipped. Use it
 * only for deliberate fixtures (sample keys in a test), never for a real value.
 *
 * `.privacy-markers` format, one entry per line, `#` starts a comment:
 *   keyword     matched with word boundaries, case-insensitive   (e.g. a handle)
 *   *substring  matched anywhere, case-insensitive               (e.g. a hostname)
 * @module dsh-mimo-speak/scripts/check-privacy
 */

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Repository root, derived from this file's location. */
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** Memory ceiling for a single git call (this repo is a few MB). */
const GIT_BUFFER = 256 * 1024 * 1024

/**
 * Generic rules that hold for any open-source repository. Each one is a global
 * regular expression and a stable id the output and the tests key on.
 */
export const RULES = [
  {
    id: 'home-path',
    // /Users/<name>, /home/<name>, C:\Users\<name> — a real machine's layout.
    pattern: /(?:\/Users\/|\/home\/|[A-Za-z]:\\+Users\\+)([A-Za-z0-9._-]+)/g,
    message: 'absolute home directory path',
    /** `match[1]` is the account name; these are conventionally not personal. */
    allow: (_value, match) => /^(?:shared|runner|user|username|your-name|example|<)/.test(match[1] ?? ''),
  },
  {
    id: 'email',
    pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
    message: 'e-mail address',
    allow: match => /(?:@(?:users\.noreply\.github\.com|noreply\.github\.com)|noreply@github\.com|@example\.(?:com|org|net)|@test\.invalid)$/i.test(match),
  },
  {
    id: 'openai-key',
    pattern: /\bsk-[A-Za-z0-9_-]{16,}/g,
    message: 'OpenAI-style API key',
  },
  {
    id: 'github-token',
    pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/g,
    message: 'GitHub token',
  },
  {
    id: 'aws-key',
    pattern: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
    message: 'AWS access key id',
  },
  {
    id: 'google-key',
    pattern: /\bAIza[0-9A-Za-z_-]{35}\b/g,
    message: 'Google API key',
  },
  {
    id: 'slack-token',
    pattern: /\bxox[baprs]-[A-Za-z0-9-]{10,}/g,
    message: 'Slack token',
  },
  {
    id: 'private-key',
    pattern: /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/g,
    message: 'private key block',
  },
  {
    id: 'bearer-token',
    pattern: /\bBearer\s+[A-Za-z0-9._-]{24,}/g,
    message: 'hard-coded bearer token',
  },
  {
    id: 'npm-token',
    pattern: /\bnpm_[A-Za-z0-9]{20,}/g,
    message: 'npm access token',
  },
  {
    id: 'jwt',
    pattern: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g,
    message: 'JSON Web Token',
  },
  {
    id: 'private-ip',
    // RFC1918 + CGNAT (Tailscale) ranges: a home/NAS/tailnet address.
    // Loopback and documentation ranges (192.0.2.0/24 etc.) stay allowed.
    pattern: /(?<![0-9.])(?:10\.(?:\d{1,3}\.){2}\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.(?:\d{1,3}\.)\d{1,3}|192\.168\.(?:\d{1,3}\.)\d{1,3}|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.(?:\d{1,3}\.)\d{1,3})(?![0-9.])/g,
    message: 'private / tailnet IP address',
  },
  {
    id: 'phone',
    // Mainland-China mobile numbers, optionally +86-prefixed.
    pattern: /(?<![0-9])(?:\+?86[- ]?)?1[3-9]\d{9}(?![0-9])/g,
    message: 'mobile phone number',
  },
  {
    id: 'assigned-secret',
    // `apiKey: "…"`, `apiKey: sk-live-…`, `token = '…'`, `password: …`.
    // Quoted and unquoted (YAML/ENV) forms, from 8 characters up.
    pattern: /(api[_-]?key|apikey|secret|token|password|passwd)\s*[:=]\s*(?:'([^'\n]{8,})'|"([^"\n]{8,})"|([A-Za-z0-9._/+=:-]{8,}))/gi,
    message: 'hard-coded credential assignment',
    /**
     * Judge the captured value, not the whole match: an env-var reference, a
     * placeholder or an ALL_CAPS name is not a secret.
     */
    allow: (_value, match) => {
      const captured = match[2] ?? match[3] ?? match[4] ?? ''
      if (/^(?:process\.env|REDACTED|placeholder|your[-_]|\$\{|<)/i.test(captured)) return true
      if (/^[A-Z][A-Z0-9_]*$/.test(captured)) return true            // ENV_VAR name, not a value
      if (/(?:[()[\]|\\{};:=])|\s/.test(captured)) return true     // a code expression
      if (/^(?:stub|test|fake|dummy|sample|demo|example|xxx|none|undefined|null|true|false|changeme)/i.test(captured)) return true
      // Passwords are often plain words: no length/digit exemptions for them.
      if (/^pass(?:word|wd)$/i.test(match[1] ?? '')) return false
      if (captured.length < 12) return true                          // below the key-length floor
      if (!/[0-9]/.test(captured)) return true                       // a word, not a key
      return false
    },
  },
]

/**
 * Read the optional local marker list.
 * @param root - repository root.
 * @returns plain keywords (word-boundary matched) and raw substrings.
 */
export function readMarkers(root = ROOT) {
  const path = join(root, '.privacy-markers')
  if (!existsSync(path)) return { keywords: [], substrings: [] }
  const keywords = []
  const substrings = []
  for (const raw of readFileSync(path, 'utf8').split('\n')) {
    const line = raw.trim()
    if (line === '' || line.startsWith('#')) continue
    if (line.startsWith('*')) substrings.push(line.slice(1).trim())
    else keywords.push(line)
  }
  return { keywords: keywords.filter(Boolean), substrings: substrings.filter(Boolean) }
}

/** Escape a string for use inside a regular expression. */
function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Build the marker rules from a marker list.
 * @param markers - as returned by {@link readMarkers}.
 * @returns rules in the same shape as {@link RULES}.
 */
export function markerRules(markers) {
  const rules = []
  for (const keyword of markers.keywords) {
    rules.push({
      id: 'personal-marker',
      pattern: new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(keyword)}(?![A-Za-z0-9])`, 'gi'),
      message: `personal marker "${keyword[0]}…"`,
    })
  }
  for (const raw of markers.substrings) {
    // Tolerate a leading '*' (the marker file's substring marker).
    const needle = raw.startsWith('*') ? raw.slice(1) : raw
    if (needle === '') continue
    rules.push({
      id: 'personal-substring',
      pattern: new RegExp(escapeRegExp(needle), 'gi'),
      message: 'personal identifier',
    })
  }
  return rules
}

/**
 * The full rule set for one repository: the generic rules plus whatever the
 * local marker file adds. Exported so tests can prove the merge happens.
 * @param root - repository root.
 * @returns rules to scan with.
 */
export function rulesFor(root = ROOT) {
  return [...RULES, ...markerRules(readMarkers(root))]
}

/**
 * Scan one text blob.
 * @param text - file contents.
 * @param file - repository-relative path, echoed in findings.
 * @param rules - rule set to apply.
 * @returns findings, each with `file`, `line`, `rule`, `message` and a masked `match`.
 */
export function scanText(text, file, rules = RULES) {
  const findings = []
  const lines = text.split('\n')
  const SUPPRESSION = 'privacy-scan:allow'
  for (const rule of rules) {
    rule.pattern.lastIndex = 0
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index]
      if (line.includes(SUPPRESSION)) continue
      rule.pattern.lastIndex = 0
      let match
      while ((match = rule.pattern.exec(line)) !== null) {
        const value = match[0]
        if (rule.allow?.(value, match)) continue
        findings.push({
          file,
          line: index + 1,
          rule: rule.id,
          message: rule.message,
          match: value.length > 12 ? `${value.slice(0, 4)}…(${value.length} chars)` : value,
        })
        if (match[0] === '') rule.pattern.lastIndex += 1
      }
    }
  }
  return findings
}

/** `true` when a buffer looks like text rather than a binary artefact. */
export function isProbablyText(buffer) {
  const probe = buffer.subarray(0, 8000)
  if (probe.includes(0)) return false
  return !probe.toString('utf8').includes('\uFFFD')
}

/**
 * List tracked files.
 * @param root - repository root.
 * @returns repository-relative paths.
 */
export function trackedFiles(root = ROOT) {
  return execFileSync('git', ['ls-files', '-z'], { cwd: root, maxBuffer: GIT_BUFFER })
    .toString('utf8')
    .split('\0')
    .filter(Boolean)
}

/**
 * Scan the current tree.
 * @param root - repository root.
 * @returns findings across every tracked text file.
 */
const SUSPICIOUS_FILENAME = /(?:^|\/)(?:\.env(?:\..+)?|credentials(?:\..+)?|\.credentials\.yaml|\.npmrc(?:\..+)?|\.privacy-markers|id_(?:rsa|ed25519|ecdsa)(?:\.pub)?|[^/]+\.(?:token|pem|key|p12|keystore)|\.(?:claude|codex|opencode|cursor)\/.*|settings\.local\.json)$/i

/**
 * Scan tracked file *names*: some files must never be published whatever
 * they contain, and a name alone can leak (a hostname, a person).
 * @param files - repository-relative paths.
 * @returns findings.
 */
export function scanFilenames(files) {
  const findings = []
  for (const file of files) {
    if (file.endsWith('.env.example')) continue
    if (SUSPICIOUS_FILENAME.test(file)) {
      findings.push({
        file,
        line: 0,
        rule: 'suspicious-filename',
        message: 'file name suggests credentials or local-only data',
        match: file.split('/').pop(),
      })
    }
  }
  return findings
}

export function scanRepo(root = ROOT) {
  const rules = rulesFor(root)
  const files = trackedFiles(root)
  const findings = [...scanFilenames(files)]
  for (const file of files) {
    let buffer
    try {
      buffer = readFileSync(join(root, file))
    } catch {
      continue
    }
    if (!isProbablyText(buffer)) continue
    findings.push(...scanText(buffer.toString('utf8'), file, rules))
  }
  return findings
}


/**
 * The public handle encoded in a GitHub noreply mailbox, in every form
 * GitHub has issued: `12345+handle@users.noreply.github.com` (current),
 * `handle@users.noreply.github.com` (old), and `handle@noreply.github.com`.
 * `noreply@github.com` itself is GitHub's own web-merge committer and
 * encodes no handle.
 * @param email - mailbox to inspect.
 * @returns the handle, or `undefined` when the mailbox encodes none.
 */
export function noreplyHandle(email) {
  if (/^noreply@github\.com$/i.test(email)) return undefined
  return email.match(/^(?:\d+\+)?([^@]+)@(?:users\.)?noreply\.github\.com$/i)?.[1]
}

/**
 * Audit commit identities: every author and committer must use a public
 * handle rather than a personal name + mailbox.
 * @param root - repository root.
 * @returns offending `name <email>` pairs, deduplicated.
 */
export function scanIdentities(root = ROOT) {
  const lines = []
  const log = execFileSync('git', ['log', '--all', '--format=%an <%ae>%n%cn <%ce>'], {
    cwd: root,
    maxBuffer: GIT_BUFFER,
  }).toString('utf8')
  lines.push(...log.split('\n'))
  const taggers = execFileSync('git', [
    'for-each-ref', 'refs/tags', '--format=%(taggername) %(taggeremail)',
  ], { cwd: root, maxBuffer: GIT_BUFFER }).toString('utf8')
  lines.push(...taggers.split('\n'))

  const identities = [...new Set(lines.map(line => line.trim()).filter(line => line.includes('<')))]
  const emailRule = RULES.find(entry => entry.id === 'email')
  const marker = markerRules(readMarkers(root))
  const findings = []
  for (const identity of identities) {
    const name = identity.slice(0, identity.lastIndexOf('<')).trim()
    const email = identity.match(/<([^>]+)>/)?.[1] ?? ''
    // Findings are printed in CI logs: never echo the identity itself.
    const masked = `${name.slice(0, 1)}… <…>`
    const allowed = emailRule?.allow ? emailRule.allow(email, [email]) : false
    if (!allowed) {
      findings.push({
        file: '(git history)',
        line: 0,
        rule: 'commit-identity',
        message: 'commit identity leaks a personal mailbox',
        match: masked,
      })
      continue
    }
    // A noreply mailbox encodes the public handle (12345+handle@…); a
    // display name that differs from it publishes a second, real-world name.
    const handle = noreplyHandle(email)
    if (handle && name !== handle) {
      findings.push({
        file: '(git history)',
        line: 0,
        rule: 'commit-identity-name',
        message: 'commit display name differs from the public handle',
        match: masked,
      })
      continue
    }
    if (marker.length > 0 && scanText(identity, '(git history)', marker).length > 0) {
      findings.push({
        file: '(git history)',
        line: 0,
        rule: 'commit-identity',
        message: 'commit identity matches a personal marker',
        match: masked,
      })
    }
  }
  // The *next* commit's identity: a misconfigured machine leaks on commit,
  // and history scans only see it afterwards. Unset config (CI) is fine.
  try {
    const localName = execFileSync('git', ['config', 'user.name'], { cwd: root }).toString().trim()
    const localEmail = execFileSync('git', ['config', 'user.email'], { cwd: root }).toString().trim()
    if (localName !== '' && localEmail !== '') {
      const allowed = emailRule?.allow ? emailRule.allow(localEmail, [localEmail]) : false
      const handle = noreplyHandle(localEmail)
      if (!allowed || (handle && localName !== handle)) {
        findings.push({
          file: '(git config)',
          line: 0,
          rule: 'local-identity',
          message: 'local git user.name/user.email would leak on the next commit',
          match: `${localName.slice(0, 1)}… <…>`,
        })
      }
    }
  } catch { /* no local identity configured */ }
  return findings
}

/**
 * Scan every commit message: `git log` publishes those verbatim too.
 * @param root - repository root.
 * @returns findings.
 */
export function scanMessages(root = ROOT) {
  const rules = rulesFor(root)
  const raw = execFileSync('git', ['log', '--all', '--format=%H%x00%B%x1e'], {
    cwd: root,
    maxBuffer: GIT_BUFFER,
  }).toString('utf8')
  const findings = []
  for (const record of raw.split('\x1e')) {
    const trimmed = record.replace(/^\n+/, '')
    if (trimmed === '') continue
    const nul = trimmed.indexOf('\0')
    if (nul === -1) continue
    const hash = trimmed.slice(0, nul).trim()
    findings.push(...scanText(trimmed.slice(nul + 1), `(commit message) ${hash.slice(0, 7)}`, rules))
  }
  return findings
}

/**
 * Scan the content of every blob reachable from any commit — the part
 * `git log -p` would publish but a worktree scan cannot see.
 * @param root - repository root.
 * @returns findings labelled with the commit-less blob path.
 */
export function scanBlobs(root = ROOT) {
  const rules = rulesFor(root)
  const listing = execFileSync('git', ['rev-list', '--objects', '--all'], {
    cwd: root,
    maxBuffer: GIT_BUFFER,
  }).toString('utf8')

  const paths = new Map()
  for (const line of listing.split('\n')) {
    if (line === '') continue
    const space = line.indexOf(' ')
    const oid = space === -1 ? line : line.slice(0, space)
    if (!paths.has(oid)) paths.set(oid, space === -1 ? '' : line.slice(space + 1))
  }

  const findings = []
  for (const [oid, path] of paths) {
    let type
    try {
      type = execFileSync('git', ['cat-file', '-t', oid], { cwd: root, maxBuffer: GIT_BUFFER }).toString().trim()
    } catch {
      continue
    }
    if (type !== 'blob') continue
    let buffer
    try {
      buffer = execFileSync('git', ['cat-file', 'blob', oid], { cwd: root, maxBuffer: GIT_BUFFER })
    } catch {
      continue
    }
    if (!isProbablyText(buffer)) continue
    findings.push(...scanText(buffer.toString('utf8'), `(history) ${path || oid}`, rules))
  }
  return findings
}

/**
 * Scan every path that ever existed in history against the filename rules
 * and the full rule set: a deleted file's *name* is still published by
 * `git log --name-only`, and a name alone can carry a hostname or a person.
 * @param root - repository root.
 * @returns findings.
 */
export function scanHistoryFilenames(root = ROOT) {
  const listing = execFileSync('git', ['rev-list', '--objects', '--all'], {
    cwd: root,
    maxBuffer: GIT_BUFFER,
  }).toString('utf8')
  const paths = new Set()
  for (const line of listing.split('\n')) {
    const space = line.indexOf(' ')
    if (space !== -1) paths.add(line.slice(space + 1))
  }
  const rules = rulesFor(root)
  const findings = [...scanFilenames([...paths])]
  for (const path of paths) {
    findings.push(...scanText(path, `(history filename) ${path}`, rules))
  }
  return findings
}

/**
 * Everything `--history` covers: blob contents, historical file names,
 * commit identities and commit messages.
 * @param root - repository root.
 * @returns findings.
 */
export function scanHistory(root = ROOT) {
  return [...scanBlobs(root), ...scanHistoryFilenames(root), ...scanIdentities(root), ...scanMessages(root)]
}

/** Print findings in a `file:line  rule  message` shape and return the exit code. */
function report(findings, verbose) {
  if (findings.length === 0) {
    console.log('check-privacy: clean — no credentials, home paths, e-mails or personal markers in tracked files.')
    return 0
  }
  const shown = verbose ? findings : findings.slice(0, 20)
  for (const finding of shown) {
    console.error(`  ${finding.file}:${finding.line}  [${finding.rule}] ${finding.message}  ${finding.match}`)
    // Surface masked findings as CI annotations so a failure is diagnosable
    // from the run page without downloading logs.
    if (process.env.GITHUB_ACTIONS === 'true') {
      console.error(`::error title=check-privacy [${finding.rule}]::${finding.file}:${finding.line} ${finding.message} ${finding.match}`)
    }
  }
  const hidden = findings.length - shown.length
  console.error(`\ncheck-privacy: ${findings.length} finding(s)${hidden > 0 ? `, ${hidden} not shown (use --verbose)` : ''}.`)
  return 1
}

/* istanbul ignore next -- CLI wiring, exercised by tests through the exports above */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = new Set(process.argv.slice(2))
  try {
    const markers = readMarkers(ROOT)
    const markersChecked = markers.keywords.length + markers.substrings.length > 0
    if (!markersChecked && args.has('--require-markers')) {
      console.error('check-privacy: .privacy-markers is missing or empty — refusing to pass a publish gate that cannot check personal names and hostnames. Copy .privacy-markers.example and fill it in.')
      process.exitCode = 1
    } else {
    if (!markersChecked) {
      console.error('check-privacy: note — .privacy-markers is missing, so personal names and hostnames were NOT checked.')
    }
    const fileArg = process.argv.slice(2).find(arg => arg.startsWith('--file='))
    const findings = fileArg
      ? scanText(readFileSync(resolve(fileArg.slice('--file='.length)), 'utf8'), fileArg.slice('--file='.length), rulesFor(ROOT))
      : scanRepo(ROOT)
    if (args.has('--history')) findings.push(...scanHistory(ROOT))
    const code = report(findings, args.has('--verbose'))
    if (code === 0 && args.has('--history')) {
      console.log(`check-privacy: history clean across ${execFileSync('git', ['rev-list', '--all', '--count'], { cwd: ROOT }).toString().trim()} commit(s).`)
    }
    process.exitCode = code
    }
  } catch (error) {
    console.error(`check-privacy: scan failed — ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 2
  }
}
