"use client";

// Session, analytics, and app-wide state providers live in the root layout.

import { VStack } from "@/components/ui-custom/Flex";
import { ReactNode } from "react";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <VStack
      height="100vh"
      scrollY
      gap={0}
    >
      {children}
    </VStack>
  );
}
