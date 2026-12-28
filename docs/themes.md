---
title: "Themes: light, dark and your own"
description: Verzweigt ships the theme neutral in light and dark mode. How visitors pick a mode and how to add a theme of your own.
---

# Themes

Verzweigt ships one theme, `neutral` (the default for `THEME`): zinc greys like shadcn/ui with a black or white accent.
Light, Dark or System is each visitor's choice under **Appearance** in the Preferences menu at the bottom of the
sidebar.

## Your own theme

A theme is one CSS file in `src/styles/themes/` that sets every colour token as `light-dark(light, dark)`; the list of
tokens and the rules (contrast WCAG AA in both modes) are in
[DESIGN.md](https://github.com/Speicherstadt/verzweigt/blob/main/DESIGN.md#tokens).

Themes are part of the build, so a new theme means a fork or, better, a pull request:

1. Add the file and import it in `src/styles/app.css`.
2. Add its name to `THEME` in `src/server/config.ts`.
3. Add its sidebar colour to `src/lib/theme-color.ts` (the browser bar on phones).
4. Give it its own port in `e2e/ports.ts`, server in `e2e/server.ts` and project in `playwright.config.ts`, so the
   accessibility tests check it in light and dark.
