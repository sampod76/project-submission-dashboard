import AdminDetail from "@/components/admin/admin-detail";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AdminDetail key={id} id={id} />;
}
