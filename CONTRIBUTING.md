# Contributing

Thanks for taking the time to improve dsh-mimo-speak. This is a small plugin; the rules below are what keeps it shippable.

## Before you start

- **Bugs and feature ideas** — open an issue first if the change is not trivial. It is cheaper to agree on the shape than to redo the patch.
- **Security problems** — do **not** open a public issue. See [SECURITY.md](./SECURITY.md).
- **Version scope** — this plugin targets exactly the verified deepseek-harness releases `0.2.2-rc.1`–`rc.5`, `0.2.3-alpha.1`–`alpha.4` `0.3.0-rc.1`, `0.3.0-rc.2`, `0.3.0-rc.3`, `0.3.0-rc.4`, `0.3.0-rc.5`, `0.4.0-alpha.1`, `0.4.0-alpha.2`, `0.4.0-alpha.3`, `0.4.0-rc.1`, `0.4.0-rc.2` and `0.4.1-alpha.1`, listed explicitly in `engines.dsh` in `package.json` (`dsh.compatibility.dshReleases` mirrors the same set; the installer reads only `engines.dsh`). A change that needs a host API outside that set has to wait for a pin bump (see [MAINTAINING.md](./MAINTAINING.md)).

## Setup

```sh
npm install
npm run setup:hooks  # one time per clone: enables the .githooks/pre-push privacy gate
npm run build        # tsc -> lib/node, tsdown -> lib/client.js
npm test             # unit tests, including the privacy-scanner self-tests
node scripts/stub-e2e.mjs
```

There is deliberately no `prepare` script wiring the hooks up
automatically: pnpm refuses git dependencies whose `prepare` it may not
run, which broke `github:` installs (issue #6). Run `setup:hooks`
yourself after cloning.

A real end-to-end run needs a MiMo key and is not required for a pull request:

```sh
MIMO_API_KEY=... node scripts/live-e2e.mjs
```

## What a good pull request contains

1. **A behaviour change with a test that fails without it.** If the fix is a bug, the test must reproduce the bug first. "It builds" is not verification.
2. **`src/` and `lib/` in the same commit.** `lib/` is committed on purpose so users can install without a build step; CI builds and fails on any drift.
3. **No new dependency** unless it is unavoidable. Every dependency is a supply-chain decision the maintainer has to keep alive.
4. **Documentation in three languages.** User-visible README changes land in `README.md`, `README.zh.md` and `README.zh-TW.md` in the same pull request (see [MAINTAINING.md](./MAINTAINING.md)).
5. **No personal data.** Run `npm run check:privacy` before pushing (CI runs the full history scan). Agents: [AGENTS.md](./AGENTS.md) is binding.
   Maintainers must also run `npm run check:privacy:history` before the first push and before
   each release: it walks every reachable blob and commit identity, which a worktree scan
   cannot see. Never commit `voices/`, `tts/`, `.env*`, or anything containing a real API key.
6. **Conventional Commits**, scoped to the plugin:

   ```
   feat(mimo-speak): add progress-bar keyboard seek
   fix(mimo-speak): stop reading when the microphone opens
   chore(mimo-speak): re-pin to dsh 0.2.2-rc.1
   ```

## Code conventions

- TypeScript, ESM, no `any` in exported signatures.
- Comments explain **why** a thing is the way it is, not what the next line does.
- The Host half must not import browser APIs, and the browser half must not import Node APIs — the two halves meet only at the route vocabulary in `src/settings.ts`.
- Keep user-visible strings in `locale/*.json` when they are part of the settings form, or in `src/client/locales.ts` when they are part of the player UI. No hardcoded Chinese or English copy inside components.
- Cross-plugin collaboration goes through Cordis services or `import type` only. The build has a purity gate for this and will reject a value import from another plugin.

## Reviewing your own change

Before you ask for review, answer these honestly:

- What must still be true after this change, and which line guarantees it?
- Did you verify the effect (a number moved, a behaviour changed), or only that the build passed?
- What is the rollback command if this is wrong?

## License

By contributing you agree that your contribution is licensed under the [MIT License](./LICENSE), and that it may be distributed under those terms.
