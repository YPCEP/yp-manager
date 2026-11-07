"use client";

import { VStack } from "@/components/ui-custom/Flex";
import { Card, CardContent } from "@/components/ui/card";
import Image from "next/image";

export default function EmailSuccess() {
  return (
    <VStack
      height="100vh"
      justify="center"
      align="center"
      className="px-4"
    >
      <Card className="p-4 max-w-200">
        <CardContent>
          <VStack
            align="center"
            gap={16}
          >
            <Image
              src="/assets/images/YPCEP_LOGO.png"
              alt="YPCEP Logo"
              width={128}
              height={128}
            />
            <h1>Email successfully sent</h1>
            <span>A one-time login link has been sent to your email. This link expires in 10 minutes.</span>
          </VStack>
        </CardContent>
      </Card>
    </VStack>
  );
}
