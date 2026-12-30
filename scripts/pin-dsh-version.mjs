#!/usr/bin/env node
/**
 * pin-dsh-version.mjs — 把本插件重新对准某一个 dsh release。
 *
 * dsh 的版本规则（来自官方 publish 文档与 peerDependencies 实测）：
 *   - 所有 @deepseek-ai/dsh-* 包（含 dsh-scope）共用同一个 release 版本号，
 *     例如 0.2.0-rc.2 的整条 dsh-* 线都标 0.2.0-rc.2；
 *   - @deepseek-ai/cordis 与 @deepseek-ai/schemastery 是独立版本号，不跟随
 *     release，必须按该 release 的 peer/dependency 实测值取（见下方 npm 查询）；
 *   - 与宿主共享实例的包（cordis、dsh-scope）要同时写在 peerDependencies 与
 *     devDependencies 里；其余 dsh-* 只在 devDependencies（仅类型检查用）；
 *   - 安装器只读 engines.dsh：有界范围 >=0.2.2-rc.1 <0.5.0（更新可选）。
 *     本脚本不改 engines；dsh.compatibility.dshReleases 是已实测名单标注。
 *
 * 用法：
 *   node scripts/pin-dsh-version.mjs <release> [--self] [--install] [--dry-run]
 *                                         [--cordis=<range>] [--schemastery=<range>]
 *
 *   <release>    目标 dsh 版本，如 0.2.0-rc.2 / 0.1.7-rc.2
 *   --self       顺便把插件自身 version 也改成 <release>（默认不改，插件版本独立）
 *   --install    改完直接跑 npm install（默认只改 package.json 并打印提示）
 *   --dry-run    只打印将要改什么，不写文件
 *   --cordis / --schemastery  手动指定这两个独立包的版本区间，跳过 npm 查询
 *
 * 改完 package.json 后，记得跑 npm install 让 node_modules / lockfile 跟上。
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { execFileSync } from 'node:child_process'

const HERE = dirname(fileURLToPath(import.meta.url))
const PKG_PATH = join(HERE, '..', 'package.json')

/** 解析 argv：位置参数取第一个非 -- 开头，其余是 --key[=val]。 */
function parseArgs(argv) {
  const opts = { release: null, self: false, install: false, dryRun: false, cordis: null, schemastery: null }
  for (const arg of argv.slice(2)) {
    if (arg === '--self') opts.self = true
    else if (arg === '--install') opts.install = true
    else if (arg === '--dry-run') opts.dryRun = true
    else if (arg.startsWith('--cordis=')) {
      opts.cordis = arg.slice('--cordis='.length)
      if (opts.cordis === '') { console.error('--cordis= 不能为空，要么给区间，要么去掉该参数'); process.exit(2) }
    } else if (arg.startsWith('--schemastery=')) {
      opts.schemastery = arg.slice('--schemastery='.length)
      if (opts.schemastery === '') { console.error('--schemastery= 不能为空，要么给区间，要么去掉该参数'); process.exit(2) }
    } else if (arg.startsWith('--')) { console.error(`未知参数：${arg}`); process.exit(2) }
    else if (opts.release === null) opts.release = arg
    else { console.error(`多余的位置参数：${arg}`); process.exit(2) }
  }
  return opts
}

/** engines.dsh 只写显式等值：整 pin 移动后只放行这一个已验证 release。 */
function exactEngines(release) {
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(release)) {
    console.error(`"${release}" 不是合法的 release 版本号`); process.exit(2)
  }
  return `=${release}`
}

/**
 * 查 npm 上该 release 配套的某个 peer/dependency 区间；失败返回 null。
 * field 传整个对象字段名（如 `peerDependencies`），key 传其中的包名（如 `cordis`）。
 * 不能用 `npm view ... peerDependencies.cordis` 这种点号深查：对 `@deepseek-ai/` 开头的
 * 包名，npm 会返回空串，导致静默回退到旧值。
 */
function queryRange(pkg, field, key) {
  try {
    const out = execFileSync('npm', ['view', `${pkg}@${releaseArg}`, field, '--json'], { encoding: 'utf8' })
    const parsed = JSON.parse(out)
    const obj = parsed?.[field] ?? parsed
    if (obj !== null && typeof obj === 'object') {
      const exact = obj[key]
      if (typeof exact === 'string') return exact
      const scoped = obj[`@deepseek-ai/${key}`]
      if (typeof scoped === 'string') return scoped
    }
    return typeof obj === 'string' ? obj : null
  } catch {
    return null
  }
}

const args = parseArgs(process.argv)
if (!args.release) {
  console.error('用法: node scripts/pin-dsh-version.mjs <release> [--self] [--install] [--dry-run] [--cordis=<range>] [--schemastery=<range>]')
  process.exit(2)
}
const releaseArg = args.release

const pkg = JSON.parse(readFileSync(PKG_PATH, 'utf8'))
const changes = []

// 1) 其余 @deepseek-ai/dsh-* 包（dsh-scope 单独在 1.5 处理）：peer + dev 两处都对齐到
//    release。dsh 的每个 release 都会全量发布整套 dsh-* 包，所以直接改版本即可，
//    不要按 existsOnNpm 移除——网络抖动会让合法的包被误删（实测 dsh-api-remotes@0.1.7-rc.2 等是存在的）。
for (const bucket of ['peerDependencies', 'devDependencies']) {
  const deps = pkg[bucket]
  if (!deps) continue
  for (const name of Object.keys(deps)) {
    if (name === '@deepseek-ai/cordis' || name === '@deepseek-ai/schemastery') continue
    if (name === '@deepseek-ai/dsh-scope') continue
    if (name === '@deepseek-ai/dsh-credentials' && bucket === 'peerDependencies') continue
    if (name !== '@deepseek-ai/dsh' && !name.startsWith('@deepseek-ai/dsh-')) continue
    if (deps[name] !== releaseArg) {
      changes.push(`${bucket} ${name}: ${deps[name]} → ${releaseArg}`)
      deps[name] = releaseArg
    }
  }
}

// 1.5) 宿主共享包 dsh-scope：实测 0.2.0 起新增（0.1.x 没有这个包，0.2.0 才列为 peer）。
//      用版本规则判断（不依赖网络查询，避免抖动误判）：目标 release 的 major.minor >= 0.2 则确保
//      peer + dev 都有（版本=release），否则从两处移除。这样在 0.1.x ↔ 0.2.0 之间来回 pin 都合法。
const SCOPE = '@deepseek-ai/dsh-scope'
const mm = /^(\d+)\.(\d+)/.exec(releaseArg)
const scopeBorn = mm !== null && (Number(mm[1]) > 0 || Number(mm[2]) >= 2)
if (scopeBorn) {
  for (const bucket of ['peerDependencies', 'devDependencies']) {
    pkg[bucket] = pkg[bucket] ?? {}
    if (pkg[bucket][SCOPE] !== releaseArg) {
      changes.push(`${bucket} ${SCOPE}: ${pkg[bucket][SCOPE] ?? '(无)'} → ${releaseArg}`)
      pkg[bucket][SCOPE] = releaseArg
    }
  }
} else {
  for (const bucket of ['peerDependencies', 'devDependencies']) {
    if (pkg[bucket]?.[SCOPE] !== undefined) {
      changes.push(`${bucket} ${SCOPE}: 移除（目标 release ${releaseArg} 早于 0.2.0，无此包）`)
      delete pkg[bucket][SCOPE]
    }
  }
}

// 2) cordis / schemastery：独立版本号，优先手动覆盖，否则查 npm 取该 release 的配套区间。
// npm 查询失败绝不静默回退——旧区间没跟上宿主正是「已开启但未运行」的根因之一。
const warnings = []
const queriedCordis = args.cordis === null
  ? queryRange('@deepseek-ai/dsh-session', 'peerDependencies', 'cordis')
  : null
const cordisRange = args.cordis
  ?? queriedCordis
  ?? pkg.peerDependencies?.['@deepseek-ai/cordis']
  ?? pkg.devDependencies?.['@deepseek-ai/cordis']
if (args.cordis === null && queriedCordis === null) {
  warnings.push(`npm view 失败，无法查询 ${releaseArg} 的 cordis 配套区间，保持旧值 ${cordisRange ?? '(无)'}；请用 --cordis=... 显式指定或检查网络`)
}
if (cordisRange) {
  for (const bucket of ['peerDependencies', 'devDependencies']) {
    if (pkg[bucket]?.['@deepseek-ai/cordis'] !== undefined && pkg[bucket]['@deepseek-ai/cordis'] !== cordisRange) {
      changes.push(`${bucket} @deepseek-ai/cordis: ${pkg[bucket]['@deepseek-ai/cordis']} → ${cordisRange}`)
      pkg[bucket]['@deepseek-ai/cordis'] = cordisRange
    }
  }
}
const queriedSchem = args.schemastery === null
  ? queryRange('@deepseek-ai/dsh-host-webserver', 'dependencies', 'schemastery')
  : null
const schemRange = args.schemastery
  ?? queriedSchem
  ?? pkg.dependencies?.['@deepseek-ai/schemastery']
  ?? pkg.devDependencies?.['@deepseek-ai/schemastery']
if (args.schemastery === null && queriedSchem === null) {
  warnings.push(`npm view 失败，无法查询 ${releaseArg} 的 schemastery 配套区间，保持旧值 ${schemRange ?? '(无)'}；请用 --schemastery=... 显式指定或检查网络`)
}
if (schemRange) {
  // schemastery 是运行时依赖（放在 dependencies），也可能同时出现在 devDependencies；
  // 两处都要对齐，否则宿主升到新 release 后仍是旧区间。
  for (const bucket of ['dependencies', 'devDependencies']) {
    if (pkg[bucket]?.['@deepseek-ai/schemastery'] !== undefined && pkg[bucket]['@deepseek-ai/schemastery'] !== schemRange) {
      changes.push(`${bucket} @deepseek-ai/schemastery: ${pkg[bucket]['@deepseek-ai/schemastery']} → ${schemRange}`)
      pkg[bucket]['@deepseek-ai/schemastery'] = schemRange
    }
  }
}

// 3) engines.dsh 有界范围不变（更新可选策略）；目标 release 在范围外时警告。
exactEngines(releaseArg) // validate format only
const RANGE = '>=0.2.2-rc.1 <0.5.0'
if (pkg.engines?.dsh !== RANGE) {
  changes.push(`engines.dsh: ${pkg.engines?.dsh ?? '(无)'} → ${RANGE}`)
  pkg.engines = pkg.engines ?? {}
  pkg.engines.dsh = RANGE
}
for (const peer of ['@deepseek-ai/dsh-scope', '@deepseek-ai/dsh-credentials']) {
  if (pkg.peerDependencies?.[peer] !== undefined && pkg.peerDependencies[peer] !== RANGE) {
    changes.push(`peerDependencies ${peer}: ${pkg.peerDependencies[peer]} → ${RANGE}`)
    pkg.peerDependencies[peer] = RANGE
  }
}

// 3.5) dsh.compatibility.dshReleases：官方兼容性声明字段，镜像 engines.dsh
// 的已验证名单给人/工具看。安装器只读 engines.dsh，这个字段不构成闸门。
pkg.dsh = pkg.dsh ?? {}
pkg.dsh.compatibility = pkg.dsh.compatibility ?? {}
// 累积而非覆盖，保留历史已验证记录；但 engines.dsh 已收敛为单个版本时，
// 两者不再一致，打包测试会失败——维护者须显式决定是保留多版本名单
// （改走 MAINTAINING 的 multi-version 程序）还是把 compatibility 一并收敛。
const prevReleases = pkg.dsh.compatibility.dshReleases ?? {}
const newReleases = { ...prevReleases, [releaseArg]: 'compatible' }
if (JSON.stringify(prevReleases) !== JSON.stringify(newReleases)) {
  changes.push(`dsh.compatibility.dshReleases: ${JSON.stringify(prevReleases)} → ${JSON.stringify(newReleases)}`)
  pkg.dsh.compatibility.dshReleases = newReleases
}

// 4) 插件自身 version（可选）。
if (args.self && pkg.version !== releaseArg) {
  changes.push(`version: ${pkg.version} → ${releaseArg}`)
  pkg.version = releaseArg
}

if (warnings.length > 0) {
  for (const warning of warnings) console.error(`⚠ ${warning}`)
}
if (changes.length === 0) {
  console.log(`已经对准 ${releaseArg}，无需改动。`)
  process.exit(warnings.length > 0 ? 1 : 0)
}

console.log(`将要对准 dsh ${releaseArg}：`)
for (const c of changes) console.log(`  - ${c}`)

if (args.dryRun) {
  console.log('（--dry-run，未写文件）')
  process.exit(warnings.length > 0 ? 1 : 0)
}

writeFileSync(PKG_PATH, JSON.stringify(pkg, null, 2) + '\n')
console.log(`已写入 ${PKG_PATH}`)
if (args.install) {
  console.log('正在跑 npm install …')
  execFileSync('npm', ['install'], { cwd: join(HERE, '..'), stdio: 'inherit' })
} else {
  console.log('下一步: 跑 npm install 让 node_modules / package-lock.json 跟上，然后 npm run build && npm test。')
}
if (warnings.length > 0) process.exitCode = 1
