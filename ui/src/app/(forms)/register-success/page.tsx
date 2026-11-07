"use client";

import { VStack } from "@/components/ui-custom/Flex";
import { Card, CardContent } from "@/components/ui/card";
import Image from "next/image";

export default function RegisterSuccess() {
  return (
    <VStack
      height="100vh"
      justify="center"
      align="center"
      className="px-4"
    >
      <Card
        className="p-4 max-w-200"
        data-testid="registration-success"
      >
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
            <h1>Your application has been recorded</h1>
            <span>Thank you for registering. A program administrator will reach out to you shortly.</span>
          </VStack>
        </CardContent>
      </Card>
    </VStack>
  );
}
