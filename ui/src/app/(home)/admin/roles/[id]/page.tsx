"use client";

import { RoleDetail } from "@/features/admin/RoleDetail";
import { use } from "react";

export default function RoleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <RoleDetail id={id} />;
}
