---
description: Verzweigt ships two themes, neutral and speicherstadt, each in light and dark mode. How they work and how to make your own.
---

# Themes

`THEME` picks one of the shipped themes; Light, Dark or System is each visitor's choice under **Appearance** in
the Preferences menu at the bottom of the sidebar.

| Theme | Look |
| --- | --- |
| `neutral` (default) | Zinc greys like shadcn/ui, black or white accent |
| `speicherstadt` | Brick accent on warm paper, dark blue at night |

## Your own theme

A theme is one CSS file in `src/styles/themes/` that sets every colour token as `light-dark(light, dark)`; the list of
tokens and the rules (contrast WCAG AA in both modes) are in
[DESIGN.md](https://github.com/Speicherstadt/verzweigt/blob/main/DESIGN.md#tokens). Themes are part of the build, so a
new theme means a fork or, better, a pull request: add the file, import it in `src/styles/app.css`, add its name to
`THEME` in `src/server/config.ts`, its sidebar colour to `src/lib/theme-color.ts` (the browser bar on phones), and
give it its own server in `e2e/server.ts` and project in `playwright.config.ts`
(like `speicherstadt`), so the accessibility tests check it in light and dark.
