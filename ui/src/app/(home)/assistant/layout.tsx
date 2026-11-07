"use client";

import ShowByFeature from "@/components/utils/ShowByFeature";
import { ReactNode } from "react";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <ShowByFeature
      feature="matcher"
      error="You do not have access to matcher features."
    >
      {children}
    </ShowByFeature>
  );
}
