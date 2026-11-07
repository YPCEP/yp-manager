"use client";

import { ActivityTypeDetail } from "@/features/admin/ActivityTypeDetail";
import { use } from "react";

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <ActivityTypeDetail id={id} />;
}
