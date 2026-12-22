import SubmissionDetail from "@/components/mentor/submission-detail";
export default async function SubmissionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SubmissionDetail key={id} id={id} />;
}
