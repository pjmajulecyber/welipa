# Home screen — design spec

Source: `docs/design/home-reference.png` (852 × 1846 px).

## Scale

The reference is an iPhone screenshot of a 393 × 852 pt screen, so **1 dp = 852/393 ≈ 2.17 px** (dp = px × 0.4613).
All measurements below are in dp. The status bar is 47 dp; on the web preview Home reserves that space
itself (browsers report no safe-area inset), on devices it uses the real inset.

## Layout (dp, 393-wide design)

| Element | Measurement |
| --- | --- |
| Header row | content centred at y ≈ 76; logo x 21.7, 39 × 32; "WELIPA" 23 / ExtraBold; tagline 10.5 / Regular |
| Bell | 23 × 26 glyph (Ionicons `notifications-outline` 27) in a 48 × 48 target; unread dot 9.7 at its top right |
| Avatar | 40.6 circle with 2 dp white ring, x 334, y 55 |
| Balance card | x 14.3–378.3, top y 129, radius 14, 1 dp light border, content inset 16.5 |
| "Your balance" | 14.5 / Medium; total 28 / Bold; coverage line 10.5 / Medium |
| Pills | height 36, radius full, gap 9, label 11.5 / Medium, icon 16 |
| Section headings | 15.5 / Bold; "Manage all →" 12 / SemiBold |
| Account cards | min height 59, radius 12, gap 7, padding 13 × 19.5, provider tile 35 (radius 8), name 12.5 / Bold, number 11 / Medium, status pill 11 / Medium, currency 12 / Medium, amount 15 / Bold |
| Connect button | height 34 (48 touch target via hitSlop), radius full, 1 dp outline, label 12.5 / SemiBold |
| Quick actions | 4 tiles 84 × 74, gap 9, radius 12, label 11 / Medium |
| Tab bar | top border hairline, 3 dp indicator (57 wide) at top of active tab, short underline under active label, labels ~10.5 |

## Colours

Sampled from the reference with a script and stored as named tokens in `src/theme/tokens.ts`
(`homeLight`; `homeDark` keeps the purple header/card and darkens page, tints, text and tiles).

Key values: header `#4C0269 → #43025C` with swirl `#7D168D`/`#AD41B7`; card `#6A027E → #45025D → #39014F`;
page `#FAFAFE`; headings `#07023A`; links `#5F098D`; account tints lavender `#F9F2FE`, pink `#FDEFFB`, blue `#EFF3FF`;
quick-action tiles `#E7E9FB`, `#E7F7EB`, `#F2E3F8`, `#FEF3E4`; tab active `#5D028F`, indicator `#640B98`.

Contrast change: the sampled "Connected" ink `#159C3E` on `#D4F8DE` is 3.1:1 (fails WCAG AA for small text),
so it is darkened to `#0B7431` (5.1:1). All other text pairs pass AA.

## Font

The reference type is close to, but about 8 % narrower than, Figtree. Figtree is kept (already the app font) and
ExtraBold 800 was added for the wordmark.

## Deliberate differences from the reference

- Figures come from the demo data (TZS 1,495,300 from 2 of 4 accounts, USD shown separately — currencies are never added).
- Coverage icon is a check (all accounts) or alert (some missing) — the reference's up arrow implies a trend we don't have.
- Status pill shows the real access level (Connected / Verified / Can send), not always "Connected".
- Welipa Wallet shows "Not available yet" instead of an amount; it is not counted in the total.
- The "Needs your attention" card appears under the balance card while a transfer is unconfirmed.
- Greeting is not shown visually (the reference has none) but is announced to screen readers as the page heading.
- Avatar shows initials; logo/provider tiles are plain coloured letters until real image files are added
  (`assets/branding/welipa-logo.png`, `assets/providers/<provider-id>.png`).

## Comparison

`docs/design/compare/` holds the 390 × 844 side-by-side, a pixel diff (`diff-390.png`, red = channel difference > 40),
and renders at 360 dp, dark mode, Swahili and full length.
