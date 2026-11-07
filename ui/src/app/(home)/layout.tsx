"use client";

// Session, analytics, and app-wide state providers live in the root layout.

import { HStack, VStack } from "@/components/ui-custom/Flex";
import { SidebarProvider } from "@/components/ui/sidebar";
import { Navbar } from "@/features/navbar/Navbar";
import { TopbarProvider } from "@/features/navbar/Topbar";
import { ScrollMemoryProvider } from "@/lib/providers/ScrollMemoryProvider";
import { ReactNode } from "react";
import { ToastContainer } from "react-toastify";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <ScrollMemoryProvider>
      <SidebarProvider>
        <HStack
          width="100vw"
          height="100vh"
          gap={0}
        >
          <Navbar />
          <VStack
            grow
            className="min-w-0"
            gap={0}
          >
            <TopbarProvider>{children}</TopbarProvider>
          </VStack>
        </HStack>
        <ToastContainer
          position="bottom-right"
          autoClose={3000}
        />
      </SidebarProvider>
    </ScrollMemoryProvider>
  );
}
