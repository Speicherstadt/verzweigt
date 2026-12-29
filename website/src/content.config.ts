import { defineCollection } from "astro:content";
import { i18nLoader } from "@astrojs/starlight/loaders";
import { i18nSchema } from "@astrojs/starlight/schema";
import { titles } from "@speicherstadt/docs";
import { docsLoader, pageSchema } from "@speicherstadt/docs/content";
import { nav } from "./nav.ts";
import { LANGUAGES } from "./site.ts";

export const collections = {
  // Eigener Hinweis auf nicht übersetzten Seiten (content/i18n/de.json): Unter /de/ sind manche Originale schon deutsch
  i18n: defineCollection({ loader: i18nLoader(), schema: i18nSchema() }),
  docs: defineCollection({
    loader: docsLoader({ titles: titles(nav, Object.keys(LANGUAGES)), pattern: ["*.md", "de/*.md"] }),
    schema: pageSchema,
  }),
};
