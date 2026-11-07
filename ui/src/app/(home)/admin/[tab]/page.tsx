"use client";

import { AdminDashboard } from "@/features/admin/AdminDashboard";
import { use } from "react";

export default function AdminTab({ params }: { params: Promise<{ tab: string }> }) {
  const resolvedParams = use(params);
  return <AdminDashboard tab={resolvedParams.tab} />;
}
