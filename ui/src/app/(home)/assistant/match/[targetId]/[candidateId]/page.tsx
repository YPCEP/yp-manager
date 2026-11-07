"use client";

import { MatchCompare } from "@/features/assistant/MatchCompare";
import { use } from "react";

export default function MatcherPage({ params }: { params: Promise<{ targetId: string; candidateId: string }> }) {
  const { targetId, candidateId } = use(params);

  return (
    <MatchCompare
      targetId={targetId}
      candidateId={candidateId}
    />
  );
}
