# arducode

VS Code extensions for Arduboy development.

| Extension | |
| --- | --- |
| [Arduboy Emulator](plugins/arduboy-emulator) | Run Arduboy and Arduboy FX games in VS Code (Ardens) |

## Development

Node 26 (`.nvmrc`) and pnpm (Corepack), with Turborepo and Changesets.

```bash
pnpm install
pnpm build
pnpm package   # a .vsix for every extension
```

## Releases

Every change worth a release note gets a changeset: `pnpm changeset` (see [.changeset/README.md](.changeset/README.md)).

- **Release** (`.github/workflows/release.yml`): on `master`, pending changesets keep a *Version Packages* pull request open.
  Merging it tags `<extension>@X.Y.Z`, makes a GitHub Release with the `.vsix` and publishes it to the
  VS Code Marketplace (Trusted Publishing, no token). *Run workflow* by hand publishes an extension's current version again.
- **Update emulator** (`.github/workflows/update-emulator.yml`): every day, when Ardens has a newer release,
  a pull request bundles it, with a changeset.
