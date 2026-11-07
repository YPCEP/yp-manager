"use client";

import { RegistrationReviewDetail } from "@/features/management/RegistrationReviewDetail";
import { use } from "react";

export default function DirectoryDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <RegistrationReviewDetail id={id} />;
}
