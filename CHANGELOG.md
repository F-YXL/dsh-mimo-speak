# Changelog

All notable changes to dsh-mimo-speak are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html) as far as a
pre-1.0 plugin can. The npm package is the release channel DSH's in-app
update check watches; GitHub Releases mirror the same notes.

## [Unreleased]

## [0.2.0] - 2026-12-30

### Changed

- Optional updates: `engines.dsh` is now the bounded range
  `>=0.2.2-rc.1 <0.5.0` (admitting `0.5.0` prereleases, which sort
  below `0.5.0`) instead of an exact verified list, so updating DSH
  in range never forces a plugin update and skipping updates keeps
  working. `dsh.compatibility.dshReleases` remains the tested list
  (through `0.4.0-rc.2` / `0.4.1-alpha.1`) as a label, not a gate.
  Client features degrade independently when a host interface is
  missing; node routes report `host-incompatible` instead of a
  misleading `not-configured`. Existing exact-list users update once
  to get this policy, or use the host `allow-version` exemption.

## [0.1.13] - 2026-12-30

### Added

- Support for DSH `0.4.0-rc.2` and `0.4.1-alpha.1` while keeping all
  previously verified releases. Zero runtime code changes. Between
  `0.4.0-rc.1` and `0.4.0-rc.2` the host packages this plugin touches
  change only inside the chat/conversation UI; `0.4.1-alpha.1`
  renames cordis fiber internals (`ctx.plugin`/`fiber.uid`/`FiberState`)
  that this plugin does not call, and the cordis peer now also admits
  `~4.3.1-alpha.1`, the cordis `0.4.1-alpha.1` ships. Verified on
  isolated DSH `0.4.0-rc.2` and `0.4.1-alpha.1` profiles (fence
  401/403/200 on both). The packaging gate asserts the exact admitted
  host set and that unverified future releases (`0.4.0-alpha.4`,
  `0.4.1-alpha.2`, `0.4.0`, `0.4.1`) stay rejected.

## [0.1.12] - 2026-12-27

### Added

- Support for DSH `0.4.0-alpha.2`, `0.4.0-alpha.3` and `0.4.0-rc.1`
  while keeping 0.2.2/0.2.3/0.3.0-rc.1/rc.2/rc.3/rc.4/rc.5 and
  `0.4.0-alpha.1` support. Zero runtime code changes. The host
  packages this plugin touches gain only additive surface between
  `0.4.0-alpha.1` and `0.4.0-alpha.3` (cordis namespace/fiber-task
  additions, a client-connection context declaration), and
  `0.4.0-rc.1` is content-identical to `0.4.0-alpha.3` apart from
  version metadata; the cordis peer now also admits `~4.3.0`, the
  cordis `0.4.0-rc.1` ships. Verified on isolated DSH
  `0.4.0-alpha.2`, `0.4.0-alpha.3` and `0.4.0-rc.1` profiles
  (fence 401/403/200 on all three). The packaging gate asserts the
  exact admitted host set and that unverified future releases
  (`0.4.0-alpha.4`, `0.4.0-rc.2`, `0.4.0`) stay rejected.

## [0.1.11] - 2026-12-24

### Added

- Support for DSH `0.3.0-rc.5` and `0.4.0-alpha.1` while keeping
  0.2.2/0.2.3/0.3.0-rc.1/rc.2/rc.3/rc.4 support. Zero runtime code
  changes. The packages this plugin touches are unchanged between
  `0.3.0-rc.4` and `0.3.0-rc.5` apart from version metadata;
  `0.4.0-alpha.1` renames associated services from dot to colon form
  (for example `connection:authentication`) with a normalization layer
  that keeps the plugin's existing injections working. Verified on
  isolated DSH `0.3.0-rc.5` and `0.4.0-alpha.1` profiles
  (fence 401/403/200 on both). A packaging gate now asserts the exact
  admitted host set and that unverified future releases stay rejected.

## [0.1.10] - 2026-12-18

### Added

- Support for DSH `0.3.0-rc.4` while keeping 0.2.2/0.2.3/0.3.0-rc.1/rc.2/rc.3
  support. Zero code changes — the connection-fence interface is
  identical on `0.3.0-rc.4` (host package diff against `0.3.0-rc.3`
  shows no code changes in the packages this plugin touches, only
  version metadata). Verified on an isolated DSH `0.3.0-rc.4` profile
  (fence 401/403/200).

## [0.1.9] - 2026-12-16

### Added

- Support for DSH `0.3.0-rc.3` while keeping 0.2.2/0.2.3/0.3.0-rc.1/rc.2
  support. Zero code changes — the connection-fence interface is
  identical on `0.3.0-rc.3` (host package diff against `0.3.0-rc.2`
  shows no code changes in the packages this plugin touches, except
  version metadata and the type-only `dsh-api-remotes` client bundle).
  Verified on an isolated DSH `0.3.0-rc.3` profile (fence 401/403/200).

## [0.1.8] - 2026-12-14

### Added

- Support for DSH `0.3.0-rc.2` while keeping 0.2.2/0.2.3/0.3.0-rc.1
  support. Zero code changes — the connection-fence interface is
  identical on `0.3.0-rc.2` (host package diff against `0.3.0-rc.1`
  shows no code changes). Verified on an isolated DSH `0.3.0-rc.2`
  profile (fence 401/403/200).

## [0.1.7] - 2026-12-14

### Fixed

- Removed the shipped `prepare` lifecycle script that made pnpm ≥10
  git-protocol installs fail with `ERR_PNPM_GIT_DEP_PREPARE_NOT_ALLOWED`
  ([#6](https://github.com/F-YXL/dsh-mimo-speak/issues/6)). Git hooks are
  now opt-in via `npm run setup:hooks`.
- Corrected the `apiKeyEnv` configuration example in both READMEs.

### Changed

- `engines.dsh` is now an explicit list of the 10 verified DSH releases;
  unverified releases are not silently admitted.
- Hardened the connection fence (fails closed on malformed admissions),
  guarded the routes against async errors, required JSON POST bodies, and
  bounded text normalization.
- Packaging and privacy gates are asserted in tests and `prepublishOnly`.

## [0.1.6] - 2026-12-13

### Added

- Support for DSH `0.3.0-rc.1` while keeping 0.2.2/0.2.3 support. Zero code
  changes — the connection-fence interface is identical on `0.3.0-rc.1`.
  Verified on an isolated DSH `0.3.0-rc.1` profile (fence 401/403/200).

## [0.1.5] - 2026-12-13

### Fixed

- Completed the DSH compatibility list for every release in
  `>=0.2.2-rc.1 <0.3.0`, following the 0.1.4 fence fix.

### Changed

- Privacy gate wired into CI and `prepublishOnly`.

## [0.1.4] - 2026-12-13

### Fixed

- Support the DSH 0.2.3 connection fence: `connection.admit()` with an
  authentication-scoped context, `connection.requestRejection()` fallback
  on 0.2.2, fail-closed 503 when neither contract is usable
  ([#5](https://github.com/F-YXL/dsh-mimo-speak/issues/5)).

## [0.1.3] - 2026-12-07

### Fixed

- Settings form no longer opens a horizontal scrollbar in the options
  column; custom select rows share the field rhythm and are full-width.
- The user-agent sent to MiMo now derives from `package.json` instead of a
  hardcoded version.

## [0.1.2] - 2026-12-06

### Added

- Published to npm as `dsh-mimo-speak` — the channel DSH's in-app update
  check watches.
- README split into English (`README.md`) and 中文 (`README.zh.md`) with a
  language switcher.
- `MAINTAINING.md` documents the npm release flow; CI runs
  `npm pack --dry-run` before release.

## [0.1.1] - 2026-11-12

- Release 0.1.1. No separate release notes were published for this version.

## [0.1.0] - 2026-11-08

### Added

- First release: settings card, speaker button on each finalized reply,
  inline player with progress bar, four read scopes, voice cloning, the
  `mimo-tts-say` agent tool, and an optional Edge TTS fallback.

[Unreleased]: https://github.com/F-YXL/dsh-mimo-speak/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/F-YXL/dsh-mimo-speak/compare/v0.1.13...v0.2.0
[0.1.13]: https://github.com/F-YXL/dsh-mimo-speak/compare/v0.1.12...v0.1.13
[0.1.12]: https://github.com/F-YXL/dsh-mimo-speak/compare/v0.1.11...v0.1.12
[0.1.11]: https://github.com/F-YXL/dsh-mimo-speak/compare/v0.1.10...v0.1.11
[0.1.10]: https://github.com/F-YXL/dsh-mimo-speak/compare/v0.1.9...v0.1.10
[0.1.9]: https://github.com/F-YXL/dsh-mimo-speak/compare/v0.1.8...v0.1.9
[0.1.8]: https://github.com/F-YXL/dsh-mimo-speak/compare/v0.1.7...v0.1.8
[0.1.7]: https://github.com/F-YXL/dsh-mimo-speak/compare/v0.1.6...v0.1.7
[0.1.6]: https://github.com/F-YXL/dsh-mimo-speak/compare/v0.1.5...v0.1.6
[0.1.5]: https://github.com/F-YXL/dsh-mimo-speak/compare/v0.1.4...v0.1.5
[0.1.4]: https://github.com/F-YXL/dsh-mimo-speak/compare/v0.1.3...v0.1.4
[0.1.3]: https://github.com/F-YXL/dsh-mimo-speak/compare/v0.1.2...v0.1.3
[0.1.2]: https://github.com/F-YXL/dsh-mimo-speak/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/F-YXL/dsh-mimo-speak/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/F-YXL/dsh-mimo-speak/releases/tag/v0.1.0
