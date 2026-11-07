import { HStack, VStack } from "@/components/ui-custom/Flex";
import { TopbarContext } from "@/features/navbar/Topbar";

import { Chat } from "@/components/ui-custom/ai/Chat";
import { Skeleton } from "@/components/ui-custom/skeleton/Skeleton";
import { AssistantRegistrationQueryDocument } from "@/graphql";
import { getTask } from "@/lib/api/ai";
import { execQuery } from "@/lib/graphql/client";
import { RegistrationData } from "@/lib/graphql/schema";
import { useSearchParamsSetter } from "@/lib/hooks";
import { getFullName } from "@/lib/registrations";
import { Stars } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useContext, useEffect, useState } from "react";
import { toast } from "react-toastify";

const PlaceholderHeader = () => (
  <VStack
    className="text-center"
    align="center"
    gap={16}
  >
    <HStack
      align="center"
      className="text-accent-dark"
    >
      <Stars size={32} />
      <h1 className="text-4xl font-medium">Assistant</h1>
    </HStack>
    <small>I can help you match people, find registrations, answer questions, and more.</small>
  </VStack>
);

const suggestions = {
  "Match Unassigned": "Search for all the unassigned registrations, and find matches for the 3 newest entries.",
  "Answer Question": "How do I create an activity?",
  "Complete Task": "Help me complete my newest task."
};

const Assistant = () => {
  const topbar = useContext(TopbarContext);
  const params = useSearchParams();
  const paramSetter = useSearchParamsSetter();
  const [initialContent, setInitialContent] = useState<string | undefined>();
  const [autoSubmit, setAutoSubmit] = useState<boolean>(false);

  useEffect(() => {
    topbar.setPaths([{ name: "Assistant" }]);
  }, []);

  const handleTask = async (task_id: string) => {
    const task = await getTask(task_id);
    if (!task) {
      toast.error("Failed to get task details.");
      return;
    }
    const task_name = task.name;
    setInitialContent(`Help me complete my task with ID: ${task_id} (${task_name})`);
    setAutoSubmit(true);

    paramSetter({ taskId: undefined });
  };

  const handleMatch = async (matchRegId: string) => {
    const registration = (await execQuery(AssistantRegistrationQueryDocument, { matchRegId }))
      ?.registration as RegistrationData;
    if (!registration) {
      toast.error("Failed to get registration details for matching.");
      return;
    }

    const name = getFullName(registration);
    setInitialContent(`Find matches for '${name}' (ID ${matchRegId})`);
    setAutoSubmit(true);

    paramSetter({ matchRegId: undefined });
  };

  useEffect(() => {
    const taskId = params.get("taskId");
    if (taskId) {
      handleTask(taskId);
      return;
    }

    const matchRegId = params.get("matchRegId");
    if (matchRegId) {
      handleMatch(matchRegId);
      return;
    }

    // Set to blank string so that the skeleton loads.
    setInitialContent("");
  }, [params]);

  // If we don't even have params, don't load the skeleton in the first place.
  const hasInitialContent = !!params.get("matchRegId") || !!params.get("taskId");

  return (
    <>
      <div className="main-content">
        <VStack
          grow
          scrollY
        >
          <Skeleton
            grow
            deps={[!hasInitialContent || initialContent !== undefined]}
          >
            <Chat
              chatType="general"
              placeholderHeader={<PlaceholderHeader />}
              placeholderPrompt="Type someone's name, or ask a question..."
              suggestions={suggestions}
              initialPrompt={initialContent}
              autoSubmit={autoSubmit}
            />
          </Skeleton>
        </VStack>
      </div>
    </>
  );
};

export { Assistant };
