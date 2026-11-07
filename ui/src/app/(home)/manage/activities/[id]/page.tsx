"use client";

import { ActivityDetail } from "@/features/management/ActivityDetail";
import { use } from "react";

export default function ManageActivityDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);

  return (
    <>
      <ActivityDetail id={id} />
    </>
  );
}
