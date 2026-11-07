"use client";

import { RegistrationDetail } from "@/features/management/registration-detail/RegistrationDetail";
import { use } from "react";

export default function DirectoryDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <RegistrationDetail id={id} />;
}
