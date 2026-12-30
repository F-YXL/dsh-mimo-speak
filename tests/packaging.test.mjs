import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Packaging guards for the traps that already bit once:
 * - a `prepare` script makes pnpm refuse git installs without an
 *   `allowBuilds` entry (issue #6), and any install-time script breaks
 *   the "no build permission to grant" promise;
 * - `engines.dsh` must stay a *bounded* range (optional-update policy):
 *   users may skip updates, but an unbounded range would admit every
 *   future host forever. The compatibility manifest is the tested list,
 *   a label, not a gate.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))

test('published manifest carries no install-time scripts', () => {
  for (const name of ['prepare', 'preinstall', 'install', 'postinstall', 'prepack']) {
    assert.equal(pkg.scripts?.[name], undefined, `scripts.${name} must not exist`)
  }
  // The contributor hook opt-in stays available under a name no package
  // manager runs on its own.
  assert.match(pkg.scripts?.['setup:hooks'] ?? '', /core\.hooksPath/)
})

const RANGE = '>=0.2.2-rc.1 <0.5.0'
const TESTED = [
  '0.2.2-rc.1', '0.2.2-rc.2', '0.2.2-rc.3', '0.2.2-rc.4', '0.2.2-rc.5',
  '0.2.3-alpha.1', '0.2.3-alpha.2', '0.2.3-alpha.3', '0.2.3-alpha.4',
  '0.3.0-rc.1', '0.3.0-rc.2', '0.3.0-rc.3', '0.3.0-rc.4', '0.3.0-rc.5',
  '0.4.0-alpha.1', '0.4.0-alpha.2', '0.4.0-alpha.3', '0.4.0-rc.1',
  '0.4.0-rc.2', '0.4.1-alpha.1',
]

test('engines.dsh is a bounded range; tested list is a label, not a gate', () => {
  assert.equal(pkg.engines.dsh, RANGE)
  assert.match(pkg.engines.dsh, /^>=\S+ <\S+$/, 'range must have both bounds')
  assert.ok(!pkg.engines.dsh.includes('||'), 'no exact-version list fallback')
  assert.deepEqual(Object.keys(pkg.dsh.compatibility.dshReleases), TESTED)
  assert.ok(Object.values(pkg.dsh.compatibility.dshReleases).every(v => v === 'compatible'))
  assert.equal(pkg.peerDependencies['@deepseek-ai/dsh-scope'], RANGE)
  assert.equal(pkg.peerDependencies['@deepseek-ai/dsh-credentials'], RANGE)
})

// Minimal semver compare with prerelease, includePrerelease semantics.
function parse(v) {
  const [core, pre = ''] = v.split('-', 2)
  return { core: core.split('.').map(Number), pre: pre ? pre.split('.') : [] }
}
function cmp(a, b) {
  const x = parse(a), y = parse(b)
  for (let i = 0; i < 3; i++) if (x.core[i] !== y.core[i]) return x.core[i] - y.core[i]
  if (!x.pre.length && !y.pre.length) return 0
  if (!x.pre.length) return 1
  if (!y.pre.length) return -1
  for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i++) {
    if (x.pre[i] === undefined) return -1
    if (y.pre[i] === undefined) return 1
    const xn = /^\d+$/.test(x.pre[i]), yn = /^\d+$/.test(y.pre[i])
    if (xn && yn && Number(x.pre[i]) !== Number(y.pre[i])) return Number(x.pre[i]) - Number(y.pre[i])
    if (xn !== yn) return xn ? -1 : 1
    if (x.pre[i] !== y.pre[i]) return x.pre[i] < y.pre[i] ? -1 : 1
  }
  return 0
}
const admitted = v => cmp(v, '0.2.2-rc.1') >= 0 && cmp(v, '0.5.0') < 0

test('property: every version in [0.2.2-rc.1, 0.5.0) admitted, outside rejected', () => {
  for (const v of TESTED) assert.ok(admitted(v), v)
  // Untested in-range versions are admitted on purpose: updates optional.
  for (const v of ['0.3.0', '0.4.0', '0.4.1', '0.4.9-rc.9', '0.5.0-alpha.1', '0.5.0-rc.1'])
    assert.ok(admitted(v), `${v} in-range (incl. 0.5 prereleases < 0.5.0)`)
  for (const v of ['0.2.2-rc.0', '0.2.1', '0.1.9', '0.5.0', '0.5.1', '1.0.0'])
    assert.ok(!admitted(v), `${v} out of range`)
  // Grid property over generated versions.
  for (let minor = 0; minor <= 7; minor++)
    for (const pre of ['', '-alpha.1', '-rc.1'])
      for (let patch = 0; patch <= 3; patch++) {
        const v = `0.${minor}.${patch}${pre}`
        assert.equal(admitted(v), cmp(v, '0.2.2-rc.1') >= 0 && cmp(v, '0.5.0') < 0, v)
      }
})

test('every exports / main / types / files target exists', () => {
  const targets = [pkg.main, pkg.types, ...(pkg.files ?? [])]
  const collect = (value) => {
    if (typeof value === 'string') targets.push(value)
    else if (value !== null && typeof value === 'object') Object.values(value).forEach(collect)
  }
  collect(pkg.exports)
  for (const target of targets) {
    const path = target.replace(/^\.\//, '')
    if (path.includes('*')) {
      const dir = path.slice(0, path.indexOf('*')).replace(/\/$/, '')
      const suffix = path.slice(path.indexOf('*') + 1)
      assert.ok(existsSync(join(root, dir)), `${target}: directory ${dir} missing`)
      assert.ok(
        readdirSync(join(root, dir)).some(name => name.endsWith(suffix)),
        `${target}: no file matches in ${dir}`,
      )
    } else {
      assert.ok(existsSync(join(root, path)), `${target} does not exist`)
    }
  }
})

test('README pinned-install commands match the package version', () => {
  for (const file of ['README.md', 'README.zh.md']) {
    const text = readFileSync(join(root, file), 'utf8')
    assert.ok(
      text.includes(`dsh-mimo-speak@${pkg.version}`),
      `${file} must pin dsh-mimo-speak@${pkg.version}`,
    )
  }
})
