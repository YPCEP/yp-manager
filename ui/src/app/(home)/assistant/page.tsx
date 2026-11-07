"use client";

import { Assistant } from "@/features/assistant/Assistant";
import { Suspense } from "react";

export default function MatcherPage() {
  return (
    <Suspense>
      <Assistant />
    </Suspense>
  );
}
