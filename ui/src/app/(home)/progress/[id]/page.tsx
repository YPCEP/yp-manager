import { ProgressActivityList } from "@/features/progress/ProgressActivityList";
import { use } from "react";

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <ProgressActivityList registrationId={id} />;
}
