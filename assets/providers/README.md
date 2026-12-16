# Provider logos

Official provider logos, one folder per country and category, matching the directory registry in
`src/features/providers/registry/`:

```
assets/providers/<country>/<category>/<name>.png   → logo for provider id `<name>-<country>`
  e.g. ke/banks/equity.png                          → equity-ke
       ke/microfinance/kwft-mfb.png                 → kwft-mfb-ke
       tz/mobile-money/airtel.png                   → airtel-tz
categories: mobile-money, banks, microfinance
```

Sources, dates and licensing status are in [LOGO-MANIFEST.md](LOGO-MANIFEST.md); none is cleared for
production use yet. Files in `not-shown/` were downloaded but are deliberately not bundled (see the manifest).

To add or replace one, save the provider's official file at the path above (a flat `<provider-id>.png` in this
folder also works and takes precedence), record it in the manifest, then run `npm run assets` (it also runs on
install, start and web builds). Without a file, the directory shows a neutral bank or phone glyph and other
screens show their plain letter tile. Welipa never draws or imitates provider logos itself.
