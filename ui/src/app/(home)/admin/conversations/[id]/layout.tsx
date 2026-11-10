"use client";

import ShowByFeature from "@/components/utils/ShowByFeature";
import { ReactNode } from "react";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <ShowByFeature
      feature="chat_admin"
      error="You do not have access to admin chat management."
    >
      {children}
    </ShowByFeature>
  );
}
