"use client";

import { HStack, VStack } from "@/components/ui-custom/Flex";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ApiError } from "@/lib/api/client";
import { AuthorizationRequestInfo, getAuthorizationRequest, submitAuthorizationConsent } from "@/lib/api/mcp";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Consent screen for an MCP client's OAuth authorization request.
 *
 * The request comes in through a cross-site navigation, but the calls to the
 * API below are same-origin, so the session cookie is sent even though it is
 * restricted to `SameSite=Strict`.
 */
export const McpAuthorize = () => {
  const params = useSearchParams();
  const req = params.get("req") ?? "";

  const [info, setInfo] = useState<AuthorizationRequestInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!req) {
      setError("No authorization request was provided.");
      return;
    }

    getAuthorizationRequest(req)
      .then(setInfo)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          setError("Please sign in to authorize this application.");
        } else {
          setError("This authorization request is invalid or has expired.");
        }
      });
  }, [req]);

  const decide = async (approve: boolean) => {
    setBusy(true);
    try {
      const result = await submitAuthorizationConsent(req, approve);
      window.location.href = result.redirect_url;
    } catch {
      setError("The authorization could not be completed. Please try again.");
      setBusy(false);
    }
  };

  const clientLabel = info?.client_name ?? info?.client_id ?? "an application";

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

            {info ? (
              <>
                <h1>Authorize {clientLabel}</h1>
                <span>
                  {clientLabel} is requesting access to your YP Manager account. It will be able to use the assistant
                  tools as you, including viewing registrations and tasks you can access.
                </span>
                <small>It will be redirected to {info.redirect_host} after you decide.</small>

                <HStack gap={8}>
                  <Button
                    disabled={busy}
                    onClick={() => decide(true)}
                  >
                    Approve
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => decide(false)}
                  >
                    Deny
                  </Button>
                </HStack>
              </>
            ) : error ? (
              <>
                <h1>Authorization</h1>
                <span>{error}</span>
                <Link
                  href="/"
                  className="underline"
                >
                  Return to sign in
                </Link>
              </>
            ) : (
              <span>Loading authorization request…</span>
            )}
          </VStack>
        </CardContent>
      </Card>
    </VStack>
  );
};
