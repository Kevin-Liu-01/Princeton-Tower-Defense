# Princeton Tower Defense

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
