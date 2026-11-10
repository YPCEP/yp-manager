"use client";

import { AIConversationDetail } from "@/features/admin/AIConversationDetail";
import { use } from "react";

export default function ConversationDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);

  return <AIConversationDetail id={id} />;
}
