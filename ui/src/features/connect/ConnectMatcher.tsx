import { VStack } from "@/components/ui-custom/Flex";
import { Matches } from "@/features/connect/ConnectDashboardShared";
import { TopbarContext } from "@/features/navbar/Topbar";
import { useContext, useEffect } from "react";

const ConnectMatcher = () => {
  const topbar = useContext(TopbarContext);

  useEffect(() => {
    topbar.setPaths([{ name: "Connect", url: "/connect" }, { name: "Matcher" }]);
  }, []);

  return (
    <div className="main-content">
      <VStack
        gap={32}
        scrollY
        grow
      >
        <VStack>
          <h1 className="text-2xl font-bold text-accent-dark">Matcher</h1>
          <p className="text-muted-foreground">Discover coaches and mentors to guide you in the program.</p>
        </VStack>
        <Matches />
      </VStack>
    </div>
  );
};

export { ConnectMatcher };
