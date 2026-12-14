## What and why

<!-- What changes, and what problem it solves. Link the issue if there is one. -->

## Verification

<!-- Numbers or behaviour you observed, not just "it builds".
     For a bug fix, name the test that failed before this change. -->

- [ ] `npm run build` — `lib/` committed in the same commit, no drift
- [ ] `npm test`
- [ ] `node scripts/stub-e2e.mjs`
- [ ] `npm run check:privacy` (maintainers: also `check:privacy:history`)
- [ ] README.md, README.zh.md and README.zh-TW.md updated together, if user-visible
- [ ] No API key, personal path, or other private data in code, logs, or screenshots

## Compatibility

<!-- Which verified DSH releases this was checked against, or "no host-facing change". -->
