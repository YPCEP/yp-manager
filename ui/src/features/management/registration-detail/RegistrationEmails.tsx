import { MessageResponse } from "@/components/ai-elements/message";
import { HStack, VStack } from "@/components/ui-custom/Flex";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { useIsMobile } from "@/hooks/use-mobile";
import { EmailData } from "@/lib/graphql/schema";
import { Mail } from "lucide-react";
import { RefObject } from "react";

const formatEmailDate = (date: string) => new Date(date).toLocaleString("en-US", { dateStyle: "medium" });

const EmailPreview = ({ email }: { email: EmailData }) => {
  return (
    <VStack gap={12}>
      <VStack gap={2}>
        <h3>{email.subject}</h3>
        <small>From: {email.sentBy ?? "Unknown sender"}</small>
        <small>To: {email.sentTo.join(", ") || "Unknown recipient"}</small>
        <small>Sent: {formatEmailDate(email.sentDate)}</small>
      </VStack>
      <Separator />
      <div className="text-sm">
        <MessageResponse>{email.content || "This email has no content."}</MessageResponse>
      </div>
    </VStack>
  );
};

const RegistrationEmails = ({
  emails,
  anchor
}: {
  emails?: EmailData[];
  anchor?: RefObject<HTMLDivElement | null>;
}) => {
  const isMobile = useIsMobile(1024);

  return (
    <VStack data-testid="emails-container">
      <HStack
        align="center"
        className="ms-2"
      >
        <Mail size={18} />
        <h2>Emails</h2>
      </HStack>
      <Card align="left">
        <CardHeader>
          <VStack
            justify="space-evenly"
            height="100%"
            scrollY
            className="overflow-x-hidden"
          >
            {emails?.map((email) => (
              <Popover key={email.id}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    size="block"
                    className="min-w-0 whitespace-normal"
                    data-testid="email-item"
                  >
                    <VStack
                      gap={2}
                      align="start"
                      grow
                      className="min-w-0 max-w-full wrap-anywhere"
                    >
                      <span className="max-w-full text-left wrap-anywhere">{email.subject}</span>
                      <small className="text-left wrap-anywhere">
                        {email.sentBy ?? "Unknown sender"} · {formatEmailDate(email.sentDate)}
                      </small>
                    </VStack>
                  </Button>
                </PopoverTrigger>
                {/* Anchor every email popover to the whole sidebar instead of the clicked row. */}
                {!isMobile && (
                  <PopoverAnchor
                    virtualRef={anchor}
                    className="hidden"
                  />
                )}
                <PopoverContent
                  side={isMobile ? "bottom" : "left"}
                  collisionPadding={16}
                  className="w-[min(32rem,calc(100vw-2rem))] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto overflow-x-hidden"
                  data-testid="email-popover"
                >
                  <EmailPreview email={email} />
                </PopoverContent>
              </Popover>
            ))}
            {(!emails || emails.length === 0) && (
              <HStack justify="center">
                <small data-testid="no-emails-message">No emails involve this registration.</small>
              </HStack>
            )}
          </VStack>
        </CardHeader>
      </Card>
    </VStack>
  );
};

export { RegistrationEmails };
