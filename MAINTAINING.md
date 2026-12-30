# Maintaining dsh-mimo-speak

Everything a maintainer needs: where the source lives, how to change it, how to ship it, and which traps to avoid.

## Where things live

| Thing | Where |
|---|---|
| Source repository | this checkout — the only canonical copy |
| Installed copy in a dsh profile | `<profile>/node_modules/dsh-mimo-speak` |
| User configuration written by the app | `<profile>/cordis.patch.yml`, the `- id: mimo-speak` entry |

The development setup most people use is a **symlink** from the profile into the checkout, so editing the source is live:

```sh
ln -s /path/to/dsh-mimo-speak ~/.dsh/profiles/<profile>/node_modules/dsh-mimo-speak
```

A restart (or a plugin reload) is still needed before the host re-imports the entry. Never edit inside `node_modules/dsh-mimo-speak` when it is a symlink — that is the same directory by another name.

## Everyday commands

```sh
npm install          # devDependencies; node_modules is not committed, package-lock.json is
npm run setup:hooks  # one time per clone: pre-push privacy gate (no prepare script, issue #6)
npm run build        # tsc -> lib/node, tsdown -> lib/client.js
npm test             # 120 unit tests (node --test)
node scripts/stub-e2e.mjs
npm run check:privacy          # tracked files
npm run check:privacy:history  # + every historical blob, commit message and identity
```

## Documentation languages

The README ships in three languages: `README.md` (English), `README.zh.md`
(简体中文) and `README.zh-TW.md` (繁體中文). Any user-visible README change
must land in all three in the same pull request — features, install and
configure instructions, pinned versions, test counts, badges and the
contributors table included. The Traditional Chinese edition follows Taiwan
usage (檔案 / 設定 / 預設), not a mechanical character conversion. The
packaging test only checks the English and Simplified pins, so check the
Traditional Chinese pin by eye when bumping.

## Commit conventions

- [Conventional Commits](https://www.conventionalcommits.org/), scoped to the plugin: `feat(mimo-speak): ...`, `fix(mimo-speak): ...`, `chore(mimo-speak): ...`.
- **`lib/` is committed on purpose** (`.gitignore` deliberately does not ignore it): `dsh plugin add` then needs no build step on the user's machine. After changing `src/`, run `npm run build` and commit `lib/` in the same commit. CI fails when the committed build output does not match a fresh build.
- Never commit: `node_modules/`, `.env*`, `.credentials.yaml`, `*.tgz`, `voices/`, `tts/`, any `*.wav`.
- Before changing `cordis.patch.yml`, remember `id: mimo-speak` is both the profile entry id and the browser-side settings namespace. Renaming it silently drops everyone's saved configuration.

## Release

Releasing means **publishing to npm**: that is the only channel DSH's built-in update check watches. A bundle installed from `github:`, a git tag, a path, or a tarball is recorded with that spec, is marked `updatable: false`, and never gets an "update available" prompt — no GitHub Release or tag changes that. Once the package is on npm and the user installs it by name (`dsh plugin --profile <profile> add dsh-mimo-speak`), the profile records a registry spec and DSH's refresh offers new versions.

One-time setup:

```sh
npm login                                   # interactive, one time, per machine
npm view dsh-mimo-speak version            # expect 404 before the first publish
```

Each release:

Prerequisite: `.privacy-markers` must exist locally and be populated
(copy `.privacy-markers.example` and fill it in; never commit it).
`prepublishOnly` refuses to publish without markers, on any privacy
finding, with a dirty worktree, or when a fresh build drifts from the
committed `lib/` — so a publish that starts is a publish that was clean.

1. When the host release moves: either move the whole pin (`node scripts/pin-dsh-version.mjs <release> --self`) or, to keep older releases supported, follow the multi-version procedure under Hard constraints. Otherwise skip.
2. Bump `version` in `package.json` and sync every place that repeats it: the pinned-install commands and tarball name in all three READMEs (`README.md`, `README.zh.md`, `README.zh-TW.md`), and the test counts in the READMEs and this file. The packaging test fails when the README pins drift from `package.json`. Move the `CHANGELOG.md` Unreleased notes under the new version heading with the release date, and update its compare links.
3. `npm run build && npm test && node scripts/stub-e2e.mjs && npm run check:privacy:history`, then `npm pack --dry-run` and eyeball the file list and manifest: no `prepare`/`prepack`/install scripts, only the `files` whitelist.
4. Commit, push, open a PR, wait for CI green, merge to `main`, then tag the merge: `git tag v0.1.2 && git push --follow-tags`.
5. `npm publish` — the package is public (`publishConfig.access: "public"`), prebuilt `lib/` is committed, and no install/build script runs on the user's machine (the `prepare` hook wiring was removed in 0.1.7; contributors opt in via `npm run setup:hooks`), so installing needs no build permission and no pnpm `allowBuilds` entry — from npm, `github:`, or a path alike.
6. Verify the publish landed: `npm view dsh-mimo-speak version` shows the new version as `latest`, and `npm view dsh-mimo-speak maintainers` shows only the dedicated alias mailbox.
7. Create the matching GitHub Release so the repo's Releases page and watchers see it: `gh release create v0.1.13 --title v0.1.13 --notes "<what changed>"` (or the web UI), reusing the `CHANGELOG.md` entry for that version as the notes. This is for people browsing; it does not drive the in-app update check.
8. Reply to and close any issue the release fixes, naming the fixed version.
9. Install it clean by name and click through the card once: `dsh plugin --profile <profile> add dsh-mimo-speak`.

To move an existing git-installed profile onto the npm channel: `dsh plugin --profile <profile> remove dsh-mimo-speak && dsh plugin --profile <profile> add dsh-mimo-speak`. The settings live under the `mimo-speak` namespace in the profile's `cordis.patch.yml` and survive the reinstall.

`npm pack` still produces `dsh-mimo-speak-<version>.tgz` (never committed) for a manual tarball install, but a tarball install is also `updatable: false` — prefer the registry.

## Hard constraints

- `engines.dsh` admits exactly the verified releases, as an explicit list: `=0.2.2-rc.1 || =0.2.2-rc.2 || =0.2.2-rc.3 || =0.2.2-rc.4 || =0.2.2-rc.5 || =0.2.3-alpha.1 || =0.2.3-alpha.2 || =0.2.3-alpha.3 || =0.2.3-alpha.4 || =0.3.0-rc.1 || =0.3.0-rc.2 || =0.3.0-rc.3 || =0.3.0-rc.4 || =0.3.0-rc.5 || =0.4.0-alpha.1 || =0.4.0-alpha.2 || =0.4.0-alpha.3 || =0.4.0-rc.1 || =0.4.0-rc.2 || =0.4.1-alpha.1`. The installer reads only this field — `dsh.compatibility.dshReleases` mirrors the same set for humans/tooling and gates nothing. Never write `engines.dsh` as a range (`>=… <…`): under the installer's includePrerelease semantics a range silently admits unverified future releases on that line, including ones that remove host APIs this plugin depends on. The `dsh-scope`/`dsh-credentials` peer lists mirror the same explicit set, and the cordis peer (`~4.1.0 || ~4.2.0-alpha.1 || ~4.3.0 || ~4.3.1-alpha.1`) covers the cordis each verified host ships, `4.2.0-alpha.*`, the `4.3.0` shipped by `0.4.0-rc.1`/`0.4.0-rc.2`, and the `4.3.1-alpha.1` shipped by `0.4.1-alpha.1` included. To admit a new host release while keeping older ones supported (the multi-version procedure): (1) diff the host packages this plugin touches (`dsh-client-connection` above all) between the last verified release and the candidate; (2) run the isolated-profile smoke test on the candidate (fence: unauthenticated 401, bad Origin 403, authenticated 200); (3) only then add the exact version as an `|| =<version>` alternative to `engines.dsh` and both peer lists, add it to `dsh.compatibility.dshReleases`, and sync README/README.zh/CONTRIBUTING. The packaging test enforces the sync. `scripts/pin-dsh-version.mjs` is only for moving the whole pin to a single new release — it rewrites `dsh-*`, `cordis`, `schemastery`, `engines.dsh` and `compatibility` together and drops older-release support, so do not use it for multi-version widening.
- The API key lives in the host credential store only. It must never appear in `cordis.patch.yml`, examples, fixtures, logs or tests.
- Synthesis goes through the host route `/api/mimo-speak/synthesize`, and every route passes the host connection fence before touching the key (`connection.admit` on DSH 0.2.3, 0.3.0-rc.1, 0.3.0-rc.2, 0.3.0-rc.3, 0.3.0-rc.4, 0.3.0-rc.5, 0.4.0-alpha.1, 0.4.0-alpha.2, 0.4.0-alpha.3, 0.4.0-rc.1, 0.4.0-rc.2 and 0.4.1-alpha.1 via a context that injected `connection.authentication` (normalized to `connection:authentication` on 0.4.0-alpha.1 and later); `connection.requestRejection` on 0.2.2 — see `connectionRejection` in `src/index.ts`).
- The agent tool's boundary is "produce a file, do not send a message": `mimo-tts-say` writes into `<workspace>/tts/` and returns the path.

## Rollback

- One file: `git checkout -- <file>`.
- The whole tree: `git reset --hard <tag-or-commit>`.
- A broken symlink:

  ```sh
  ln -s /path/to/dsh-mimo-speak ~/.dsh/profiles/<profile>/node_modules/dsh-mimo-speak
  ```

Keep your own machine-specific notes in `MAINTAINING.local.md` — it is git-ignored, so private paths never reach the public repository.
