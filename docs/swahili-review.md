# Swahili strings for native-speaker review

All Swahili text is in `src/i18n/sw.json`. Please review the whole file; these keys need the
most attention because they carry money or safety meaning:

| Key | Why it matters |
| --- | --- |
| `status.checking_hint` | Must clearly say money *may* have been sent and not to send again |
| `status.*` | Each customer status label and explanation |
| `balance.notSupported`, `balance.gap.*` | Why a balance is not shown |
| `balance.includesSome` | Subtotal coverage ("from 2 of 4 accounts") |
| `home.firstRunBody` | Explains that money stays with the user's own provider |
| `access.*` | The three account access levels |
| `common.demoData`, `common.demoDataA11y` | Demo marker |
| `time.*` | Relative times; we use the 24-hour clock ("saa 14:30"), not Swahili time — please confirm this is acceptable |
