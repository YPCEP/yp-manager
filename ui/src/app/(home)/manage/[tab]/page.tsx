"use client";

import { ManagementDashboard } from "@/features/management/ManagementDashboard";
import { use } from "react";

export default function ManageTab({ params }: { params: Promise<{ tab: string }> }) {
  const resolvedParams = use(params);
  return <ManagementDashboard tab={resolvedParams.tab} />;
}
