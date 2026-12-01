# Amazon Exact Keyword Filter — Specification

**Document version:** 1.0  
**Application version:** 1.1.0  
**Specification status:** Release specification  
**Manifest version:** Chrome Extension Manifest V3  
**Repository:** https://github.com/guny-dev/amazon-keyword-filter

## 1. Purpose

Amazon Exact Keyword Filter is a Chrome extension that filters Amazon search-result cards locally in the browser. A result card is hidden when its displayed brand/manufacturer text and product title, considered together, do not contain every token from the current search query.

The extension is intended to reduce loosely related results while preserving the original Amazon search query and leaving the page's result-card elements in the DOM.

## 2. Scope

### 2.1 Supported pages and marketplaces

The content script is injected on Amazon search-result paths matching `/s*` on these hosts:

- `www.amazon.com`
- `www.amazon.de`
- `www.amazon.co.uk`
- `www.amazon.ca`
- `www.amazon.com.au`
- `www.amazon.fr`
- `www.amazon.it`
- `www.amazon.es`
- `www.amazon.nl`
- `www.amazon.at`
- `www.amazon.co.jp`
- `www.amazon.in`
- `www.amazon.com.mx`
- `www.amazon.com.br`
- `www.amazon.sg`
- `www.amazon.se`
- `www.amazon.pl`
- `www.amazon.ae`
- `www.amazon.sa`
- `www.amazon.com.tr`
- `www.amazon.eg`

The extension does not declare content-script matches for other Amazon hosts or non-search pages.

### 2.2 Out of scope

The current version does not:
- change or submit Amazon search queries;
- inspect product descriptions, specifications, reviews, or other detail-page content;
- filter sellers, prices, ratings, delivery options, or sponsored status;
- remove result cards from the DOM;
- communicate with an external server or transmit browsing/search data.

## 3. Search query acquisition

The query is read from the current page URL, using the first non-empty value in this order:

1. `k`
2. `keywords`
3. `field-keywords`

If none of these parameters supplies a query, the extension reads the value of `#twotabsearchtextbox` or `input[name="field-keywords"]`.

Leading and trailing whitespace is removed. An empty query produces no keyword filtering.

## 4. Text normalization and tokenization

The query and searchable result text are normalized using the same procedure:

1. Convert the input to a string.
2. Apply Unicode NFKD normalization.
3. Remove combining marks in the range U+0300–U+036F.
4. Convert to locale-aware lowercase.
5. Replace every run of characters other than Unicode letters or numbers with one space.
6. Trim surrounding whitespace.

The normalized query is split on whitespace. Every non-empty token is retained.

There is:
- no stop-word list;
- no minimum token length;
- no special exclusion for short words, numbers, or alphanumeric part-number fragments.

Punctuation is treated as a separator. Therefore hyphens, underscores, and spaces normalize equivalently. For example, `10122859-009LF` and `10122859 009LF` produce the same tokens, while the different suffix in `10122859-010LF` remains significant.

## 5. Searchable text in result cards

### 5.1 Result-card discovery

The content script collects unique elements matching any of these selectors:

- `div[data-component-type="s-search-result"]`
- `[data-asin].s-result-item`
- `.s-result-item[data-asin]`

A candidate is processed only if searchable brand/title text is found.

### 5.2 Brand and product title

Amazon can render the brand/manufacturer and product title in separate elements. The extension combines the text from both groups before matching.

Brand/manufacturer selectors:

- `[data-cy="title-recipe"] .a-row.a-color-secondary`
- `.s-title-instructions-style .a-row.a-color-secondary`

Product-title selectors:

- `[data-cy="title-recipe"] a.a-link-normal.s-link-style`
- `a.a-link-normal.s-line-clamp-3.s-link-style`
- `h2 a`
- `[data-cy="title-recipe-title"]`

If none of these selectors returns text, the extension falls back to `h2` or `[data-cy="title-recipe-title"]`.

Duplicate text fragments are removed before the fragments are joined. Matching is performed against the combined normalized text, so query tokens may be found across the separate brand and title elements.

## 6. Matching modes

Every query token is mandatory in both modes. A card remains visible only if all tokens match.

### 6.1 Standard (default)

Each query token must occur as a substring in the combined normalized brand/title text.

Example query: `meta quest 3`

- `Meta Quest 3S 128GB` — matches Standard.
- `Meta Quest 3 512GB` — matches Standard.

Standard mode deliberately permits a token to match part of a larger normalized token. For example, query token `3` matches the beginning of `3s`.

### 6.2 Strict

Each query token must equal one complete whitespace-delimited token in the combined normalized brand/title text.

For query `meta quest 3`:

- `Meta Quest 3S 128GB` — does not match Strict.
- `Meta Quest 3 512GB` — matches Strict.

### 6.3 No any-keyword mode

There is no mode in which a result is retained when only one or some query tokens match. All query tokens are required in both Standard and Strict.

## 7. Filtering behavior and status control

When filtering is enabled and the query contains at least one token:
- cards that fail the selected matching mode receive the `akf-hidden` CSS class;
- the class hides the card using `display: none !important`;
- cards are not deleted from the DOM.

A fixed status button appears at the bottom-right of the page when result cards are present. Its states are:

- `Hidden N of M · click to show all` — filtering is active and filtered cards are hidden;
- `Showing all (N filtered) · click to hide` — temporary reveal is active;
- `Amazon Filter: off` — filtering is disabled;
- `Amazon Filter: enter a search query` — no query tokens are available.

The status button is disabled when filtering is off, the query is empty, or there are no filtered cards to reveal.

### 7.1 Temporary reveal

Clicking the status button temporarily reveals all cards that would otherwise be filtered. Clicking it again reapplies filtering.

Temporary reveal:
- does not change the enabled setting or matching mode;
- does not stop evaluation of newly loaded result cards;
- is reset when the search query changes.

## 8. Settings and persistence

The popup exposes two settings:

| Setting | Values | Default |
|---|---|---|
| Enable filtering | On / Off | On |
| Matching mode | Standard / Strict | Standard |

Settings are stored using `chrome.storage.sync`:
- `enabled` — boolean;
- `mode` — `standard` or `strict`.

Changes made in the popup are applied to an open Amazon search page through `chrome.storage.onChanged`.

### 8.1 Legacy setting migration

On startup, any stored mode other than `strict` is normalized to `standard` and written back. This maps legacy values, including `all` and `any`, to Standard behavior.

## 9. Dynamic page updates

The extension re-applies filtering when:
- Amazon inserts or removes DOM nodes, as observed by a `MutationObserver`;
- the page URL changes without a full reload, detected by polling the URL every 700 milliseconds;
- the enabled or matching-mode setting changes in synchronized Chrome storage.

Mutations caused only by the extension's own status button are ignored by the observer to avoid unnecessary reprocessing.

## 10. Permissions and privacy

The manifest declares the `storage` permission and host permissions for the supported Amazon hosts.

The extension reads the current search query and text displayed in result cards locally. It stores only the filtering settings described above. It does not modify the query, send query/result data to a remote service, or include remote scripts.

## 11. User interface

The popup is titled **Amazon Keyword Filter** and contains:
- an **Enable filtering** checkbox;
- **Standard** and **Strict** radio options;
- a short explanation that every query keyword must appear in the brand or product title and punctuation is treated as a separator;
- a status message confirming when settings have been saved.

The popup interface is in English.

## 12. Installation

For manual installation from source:

1. Download or clone the repository.
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode**.
4. Select **Load unpacked** and choose the repository folder.
5. Open or refresh an Amazon search-results page.

## 13. Release identity

Version 1.1.0 is a Manifest V3 release. Its implemented feature set is the behavior described in this document and in the repository source at the corresponding release commit.

The specification does not imply that a Chrome Web Store submission has been made or approved. Store listing assets, store metadata, and publication are separate release activities.

## 14. Known limitations

- Amazon may change its page structure, selectors, or result-card layouts. Such changes can require updates to the selectors in `content.js`.
- Only text exposed by the supported brand/title selectors and fallback is considered. Text elsewhere in a card is not searched.
- Seller information and other product metadata are not part of matching.
- The extension runs on the Amazon search-result paths listed in Section 2; it is not a general-purpose filter for all Amazon pages.
- The specification describes the current implementation; it does not guarantee identical markup or behavior across every marketplace, experiment, or layout variant.
