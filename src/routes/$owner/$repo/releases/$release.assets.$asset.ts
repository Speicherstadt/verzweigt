import { createFileRoute } from "@tanstack/react-router";
import { serveReleaseAsset } from "~/server/release-assets.ts";

/** Ein Anhang eines Releases über Verzweigt (src/server/release-assets.ts); keine Seite, nur die Datei */
export const Route = createFileRoute("/$owner/$repo/releases/$release/assets/$asset")({
  server: {
    handlers: {
      GET: ({ params }) => serveReleaseAsset(params.owner, params.repo, params.release, params.asset),
    },
  },
});
