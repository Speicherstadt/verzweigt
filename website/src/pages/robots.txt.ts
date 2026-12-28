import type { APIRoute } from "astro";
import { SITE } from "../site.ts";

/**
 * Vorläufig: nennt die Sitemap unter der gebauten Adresse, auch mit DOKU_URL. Eine feste public/robots.txt, wie sie
 * @speicherstadt/docs vorsieht, kann das nicht; entfällt, sobald das Paket robots.txt selbst schreibt.
 */
export const GET: APIRoute = () => new Response(`User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
