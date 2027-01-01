import { HStack, VStack } from "@/components/ui-custom/Flex";
import { Skeleton } from "@/components/ui-custom/skeleton/Skeleton";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { RegistrationData } from "@/lib/graphql/schema";
import { getEmailLink, getFullName } from "@/lib/registrations";

const capitalizeFirstLetter = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

const Vitals = ({ registration }: { registration?: RegistrationData }) => {
  const status = registration?.status || "Unknown";
  const statusCapitalized = capitalizeFirstLetter(status);
  const statusVariant = status == "active" ? "success" : status == "underway" ? "warning" : "outline";

  return (
    <>
      <Card align="left">
        <Skeleton
          deps={[registration]}
          height={128}
          margin={12}
        >
          <VStack
            className="text-sm m-2 mx-6"
            align="center"
          >
            <small>
              <b>{getFullName(registration)}</b>
            </small>
            <HStack
              grow
              gap={32}
              align="center"
              className="border-t pt-2"
            >
              <VStack gap={4}>
                <b>Registered</b>
                <b>Region</b>
                <b>Industry</b>
                <b>Email</b>
              </VStack>
              <VStack gap={4}>
                <HStack justify="space-between">
                  <div>{registration && new Date(registration?.date).toLocaleDateString()}</div>
                  <Badge variant={statusVariant}>{statusCapitalized}</Badge>
                </HStack>
                <span>{registration?.groups.at(0)?.name || "None"}</span>
                <span>{registration?.data["Industry"] || "Unknown"}</span>
                <a
                  href={getEmailLink(registration)}
                  className="text-accent link"
                >
                  {registration?.data["Email"] || "Unknown"}
                </a>
              </VStack>
            </HStack>
          </VStack>
        </Skeleton>
      </Card>
    </>
  );
};

export { Vitals };
