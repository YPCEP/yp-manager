import { HStack, VStack } from "@/components/ui-custom/Flex";
import { UserGlobalSearchList } from "@/components/utils/UserTableList";
import { ConnectionRequests, Matches } from "@/features/connect/ConnectDashboardShared";
import { TopbarContext } from "@/features/navbar/Topbar";
import { useContext, useEffect } from "react";

const ConnectDashboardParent = () => {
  const topbar = useContext(TopbarContext);

  useEffect(() => {
    topbar.setPaths([{ name: "Connect", url: "/connect" }]);
  }, []);

  return (
    <>
      <HStack
        gap={0}
        scrollY
        grow
      >
        <div className="main-content">
          <VStack
            gap={16}
            grow
          >
            <VStack>
              <h1 className="text-2xl font-bold text-accent-dark">Connect</h1>
              <p className="text-muted-foreground">
                Find Young Professionals to mentor and guide within the YPCEP network.
              </p>
            </VStack>
            <UserGlobalSearchList />
            <HStack
              align="start"
              gap={32}
              className="w-full"
            >
              <Matches />
            </HStack>
          </VStack>
        </div>

        <div className="hidden lg:block">
          <ConnectionRequests />
        </div>
      </HStack>
    </>
  );
};

export { ConnectDashboardParent };
