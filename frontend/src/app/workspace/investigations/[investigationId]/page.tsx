import { InvestigationRoomView } from "@/components/views/InvestigationRoomView";

export default async function InvestigationDetailPage({
  params,
}: {
  params: Promise<{ investigationId: string }>;
}) {
  const { investigationId } = await params;
  return <InvestigationRoomView investigationId={investigationId} />;
}
