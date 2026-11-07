"use client";

import { HStack, VStack } from "@/components/ui-custom/Flex";
import { RefreshCw } from "lucide-react";
import { useEffect } from "react";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <VStack
      grow
      align="center"
      justify="center"
      className="min-h-screen p-4 text-center"
      gap={16}
    >
      <h1>Something went wrong</h1>
      <p className="text-gray-500">An unexpected error occurred. Please try again.</p>
      <HStack>
        <button
          className="text-primary underline"
          onClick={reset}
        >
          <RefreshCw className="mr-1 inline h-4 w-4" />
          Try again
        </button>
      </HStack>
    </VStack>
  );
}
