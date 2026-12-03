import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { BlobView } from "~/components/BlobView.tsx";
import { PathHeader } from "~/components/PathHeader.tsx";
import type { Page } from "~/lib/forgejo-links.ts";
import { pageTitle } from "~/lib/title.ts";
import { blobQuery } from "~/queries/index.ts";

/** Datei: /owner/repo/blob/<ref>/<pfad>, mit #L10 oder #L10-L20; ein Ordner leitet auf /tree um */
export const Route = createFileRoute("/$owner/$repo/blob/$")({
  loader: async ({ context, params }) => {
    const blob = await context.queryClient.ensureQueryData(blobQuery({ ...params, splat: params._splat ?? "" }));
    if (blob.isDir) throw redirect({ to: "/$owner/$repo/tree/$", params });
    const forgejoPage: Page = {
      kind: "blob",
      owner: params.owner,
      repo: params.repo,
      ref: blob.ref.ref,
      refKind: blob.ref.kind,
      path: blob.path,
    };
    return { title: blob.path, forgejoPage };
  },
  head: ({ loaderData, params }) =>
    pageTitle(loaderData?.title, loaderData ? `${params.owner}/${params.repo}` : undefined),
  component: BlobPage,
});

function BlobPage() {
  const params = Route.useParams();
  const { data } = useSuspenseQuery(blobQuery({ ...params, splat: params._splat ?? "" }));
  if (data.isDir) return null;
  return (
    <div className="flex flex-col gap-5 px-6 pt-6 pb-12 md:px-9">
      <PathHeader owner={params.owner} repo={params.repo} gitRef={data.ref} path={data.path} kind="blob" />
      <BlobView owner={params.owner} repo={params.repo} gitRef={data.ref.ref} path={data.path} blob={data.blob} />
    </div>
  );
}
