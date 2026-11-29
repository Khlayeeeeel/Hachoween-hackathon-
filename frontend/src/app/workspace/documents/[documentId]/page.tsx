import { DocumentDetailView } from "@/components/views/DocumentDetailView";

export default async function DocumentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ documentId: string }>;
  searchParams: Promise<{ page?: string; anchor?: string }>;
}) {
  const { documentId } = await params;
  const sp = await searchParams;
  const pageNum = sp.page ? Math.max(1, Number(sp.page) || 1) : 1;
  return (
    <DocumentDetailView
      documentId={documentId}
      initialPage={pageNum}
      initialAnchor={sp.anchor ?? null}
    />
  );
}
