# Provider logos

Official provider logos live in `mobile-money/` and `banks/`. Their sources, dates and licensing
status are in [LOGO-MANIFEST.md](LOGO-MANIFEST.md); none is cleared for production use yet.

To add or replace one, save the provider's official file under the name listed in the manifest
(or as `<provider-id>.png` here, which takes precedence), record it in the manifest, then run
`npm run assets` (it also runs on install, start and web builds). Without a file, the app shows
its plain letter tile. Welipa never draws or imitates provider logos itself.
