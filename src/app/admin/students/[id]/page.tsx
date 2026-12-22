import StudentAccount from "@/components/mentor/student-account";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <StudentAccount key={id} id={id} workspace="admin" targetRole="STUDENT" />;
}
