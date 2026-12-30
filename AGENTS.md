# Agent rules for dsh-mimo-speak

These rules bind every AI agent and human working in this repository,
whichever tool drives the session. They exist because a past release
published personal data through commit metadata — the kind of leak no
code review catches. Read this before committing, pushing, or publishing.

## Privacy: the release gate

Nothing personal may reach GitHub or npm — not in file contents, file
names, commit messages, commit identities, tags, package metadata, CI
logs, issues, pull requests, or release notes. "Personal" includes: real names, personal
e-mail addresses, home-directory paths, hostnames, private / LAN /
tailnet IP addresses, phone numbers, account ids, subscription or proxy
details, and any credential (API key, token, password, private key).

1. **Commit identity is handle + noreply, always.** Author, committer and
   tagger must be the public handle with the GitHub noreply mailbox
   (`<id>+<handle>@users.noreply.github.com`). Check
   `git config user.name` / `user.email` before the first commit on a
   machine; a real name as display name is a leak even with a noreply
   mailbox. The same applies to merges done in the GitHub web UI — enable
   "Keep my email addresses private" and "Block command line pushes that
   expose my email" on the account.
2. **Run the privacy gate before every push and every publish.**
   `npm run check:privacy` scans tracked files and file names;
   `npm run check:privacy:history` also walks every historical blob,
   commit message and identity, because `git log -p` publishes the past.
   CI runs the history scan — but CI has no `.privacy-markers`, so it
   cannot check personal names or hostnames; the local run is the real
   gate, CI is only a backstop. `npm publish` refuses to run unless both
   scans pass with markers present (`prepublishOnly --require-markers`),
   and the tracked `.githooks/pre-push` hook runs the history scan before
   any push leaves the machine (enable it once per clone with
   `npm run setup:hooks`; verify `git config core.hooksPath`). There is
   deliberately no `prepare` script: pnpm refuses git dependencies whose
   `prepare` it may not run, which broke `github:` installs (issue #6).
   Never re-add `prepare`/`prepack`/install scripts to `package.json`. Never bypass, weaken, or silence a finding to
   get a release out — fix the finding, or stop and ask the maintainer.
   The `privacy-scan:allow` suppression token is only for deliberate test
   fixtures assembled at run time, never for a real value.
3. **Keep `.privacy-markers` populated locally.** Copy
   `.privacy-markers.example` to `.privacy-markers` (git-ignored) and list
   the real name, hostnames and other personal strings there, so the
   scanner can catch what generic rules cannot know. Publishing without a
   populated markers file is refused, not warned about. The markers file
   itself must never be committed, and its contents must never be copied
   into any tracked file, issue, or log. Scanner output is masked on
   purpose — never paste an unmasked identity or secret into CI logs,
   issues, or chat to "show" a finding.
4. **The npm package is a whitelist.** `package.json` `files` decides what
   ships; never widen it casually, and run `npm pack --dry-run` before
   publishing to eyeball the file list. Remember npm metadata is public
   and immutable per version: the maintainer e-mail on the npm account is
   published with every version and cannot be edited afterwards, so the
   account must use a dedicated alias, not a personal mailbox. The same
   permanence applies to `gitHead`, publish timestamps and version
   history — assume anything published is copied forever.
5. **Secrets live outside the repo.** API keys come from the host
   credential store or environment variables only — never from files in
   this tree, examples, fixtures, screenshots, or test data. `.gitignore`
   already covers `.env*`, `credentials.*`, `*.token`, key files and
   `.privacy-markers`; if you create a new kind of local-only file, add it
   to `.gitignore` in the same change, before it can be committed by
   accident.
6. **History rewriting and force-push are red lines.** Rewriting published
   history (filter-repo, rebase of pushed commits, moving published tags)
   and force-pushing require the maintainer's explicit approval for that
   specific operation, every time. They change every affected SHA, break
   existing clones, and still cannot recall copies already fetched or
   metadata already published to npm — so they are a last resort, not a
   cleanup habit. The same applies to unpublishing or deprecating npm
   versions and deleting releases or tags.
7. **Release notes and issue/PR text are public surfaces too.** Draft
   them in a file and scan it first
   (`node scripts/check-privacy.mjs --file=<draft>`), and never paste
   unmasked identities, local paths, or configuration dumps into them.
8. **When in doubt, stop and ask.** If a change might expose something
   personal — a new metadata field, a log line, a screenshot, a debug
   dump, a third-party service that receives repository data — do not
   ship it on your own judgement. Describe the exposure in masked terms
   and let the maintainer decide.

## Working conventions

- Conventional Commits scoped to the plugin: `feat(mimo-speak): …`,
  `fix(mimo-speak): …`, `chore(mimo-speak): …`.
- `lib/` is committed on purpose; after changing `src/`, run
  `npm run build` and commit `lib/` in the same commit. CI fails on drift.
- A behaviour change needs a test that fails without it. "It builds" is
  not verification; run `npm test` and `node scripts/stub-e2e.mjs`.
- The installer reads **only** `engines.dsh`, which must stay a bounded
  range (`>=0.2.2-rc.1 <0.5.0`): updates are optional and users must
  never be forced to update, but an unbounded range is forbidden.
  `dsh.compatibility.dshReleases` is the tested list (a label, not a
  gate); keep the `dsh-scope`/`dsh-credentials` peers equal to the
  range — the packaging test fails when they drift. New host releases
  are smoke-tested and added to the tested list; the upper bound moves
  only after testing the next line.
- Release steps live in [MAINTAINING.md](./MAINTAINING.md); contributor
  rules in [CONTRIBUTING.md](./CONTRIBUTING.md). If this file and those
  disagree on privacy, this file wins.
