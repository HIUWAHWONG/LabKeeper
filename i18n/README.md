# Languages

English is the default. It is built at the root — `xook.uk/oligo-calculator` — and it is what every
other language falls back to, string by string, so a half-finished translation still builds and
still makes sense.

Any other language is built under a prefix of its own: `xook.uk/ja/oligo-calculator`.

## Adding one

Three steps, no code.

**1. Write `i18n/<code>.json`.** Copy `en.json` and translate the values. `code` must match the
file name. Leave out anything you have not translated yet — a missing key falls back to English
rather than going blank.

```json
{
  "code": "ja",
  "name": "日本語",
  "htmlLang": "ja",
  "strings": { "home.title": "…" },
  "tools": { "oligo": { "title": "プライマー・オリゴ", "summary": "…" } }
}
```

`strings` is the site's own text. `tools` overrides a tool's title and summary, which otherwise
come from `js/tools/<id>.js` in English.

**2. List the code in `site.json`.**

```json
"locales": ["ja"]
```

**3. Rebuild.** `npm run build`

That is the whole change. `hreflang`, the sitemap alternates, the `<html lang>`, the paths back up
to the shared CSS and JavaScript, and the offline cache all follow from the list.

## Translating the written pages

The long prose — the home page introduction, About, Privacy, and the per-tool "how it works" text —
lives in `seo/`. To translate a file, put a copy at the same path under `i18n/<code>/`:

```
i18n/ja/seo/home.html          ← replaces seo/home.html for Japanese
i18n/ja/seo/tools.json         ← replaces seo/tools.json for Japanese
i18n/ja/seo/about.html
i18n/ja/seo/privacy.html
```

Any file you do not provide falls back to the English one. Translating `seo/tools.json` is where
most of the work is, and it is the part that earns the search traffic, so it is worth doing
properly rather than quickly.

## Two things worth getting right

**Terminology before fluency.** These are calculators. A reader who sees the wrong term for an
annealing temperature closes the page, and no amount of fluent surrounding prose wins them back.
Where you are unsure, leave the English — the fallback exists for exactly this.

**Never hand-edit a `hreflang` tag.** The tags are generated for every language at once, from one
list, because a set where one page points at another that does not point back is ignored by Google
wholesale — worse than having none. `tests/i18n.test.js` builds the site with a second language and
checks the set is complete and reciprocal; keep it that way.

## Why there is no language switcher in the interface

There is nothing to switch between yet. When there is, it belongs in the sidebar footer, and it
should link to the current page in the other language rather than dropping the reader at the home
page — the `hreflang` tags in the page already hold those URLs.
