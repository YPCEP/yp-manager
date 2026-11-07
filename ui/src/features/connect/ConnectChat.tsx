import { Chat } from "@/components/ui-custom/ai/Chat";
import { VStack } from "@/components/ui-custom/Flex";
import { TopbarContext } from "@/features/navbar/Topbar";
import Image from "next/image";
import { useContext, useEffect } from "react";

const PlaceholderHeader = () => (
  <VStack
    align="center"
    className="mx-auto w-fit"
  >
    <Image
      src="/assets/images/YPCEP_LOGO.png"
      alt="YP Manager Logo"
      width={64}
      height={64}
      priority
    />
    <span className="text-2xl font-med text-center">What are you looking for?</span>
    <span>Discover coaches and mentors to guide you in the program.</span>
  </VStack>
);

const ConnectChat = () => {
  const topbar = useContext(TopbarContext);

  useEffect(() => {
    topbar.setPaths([{ name: "Connect", url: "/connect" }, { name: "Chat" }]);
  }, []);

  return (
    <div className="main-content">
      <VStack
        gap={16}
        scrollY
        grow
      >
        <Chat
          chatType="connect"
          placeholderPrompt="I'm looking for a mentor who..."
          placeholderHeader={<PlaceholderHeader />}
        />
      </VStack>
    </div>
  );
};

export { ConnectChat };
