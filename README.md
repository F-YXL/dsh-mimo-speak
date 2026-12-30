# dsh-mimo-speak

English · [简体中文](README.zh.md) · [繁體中文](README.zh-TW.md)

[![npm version](https://img.shields.io/npm/v/dsh-mimo-speak.svg)](https://www.npmjs.com/package/dsh-mimo-speak)
[![CI](https://github.com/F-YXL/dsh-mimo-speak/actions/workflows/ci.yml/badge.svg)](https://github.com/F-YXL/dsh-mimo-speak/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D22.19-339933)](https://nodejs.org)
[![All Contributors](https://img.shields.io/github/all-contributors/F-YXL/dsh-mimo-speak?color=ee8449&style=flat-square)](#acknowledgements)

Reads assistant replies out loud in [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness), using Xiaomi MiMo TTS.

It adds a speaker button to every finalized reply and a settings card on the Plugins page and in Settings. Click the button and the reply plays through an inline player. The MiMo API key never leaves the host: the browser sends text, the host sends back WAV.

## Features

The settings card holds the API key (write-only, stored in the host credential store), endpoint, model, one of nine preset voices or a voice-clone sample, default style, character budget and timeout. Audition speaks a sample using the card's current, unsaved edits. The same settings appear both on the Plugins-page card and in DSH's Settings panel; each keeps its own draft and saves through the same host credential store.

Each finalized reply gets a speaker button. Before reading, the plugin strips code blocks, URLs and formatting marks, then plays what is left. The progress bar is off by default; turn it on for a draggable, keyboard-seekable track (←/→, Home/End). Stop means stop: in-flight requests are aborted, queued audio is dropped, and `Esc` does the same.

Read scopes: `brief` (the conversation model summarizes the reply into a sentence or two first), `text` (prose only), `smart` (prose plus short code), `all`.

There is also an agent tool, `mimo-tts-say`. It synthesizes speech into `<session workspace>/tts/speech-<timestamp>-<random>.wav` and returns the path. It writes a file; sending it as a voice message is up to the chat channel.

If MiMo fails and the `edge-tts` CLI is installed, the plugin can retry with a Microsoft Edge neural voice.

## Requirements

- DeepSeek Harness `0.2.2-rc.1`–`rc.5`, `0.2.3-alpha.1`–`alpha.4`, `0.3.0-rc.1`, `0.3.0-rc.2`, `0.3.0-rc.3`, `0.3.0-rc.4`, `0.3.0-rc.5`, `0.4.0-alpha.1`, `0.4.0-alpha.2`, `0.4.0-alpha.3`, or `0.4.0-rc.1` (the package lists each verified release explicitly in `engines.dsh`)
- Node.js `>= 22.19`
- A MiMo API key from https://api.xiaomimimo.com, needed at runtime only

## Install

**From npm (recommended — enables in-app update prompts):**

```sh
dsh plugin --profile desktop add dsh-mimo-speak
```

Use the `web` profile for the web app (`dsh plugin --profile web add dsh-mimo-speak`), then refresh the page. Installing from the npm registry is what lets DSH mark the bundle updatable: its refresh then offers new versions in place. No build permission to grant — the package ships a prebuilt `lib/` and has no install scripts.

**Pinned release:**

```sh
dsh plugin --profile desktop add dsh-mimo-speak@0.1.13
```

**From GitHub (development / pre-release):**

```sh
dsh plugin --profile desktop add github:F-YXL/dsh-mimo-speak
```

Since 0.1.7 the package carries no `prepare`/install script, so git
installs need no pnpm build permission (`allowBuilds`) either. Older
versions (≤0.1.6) fail git installs under pnpm with
`ERR_PNPM_GIT_DEP_PREPARE_NOT_ALLOWED`; either install from npm instead,
or grant the build in the profile's `pnpm-workspace.yaml`
(`allowBuilds: { dsh-mimo-speak: true }`).

> Installs from `github:`, a git tag, a path, or a tarball are recorded with that spec and are **not** updatable inside DSH — they never show an "update available" prompt. To update one, remove and re-add it (settings under the `mimo-speak` namespace survive). Prefer the npm install above for automatic update prompts.

The plugin also shows up in the in-app plugin market (Plugins → Discover), because the repo carries the `dsh-plugin` topic.

After installing, open Plugins → dsh-mimo-speak (or Settings → MiMo read-aloud), paste the MiMo API key and press Audition. You should hear the sample voice. A speaker button appears under each finalized reply from then on.

### Updating

- **npm install**: DSH's Plugins page marks the bundle updatable. Refresh shows **Update available** and the bundle page offers the new version in one click.
- **git/path/tarball install**: no in-app prompt by design. Re-add the same spec to update, or switch to the npm channel once to get prompts from then on.

## Install from source or tarball

From a checkout. `lib/` is committed prebuilt, so build is only needed after you edit `src/`:

```sh
git clone https://github.com/F-YXL/dsh-mimo-speak.git
cd dsh-mimo-speak
dsh plugin --profile <profile> add .
dsh --profile <profile> --dump-config | grep mimo-speak   # expect a "# == dsh-mimo-speak" layer
```

From a packed tarball:

```sh
npm pack
dsh plugin --profile <profile> add ./dsh-mimo-speak-0.1.13.tgz
```

Both source and tarball installs are `updatable: false` inside DSH (no update prompt). Use the npm install for update prompts.

## Configure

| Field | Default | Notes |
|---|---|---|
| `apiKeyEnv` | `MIMO_API_KEY` | credential **reference**, not the key itself |
| `baseUrl` | `https://api.xiaomimimo.com/v1` | `/chat/completions` is appended |
| `model` | `mimo-v2.5-tts` | switches to `mimo-v2.5-tts-voiceclone` automatically when a clone sample is set |
| `voice` | `mimo_default` | preset: `mimo_default`, 冰糖, 茉莉, 苏打, 白桦, Mia, Chloe, Milo, Dean |
| `voiceSamplePath` | — | host-local WAV, 24 kHz / 16-bit / mono, 5–15 s |
| `style` | — | e.g. `开心`, `语速慢`, `东北话`; empty lets the model decide |
| `maxChars` | `2000` | longer text is clamped at a sentence boundary |
| `chunkChars` | `120` | size of one playback chunk |
| `timeoutMs` | `60000` | |
| `autoRead` | `false` | read each newly finalized reply automatically |
| `readScope` | `smart` | `brief` / `text` / `smart` / `all` |
| `fallbackEngine` | `none` | `none` or `edge` |
| `edgeVoice` | `zh-CN-XiaoxiaoNeural` (Xiaoxiao) | any `edge-tts` voice id |

The key itself never goes in the profile config: paste it into the plugin card and it is stored in the host credential store under the `apiKeyEnv` reference (default `MIMO_API_KEY`). If you stored it under a different reference name, override the row in your profile's `cordis.patch.yml` with that name — the value is the reference name, not the key:

```yaml
- id: mimo-speak
  config:
    apiKeyEnv: MIMO_API_KEY
```

## Security

The API key is written through the host credential store (`credentials/set`) and never ends up in a repo file, a log line or the browser. Every `/api/mimo-speak/*` route passes the host connection fence first (`connection.admit` on DSH 0.2.3, 0.3.0-rc.1, 0.3.0-rc.2, 0.3.0-rc.3, 0.3.0-rc.4, 0.3.0-rc.5, 0.4.0-alpha.1, 0.4.0-alpha.2, 0.4.0-alpha.3 and 0.4.0-rc.1, `connection.requestRejection` on 0.2.2), so a request from outside the app's trusted origin is refused before any key is used. The fence fails closed on malformed admissions, and POST routes refuse non-JSON content types (`415`). Request bodies are capped at 1 MiB; overlong text is cut at a sentence boundary.

`npm run check:privacy` scans every tracked file for credentials, home paths and email addresses, plus names or hostnames you list in the git-ignored `.privacy-markers`. `npm run check:privacy:history` also walks every blob and commit identity in the history, because `git log -p` publishes the past too. CI runs the full history scan on every push, and `npm publish` refuses to run unless both scans pass (`prepublishOnly`).

If you find a vulnerability, use [SECURITY.md](./SECURITY.md), not a public issue.

## Development

```sh
npm install
npm run setup:hooks      # one time per clone: pre-push privacy gate (no prepare script)
npm run build            # tsc -> lib/node, tsdown -> lib/client.js
npm test                 # 120 unit tests (node --test)
node scripts/stub-e2e.mjs        # full HTTP round-trip against a local stub, no key needed
MIMO_API_KEY=... node scripts/live-e2e.mjs   # one real request against the MiMo platform
```

`lib/` is committed on purpose, so `dsh plugin add` needs no build step. After editing `src/`, run `npm run build` and commit `lib/` in the same commit; CI fails when the committed build output is stale.

See [CONTRIBUTING.md](./CONTRIBUTING.md) for commit conventions and the version-pinning workflow, [MAINTAINING.md](./MAINTAINING.md) for release steps (npm publish + GitHub Release).

## Pinning to a dsh release

The package pins one set of `@deepseek-ai/dsh-*` dependencies; npm will not pick a matching build for the host. The gate is `engines.dsh`, an explicit list naming exactly the verified releases (`=0.2.2-rc.1 || =0.2.2-rc.2 || =0.2.2-rc.3 || =0.2.2-rc.4 || =0.2.2-rc.5 || =0.2.3-alpha.1 || =0.2.3-alpha.2 || =0.2.3-alpha.3 || =0.2.3-alpha.4 || =0.3.0-rc.1 || =0.3.0-rc.2 || =0.3.0-rc.3 || =0.3.0-rc.4 || =0.3.0-rc.5 || =0.4.0-alpha.1 || =0.4.0-alpha.2 || =0.4.0-alpha.3 || =0.4.0-rc.1 || =0.4.0-rc.2 || =0.4.1-alpha.1`): the installer checks the host version against this list and silently skips the bundle when it does not match. It is a list, not a range, on purpose — under includePrerelease semantics a range would silently admit unverified future releases. `dsh.compatibility.dshReleases` mirrors the same verified set (`0.2.2-rc.1`–`rc.5`, `0.2.3-alpha.1`–`alpha.4`, `0.3.0-rc.1`, `0.3.0-rc.2`, `0.3.0-rc.3`, `0.3.0-rc.4`, `0.3.0-rc.5`, `0.4.0-alpha.1`, `0.4.0-alpha.2`, `0.4.0-alpha.3`, `0.4.0-rc.1`, `0.4.0-rc.2`, and `0.4.1-alpha.1`, each `"compatible"`) as documentation for humans and tooling; the installer does not read it, so it is not a second gate. Unverified releases (for example `0.3.0-alpha.1`, `0.3.0-rc.6`, `0.4.0-alpha.4`, `0.4.1-alpha.2`, or a future `0.4.0`/`0.4.1` stable) are deliberately not admitted until they have been checked and added explicitly.

Two things to watch:

1. All `@deepseek-ai/dsh-*` packages share one release version (`0.2.2-rc.1`), but `@deepseek-ai/cordis` and `@deepseek-ai/schemastery` have their own (cordis peer `~4.1.0 || ~4.2.0-alpha.1` here, covering the `4.2.0-alpha.*` builds the 0.2.3 alphas ship; schemastery `~3.19.0`). Bumping everything together 404s.
2. Since `0.2.0`, `dsh-scope` is a peer of `dsh-session` / `dsh-api-remotes` and must be in both `peerDependencies` and `devDependencies`, or `npm install` fails with `ERESOLVE`.

Use the script instead of editing version numbers by hand:

```sh
node scripts/pin-dsh-version.mjs <release>            # rewrite package.json, print next steps
node scripts/pin-dsh-version.mjs <release> --install  # ... and run npm install
node scripts/pin-dsh-version.mjs <release> --self     # ... and bump this plugin's version too
node scripts/pin-dsh-version.mjs <release> --dry-run  # preview only
```

## How it maps to the plugin spec

| Spec | Where it lands here |
|---|---|
| [Packaging & installing plugins](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.1/docs/user/develop/basic/publish.zh.md) (bundle) | `package.json` declares `dsh.bundle.patch` + `cordis.patch.yml` inserts the `id: mimo-speak` row; the same package carries the `dsh.client` browser half |
| [Plugin configuration](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.1/docs/user/develop/basic/config.zh.md) (no hardcoded knobs) | every parameter is a Schemastery Config field with `.volatile()`; the key is `role('credential-ref')` |
| [Instant config forms](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.1/docs/cookbook/adding-a-settings-card.zh.md) | `ctx.configForms` (`mimo-speak` namespace) + the standard `SettingsFormModel` form |
| [Web client slots](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.1/docs/subsystems/slots.zh.md) | three seats: `plugins.bundle.config`, `settings.section` and `conversation.chat.assistant-actions` |
| [Web server](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.1/docs/subsystems/web-server.zh.md) | five routes under `/api/mimo-speak/*`, each behind the host connection fence (Host/Origin + browser auth; `admit` on DSH 0.2.3, `requestRejection` on 0.2.2), so a bare LAN request cannot spend your API quota |
| [Client module system](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.2-rc.1/packages/client/modules/README.zh.md) | `lib/client.js` is a lazy-CJS factory (`window.__ModuleLoader__.load`); the build-time purity gate keeps cross-plugin imports type-only |

## MiMo wire format

`POST {baseUrl}/chat/completions`, header `api-key: <key>`, body:

```json
{
  "model": "mimo-v2.5-tts",
  "audio": { "format": "wav", "voice": "mimo_default" },
  "messages": [{ "role": "assistant", "content": "<style>开心</style>要说的话" }]
}
```

Voice cloning switches to `mimo-v2.5-tts-voiceclone` and puts the reference audio in `audio.voice` as a data URI:

```json
{
  "model": "mimo-v2.5-tts-voiceclone",
  "audio": { "format": "wav", "voice": "data:audio/wav;base64,<base64 wav>" },
  "messages": [{ "role": "assistant", "content": "要说的话" }]
}
```

The response carries base64 audio in `choices[0].message.audio.data` — either a RIFF container (passed through) or raw PCM (wrapped into a 24 kHz / 16-bit / mono WAV by the plugin).

## Known limits

- Reading is **per message**: the action row belongs to one finalized reply, so reasoning blocks and tool calls are not read. Code blocks become "代码略".
- Text longer than `maxChars` is read from the start and cut at a sentence boundary, with a hint next to the action row.
- Desktop (Electron) goes through the IPC fetch bridge; the route paths are unchanged.
- Voice **input** is the official `@deepseek-ai/dsh-experimental-voice-input-bundle`, not this plugin. This one stops speaking as soon as the microphone opens, so the two do not feed back into each other.

## Contributing

Bug reports, feature ideas and pull requests are welcome. Please read
[CONTRIBUTING.md](./CONTRIBUTING.md) first — in particular the rules on
reproducing bugs with a test, keeping `src/` and the committed `lib/` in
sync, and running the privacy scan. Security problems go through
[SECURITY.md](./SECURITY.md), not a public issue. Everyone taking part is
expected to follow the [Code of Conduct](./CODE_OF_CONDUCT.md).

## Changelog

Release history lives in [CHANGELOG.md](./CHANGELOG.md) and on the
[GitHub Releases](https://github.com/F-YXL/dsh-mimo-speak/releases) page.
The npm package is the channel DSH's in-app update check watches.

## Acknowledgements

Thanks to [@strange2000](https://github.com/strange2000) for two exceptionally detailed bug reports: pinpointing the removed connection-fence API in DSH 0.2.3 ([#5](https://github.com/F-YXL/dsh-mimo-speak/issues/5), fixed in 0.1.4) and the shipped `prepare` script that broke pnpm ≥10 git-protocol installs ([#6](https://github.com/F-YXL/dsh-mimo-speak/issues/6), fixed in 0.1.7). Reports of this quality make the plugin better for everyone.

<!-- ALL-CONTRIBUTORS-LIST:START - Do not remove or modify this section -->
<!-- prettier-ignore-start -->
<!-- markdownlint-disable -->
<table>
  <tbody>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/F-YXL"><img src="https://wsrv.nl/?url=github.com/F-YXL.png&w=200&h=200&fit=cover&mask=circle&size=100" width="100px" height="100px" alt="F-YXL"/><br /><sub><b>F-YXL</b></sub></a><br /><a href="https://github.com/F-YXL/dsh-mimo-speak/commits?author=F-YXL" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/strange2000"><img src="https://wsrv.nl/?url=github.com/strange2000.png&w=200&h=200&fit=cover&mask=circle&size=100" width="100px" height="100px" alt="strange2000"/><br /><sub><b>strange2000</b></sub></a><br /><a href="https://github.com/F-YXL/dsh-mimo-speak/issues?q=author%3Astrange2000" title="Bug reports">🐛</a></td>
    </tr>
  </tbody>
</table>
<!-- markdownlint-restore -->
<!-- prettier-ignore-end -->
<!-- ALL-CONTRIBUTORS-LIST:END -->

This project follows the [all-contributors](https://github.com/all-contributors/all-contributors) specification. Contributions of any kind welcome!

## License

[MIT](./LICENSE) © F-YXL.
