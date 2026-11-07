"use client";

import { GroupDetail } from "@/features/admin/GroupDetail";
import { use } from "react";

export default function GroupsDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);

  return <GroupDetail id={id} />;
}
