import { createFileRoute } from "@tanstack/react-router";
import { serveArtifact } from "~/server/artifacts.ts";

/** Ein Artefakt als ZIP über Verzweigt (src/server/artifacts.ts); keine Seite, nur die Datei */
export const Route = createFileRoute("/$owner/$repo/actions/artifacts/$artifact")({
  server: {
    handlers: {
      GET: ({ params }) => serveArtifact(params.owner, params.repo, params.artifact),
    },
  },
});
