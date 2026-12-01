# Amazon Exact Keyword Filter

Chrome extension (Manifest V3) that hides Amazon search-result cards when one or more keywords from the search query are missing from the product's brand and title.

## Installation

1. Download or clone this repository.
2. Open `chrome://extensions`.
3. Enable Developer mode.
4. Select **Load unpacked** and choose the extension folder.
5. Open or refresh an Amazon search-results page.

## Filtering

Two modes are available:

- **Standard** — every query token must occur as a substring in the normalized brand or product title. For example, searching `meta quest 3` can retain a title containing `Meta Quest 3S`.
- **Strict** — every query token must match a complete normalized token. The same query hides `Meta Quest 3S`, while retaining `Meta Quest 3 512GB`.

There is no “match any keyword” mode. All query tokens are required in both modes.

## Text normalization

- Unicode NFKD normalization, diacritic removal and lowercase conversion.
- Every character other than a Unicode letter or digit is treated as a separator.
- No stop-word list and no minimum token length: short words, numbers and alphanumeric part-number fragments are retained.
- Hyphens, underscores and spaces are equivalent separators. For example, `10122859-009LF` matches `10122859 009LF`, but not `10122859-010LF`.

## Amazon result cards

Amazon may render the manufacturer/brand and product title in separate elements. The filter reads both, including brand text in an `a-row` and the product title in its product link. This ensures a query such as `klevv ddr5 32gb` can match when `KLEVV` is displayed separately from `DDR5 32GB`.

## Hidden results

The bottom-right counter is clickable:

- **Hidden N of M · click to show all** temporarily reveals filtered cards.
- **Showing all (N filtered) · click to hide** reapplies filtering.
- Temporary reveal does not disable filtering; newly loaded cards are still evaluated.
- Changing the search query resets temporary reveal.

The filter observes dynamically loaded results and Amazon's in-page URL changes. Hidden cards remain in the DOM and can be restored by disabling the extension.

## Privacy

The extension reads the current search query and visible result-card text locally. It does not modify the search query or send this information elsewhere.
