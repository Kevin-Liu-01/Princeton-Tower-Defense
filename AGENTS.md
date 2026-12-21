# Princeton Tower Defense

## Model Artwork

For Canvas model work, read `docs/STYLE_GUIDE.md` sections 1 and 6 and use
the creation or audit prompt in `docs/MODEL_REVIEW.md`. Treat each model as
one connected solid: hide internal lids, rear edges and buried fittings.
Run `pnpm models:check` and inspect the relevant `pnpm models:audit` sheets.
Test a visible and a hidden surface at each repaired joint. Report which
views were inspected and any unverified states. Bounds alone do not prove
correct depth.

For heroes, troops and enemies, inspect both strides and the high, level
and low strikes on both sides in the actor sheets. Check wind-up and
recovery as well as contact. Keep hands on grips and emissions on their
moving sockets. Never bake a target direction into a shared body pose.

## Ultracite

The repo formats and lints with Ultracite (Oxfmt, then Oxlint), configured in
`.oxfmtrc.jsonc` and `.oxlintrc.json`. Its output is the rule authority for code
style here; the Cursor rules in `.cursor/rules/` add the house conventions.

Ultracite is pinned in `package.json` (7.4.3):

- `pnpm check`: runs `ultracite check`.
- `pnpm fix`: applies the fixes it can; fix the rest by hand. Run it before
  committing. Claude Code runs it after every edit (`.claude/settings.json`).
- `pnpm exec ultracite doctor`: diagnoses the setup.

`pnpm dlx ultracite` would fetch the latest release instead of the pinned one,
so its findings can differ from `pnpm check`.
