import { VStack } from "@/components/ui-custom/Flex";
import Link from "next/link";

export default function NotFound() {
  return (
    <VStack
      grow
      align="center"
      justify="center"
      className="min-h-screen p-4 text-center"
      gap={16}
    >
      <h1>Page not found</h1>
      <p className="text-gray-500">The page you are looking for does not exist or has moved.</p>
      <Link
        className="text-primary underline"
        href="/"
      >
        Go home
      </Link>
    </VStack>
  );
}
