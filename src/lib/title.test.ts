import { expect, test } from "vitest";
import { pageTitle } from "./title.ts";

test("Titel aus Teilen, leere fallen weg", () => {
  expect(pageTitle("README.md", "acme/showcase")).toEqual({
    meta: [{ title: "README.md · acme/showcase · Verzweigt" }],
  });
  expect(pageTitle(undefined, "")).toEqual({ meta: [{ title: "Verzweigt" }] });
});
