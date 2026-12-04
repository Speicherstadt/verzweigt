import { createFileRoute } from "@tanstack/react-router";
import { uploadReleaseAsset } from "~/server/release-assets.ts";

/** Upload eines Anhangs über Verzweigt (src/server/release-assets.ts); keine Seite, nur POST */
export const Route = createFileRoute("/$owner/$repo/releases/$release/upload")({
  server: {
    handlers: {
      POST: ({ request, params }) => uploadReleaseAsset(request, params.owner, params.repo, params.release),
    },
  },
});
