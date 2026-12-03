---
title: Languages
category: Make it yours
order: 102
summary: The interface and this handbook in English or Portuguese (Brazil), picked in the settings.
keywords: language languages locale locales i18n internationalization translation translate english portuguese brazil flag endonym
---

# Languages

GitHuttBr speaks **English** and **Português (Brasil)**. The language is a
GitHuttBr setting, not an OS one: a developer on a Portuguese system who prefers
the app in English is not overruled.

**Settings → General → Language** — or the first field of the [first-run](first-run.md)
wizard. Switching is immediate and needs no restart,
and the handbook switches with it, in the app and on the website alike.

![The language picker](../screenshots/languages.webp)

## Why only two

Up to version 4.67 the app shipped many more languages, translated by a model.
Keeping them current cost more with every feature than the feature
itself, and a translation that falls behind looks finished while it is wrong.
From 4.68 the project maintains the two languages its author reads.

If you had another language selected, the app opens in English.

## The limits

- **Commit messages, branch names and file contents are never translated.**
  They are shown as their author wrote them.
- **git's own output stays in git's language.** Errors the app explains are
  translated; the raw text behind them is git's.
- **A handbook page not translated yet shows in English** rather than missing.

## Adding a language

The dictionaries are one file per locale under `src/renderer/src/i18n/`. The
English file is the reference every other one is type-checked against, so a
missing key is a compile error, not a silent fallback. The test suite also checks
that every `{placeholder}` survives translation.

The handbook works the same way: `docs/help/` holds the English pages and
`docs/help/<locale>/` each translation. `npm run lint:docs` checks the structure,
links and images, and warns when a translation falls behind its English page
(the `source:` field records which version it matches).

A new language is welcome as a contribution, as long as whoever adds it is ready
to keep it current.

**See also:** [Themes & appearance](themes.md) · [Profiles](profiles.md)
