# Contributing

Thanks for helping. Setup is in the [README](README.md#develop).

- Open an issue before big changes so we can agree on the shape first.
- Keep pull requests small and focused. Include a test for any logic change (`npm test`).
- Run `npx tsc --noEmit` and `npm run lint` before pushing.
- New trackers and packs live in `src/lib/templates.ts`; they are the easiest first contribution.
- Never commit real personal or health data, in code, tests or screenshots. Use synthetic data.

By contributing you agree your work is released under the [AGPL-3.0](LICENSE).

## Where changes land

This repository (`cYoren/datalyst`) is the **public AGPL-3.0 snapshot** of the Datalyst consumer app
and the participant side of studies. The maintainer's private tree holds the same files plus the
proprietary research hosting for research teams and the store clients, and it is where the next
snapshot is exported from (`docs/OSS-RELEASE.md`).

Pull requests here are welcome. When one is accepted, the maintainer mirrors the same change into
the private tree and the next snapshot carries it back here, so the change is never lost to a
later export. Do not open a PR that only touches files that are not in this repository (the
proprietary hosted research workspace is not here).

There is no automated CI by policy. Run the checks yourself before pushing and say in the PR what
you ran:

```bash
npm ci
npm test
npx tsc --noEmit
npm run lint
```

## Android and F-Droid

The open-source Android build is the `fdroid` product flavor (`one.datalyst.app`). It has no
Google Play services and no tracking: it opens the free Datalyst Cloud on first launch, and
Settings → Server lets the user point it at their own self-hosted server instead. Keep the code
buildable from this repository alone, with free-software dependencies and no tracking in the
fdroid shell (its User-Agent carries `DatalystFDroid`). Build and F-Droid submission details are
in [`docs/FDROID.md`](docs/FDROID.md).

## Licensing of contributions

Sending a pull request means you agree to all of the following:

- The work is yours to submit, and it does not contain code you cannot license.
- You grant Gustavo Marcelino a perpetual, worldwide, non-exclusive, royalty-free, irrevocable
  licence to use, reproduce, modify, distribute and sublicense your contribution, including under a
  different licence.
- Everyone else receives your contribution under the licence in `LICENSE`.

Sign every commit with `git commit -s` so it carries `Signed-off-by: Name <email>`. A pull request
without a sign-off gets asked to add one.
