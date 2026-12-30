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
 * - an `engines.dsh` *range* admits unverified future host releases under
 *   includePrerelease semantics, so the gate must stay an explicit list
 *   that matches the compatibility manifest exactly.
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

test('engines.dsh is an explicit list matching the compatibility manifest', () => {
  const admitted = pkg.engines.dsh.split('||').map(part => part.trim())
  for (const part of admitted) {
    assert.match(part, /^=\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/, `engines.dsh entry ${part} is not an exact version`)
  }
  const admittedSet = new Set(admitted.map(part => part.slice(1)))
  const declared = pkg.dsh.compatibility.dshReleases
  assert.deepEqual(new Set(Object.keys(declared)), admittedSet)
  assert.ok(Object.values(declared).every(value => value === 'compatible'))
  // The host-shared peers admit exactly the same host releases.
  assert.equal(pkg.peerDependencies['@deepseek-ai/dsh-scope'], pkg.engines.dsh)
  assert.equal(pkg.peerDependencies['@deepseek-ai/dsh-credentials'], pkg.engines.dsh)
})

test('engines.dsh admits exactly the verified host releases and no future ones', () => {
  const admitted = pkg.engines.dsh.split('||').map(part => part.trim().slice(1))
  assert.equal(new Set(admitted).size, admitted.length, 'engines.dsh must not contain duplicates')
  assert.deepEqual(admitted, [
    '0.2.2-rc.1', '0.2.2-rc.2', '0.2.2-rc.3', '0.2.2-rc.4', '0.2.2-rc.5',
    '0.2.3-alpha.1', '0.2.3-alpha.2', '0.2.3-alpha.3', '0.2.3-alpha.4',
    '0.3.0-rc.1', '0.3.0-rc.2', '0.3.0-rc.3', '0.3.0-rc.4', '0.3.0-rc.5',
    '0.4.0-alpha.1', '0.4.0-alpha.2', '0.4.0-alpha.3', '0.4.0-rc.1',
    '0.4.0-rc.2', '0.4.1-alpha.1',
  ])
  for (const unverified of ['0.3.0-alpha.1', '0.3.0-rc.6', '0.3.0', '0.4.0-alpha.4', '0.4.0', '0.4.1-alpha.2', '0.4.1']) {
    assert.ok(!admitted.includes(unverified), `${unverified} must stay unadmitted until verified`)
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
