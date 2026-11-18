import { InterfacePage } from "@/features/studio/interface/InterfacePage";

/** One Interface build, by its id: its screens, their sections and its portions. */
export default async function InterfaceRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <>
      <title>Interface · Builder</title>
      <InterfacePage id={decodeURIComponent(id)} />
    </>
  );
}
