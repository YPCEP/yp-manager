import { HStack, VStack } from "@/components/ui-custom/Flex";
import { KVTableList } from "@/components/ui-custom/table/KVTableList";
import { TopbarContext } from "@/features/navbar/Topbar";
import { MatchComparisonRegistrationsDocument } from "@/graphql";
import { execQuery } from "@/lib/graphql/client";
import { RegistrationData } from "@/lib/graphql/schema";
import { UserContext } from "@/lib/providers/UserProvider";
import { getFullName } from "@/lib/registrations";
import { SquareArrowOutUpRight } from "lucide-react";
import Link from "next/link";
import { useContext, useEffect, useState } from "react";

const MatchCompare = ({ targetId, candidateId }: { targetId: string; candidateId: string }) => {
  const self = useContext(UserContext).self;
  const topbar = useContext(TopbarContext);

  const [targetData, setTargetData] = useState<RegistrationData | undefined>();
  const [candidateData, setCandidateData] = useState<RegistrationData | undefined>();

  const syncData = async () => {
    if (!self) {
      return;
    }

    const targetResult = await execQuery(MatchComparisonRegistrationsDocument, { id: targetId });
    setTargetData(targetResult?.registration as RegistrationData | undefined);

    const candidateResult = await execQuery(MatchComparisonRegistrationsDocument, { id: candidateId });
    setCandidateData(candidateResult?.registration as RegistrationData | undefined);
  };

  useEffect(() => {
    if (!targetId || !candidateId) {
      return;
    }
    syncData();
  }, [targetId, candidateId, self]);

  useEffect(() => {
    if (!targetData || !candidateData) {
      return;
    }

    const targetName = getFullName(targetData);
    const candidateName = getFullName(candidateData);

    topbar.setPaths([
      {
        name: "Assistant",
        url: "/assistant"
      },
      {
        name: `${targetName} / ${candidateName}`
      }
    ]);
  }, [targetData, candidateData]);

  return (
    <>
      <div className="main-content">
        <HStack
          height="100%"
          gap={16}
          justify="center"
        >
          <VStack width="50%">
            <VStack
              gap={0}
              className="max-h-full bg-background-solid rounded-lg"
            >
              <VStack
                width="100%"
                gap={0}
                className="rounded-t-2xl bg-accent-dark p-2 text-large text-white text-center relative"
              >
                <span>{getFullName(targetData)}</span>
                <span className="text-sm">
                  {targetData?.role.name} / {targetData?.groups.at(0)?.name || "Unknown"}
                </span>
                <HStack
                  justify="center"
                  className="absolute right-0 p-2"
                >
                  <Link href={`/manage/registrations/view/${targetData?.id}`}>
                    <SquareArrowOutUpRight
                      size={16}
                      className="text-white"
                    />
                  </Link>
                </HStack>
              </VStack>
              <KVTableList
                data={targetData?.data}
                editable={false}
                hideHeader
              />
            </VStack>
          </VStack>
          <VStack width="50%">
            <VStack
              gap={0}
              className="max-h-full bg-background-solid rounded-lg"
            >
              <VStack
                width="100%"
                gap={0}
                className="rounded-t-2xl bg-accent p-2 text-large text-white text-center relative"
              >
                <span>{getFullName(candidateData)}</span>
                <span className="text-sm">
                  {candidateData?.role.name} / {candidateData?.groups.at(0)?.name || "Unknown"}
                </span>
                <HStack
                  justify="center"
                  className="absolute right-0 p-2"
                >
                  <Link href={`/manage/registrations/view/${candidateData?.id}`}>
                    <SquareArrowOutUpRight
                      size={16}
                      className="text-white"
                    />
                  </Link>
                </HStack>
              </VStack>
              <KVTableList
                data={candidateData?.data}
                editable={false}
                hideHeader
              />
            </VStack>
          </VStack>
        </HStack>
      </div>
    </>
  );
};

export { MatchCompare };
