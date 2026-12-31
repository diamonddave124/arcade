# The Hollow Eye
- Read HANDOFF.md first. Stay in games/hollow-eye/.
- Edit only modular src/, bt/, or build.mjs. Never hand-edit generated files.
- Rebuild index.html with `node build.mjs` from this directory.
- Preserve hollow-eye-1, custom control tuples, landscape touch and gesture audio locks.

## Verification
- Visual/UI/audio only — build and run one targeted check. Skip balance sims.
- Gameplay/skills/moves — build, run `node bt/aspects.mjs`, then one N=60–80
  smoke sample across Aspects on affected bosses only.
- Once checks pass with zero mash wins, zero Attack-only links or finishers
  and kits at 50–78%, open the PR immediately. Never chase bot decimals.
- Skip full matrices (N=600 or 5,400 fights) unless explicitly requested.
- Open non-draft PRs against main for neon-audit.yml. Use at most five concise
  bullets and no giant tables. Post /audit via GitHub connector after follow-up pushes.
