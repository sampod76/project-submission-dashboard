import AuditDetail from "@/components/mentor/audit-detail";
export default async function AuditDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AuditDetail id={id} />;
}
