import { HStack, VStack } from "@/components/ui-custom/Flex";
import { Skeleton } from "@/components/ui-custom/skeleton/Skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Separator } from "@/components/ui/separator";
import { TopbarContext } from "@/features/navbar/Topbar";
import { AdminChatDetail, AdminChatMessage, adminGetChat, AdminToolEvent } from "@/lib/api/ai";
import { ChevronsUpDown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import Markdown from "react-markdown";

const formatDate = (value?: string) => (value ? new Date(value).toLocaleString() : "-");

/**
Provider to store an "expand all" override that keeps all collapsible sections open.
 */
interface ExpandAllData {
  expandAll: boolean;
  setExpandAll: (expandAll: boolean) => void;
}
const ExpandAllContext = createContext<ExpandAllData>({
  expandAll: false,
  setExpandAll: () => undefined
});
const ExpandAllProvider = ({ children }: { children: ReactNode }) => {
  const [expandAll, setExpandAll] = useState<boolean>(false);

  const value = {
    expandAll: expandAll,
    setExpandAll: setExpandAll
  };

  return <ExpandAllContext value={value}>{children}</ExpandAllContext>;
};

/**
A collapsible section that animates its height with motion.
Radix owns the open state and accessibility, while motion animates the
height so the content can have an unknown, auto-sized height.
 */
const AnimatedCollapsible = ({
  children,
  defaultOpen = false,
  trigger = "Expand"
}: {
  children: ReactNode;
  defaultOpen?: boolean;
  trigger?: string | ReactNode;
}) => {
  const [baseOpen, setBaseOpen] = useState(defaultOpen);
  const { expandAll, setExpandAll } = useContext(ExpandAllContext);
  const open = baseOpen || expandAll;

  const handleOpenChange = (open: boolean) => {
    if (expandAll) {
      setExpandAll(false);
    }

    setBaseOpen(open);
  };

  return (
    <Collapsible
      open={open}
      onOpenChange={handleOpenChange}
      className="border-border border rounded-sm"
    >
      <CollapsibleTrigger asChild>
        <Button
          size="compact"
          variant="invisible"
          className="p-2 text-gray hover:text-foreground/90 w-full justify-start"
        >
          <HStack>
            <ChevronsUpDown size={18} />
            {trigger}
          </HStack>
        </Button>
      </CollapsibleTrigger>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            style={{ overflow: "hidden" }}
          >
            <CollapsibleContent forceMount>{children}</CollapsibleContent>
          </motion.div>
        )}
      </AnimatePresence>
    </Collapsible>
  );
};

/** Render an arbitrary debug value as readable JSON. */
const DebugValue = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null) {
    return <small>None</small>;
  }

  let text: string;
  if (typeof value === "string") {
    text = value;
  } else {
    try {
      text = JSON.stringify(value, null, 2);
    } catch {
      text = String(value);
    }
  }

  return (
    <pre
      style={{
        margin: 0,
        whiteSpace: "pre-wrap",
        wordBreak: "break-word",
        fontFamily: "monospace",
        fontSize: 12,
        paddingLeft: "16px"
      }}
    >
      {text}
    </pre>
  );
};

const ToolCallDebug = ({ call, result }: { call: AdminToolEvent; result?: AdminToolEvent }) => {
  return (
    <VStack
      gap={4}
      style={{
        border: "1px solid var(--border)",
        borderRadius: "calc(var(--radius) - 2px)",
        padding: 8
      }}
    >
      <HStack
        align="center"
        justify="space-between"
        wrap
      >
        <HStack
          align="center"
          gap={6}
        >
          {result?.outcome && (
            <Badge variant={result.outcome == "success" ? "success" : "warning"}>{result.outcome}</Badge>
          )}
          <Badge variant={call.is_public ? "default" : "outline"}>{call.is_public ? "public" : "internal"}</Badge>
          <small className="text-purple-700">{call.tool_name}</small>
        </HStack>
        <small>{call.tool_call_id}</small>
      </HStack>

      <small>Arguments</small>
      <DebugValue value={call.args} />

      <Separator />

      <AnimatedCollapsible trigger="Result">
        {result ? <DebugValue value={result.content} /> : <small>No return recorded.</small>}
        {result?.retry != null && (
          <>
            <small>Retry</small>
            <DebugValue value={result.retry} />
          </>
        )}
        {result?.timestamp && <small>Returned {formatDate(result.timestamp)}</small>}
      </AnimatedCollapsible>
    </VStack>
  );
};

const ToolReturnDebug = ({ event }: { event: AdminToolEvent }) => (
  <VStack
    gap={4}
    style={{
      border: "1px solid var(--border)",
      borderRadius: "calc(var(--radius) - 2px)",
      padding: 8
    }}
  >
    <HStack
      align="center"
      justify="space-between"
      wrap
    >
      <HStack
        align="center"
        gap={6}
      >
        <span>{event.tool_name}</span>
        <Badge variant={event.is_public ? "default" : "outline"}>{event.is_public ? "public" : "internal"}</Badge>
        {event.outcome && <Badge variant="outline">{event.outcome}</Badge>}
      </HStack>
      <small>{event.tool_call_id}</small>
    </HStack>
    <small>Result</small>
    <DebugValue value={event.content} />
    {event.timestamp && <small>Returned {formatDate(event.timestamp)}</small>}
  </VStack>
);

const MessageCard = ({
  message,
  returnsById,
  callIds
}: {
  message: AdminChatMessage;
  returnsById: Map<string, AdminToolEvent>;
  callIds: Set<string>;
}) => {
  const calls = (message.tool_events ?? []).filter((event) => event.event === "tool_call");
  // Returns normally pair with a call shown on the matching call card.
  // A return without a call is shown on its own so no debug data is lost.
  const orphanReturns = (message.tool_events ?? []).filter(
    (event) => event.event === "tool_return" && (!event.tool_call_id || !callIds.has(event.tool_call_id))
  );

  return (
    <Card align="left">
      <CardHeader className="bg-accent-dark/5">
        <HStack
          align="center"
          justify="space-between"
          wrap
        >
          <VStack>
            <HStack align="center">
              <Badge
                variant={message.role === "system" ? "destructive" : message.role === "user" ? "secondary" : "default"}
              >
                {message.role}
              </Badge>
              <small>
                <b>{message.kind}</b>
                {message.finish_reason && <span> / {message.finish_reason}</span>}
              </small>
            </HStack>
            <HStack>
              {message.model_name && <small>{message.model_name}</small>}
              {message.provider_name && <small>{message.provider_name}</small>}
            </HStack>
          </VStack>
          <small>{formatDate(message.timestamp)}</small>
        </HStack>
      </CardHeader>
      <CardContent>
        <VStack gap={8}>
          {message.system_prompts && message.system_prompts.length > 0 && (
            <VStack gap={8}>
              {message.system_prompts.map((prompt) => (
                <AnimatedCollapsible
                  key={prompt.id}
                  trigger={
                    <HStack
                      align="center"
                      justify="space-between"
                      wrap
                    >
                      <HStack
                        align="center"
                        gap={6}
                      >
                        <Badge variant="warning">System Prompt</Badge>
                        {prompt.context_id && <small>{prompt.context_id}</small>}
                      </HStack>
                      <small>{prompt.id ?? (prompt.timestamp ? formatDate(prompt.timestamp) : "")}</small>
                    </HStack>
                  }
                >
                  <DebugValue value={prompt.content} />
                  {prompt.metadata != null && (
                    <>
                      <small>Metadata</small>
                      <DebugValue value={prompt.metadata} />
                    </>
                  )}
                </AnimatedCollapsible>
              ))}
            </VStack>
          )}
          {message.content && (
            <AnimatedCollapsible
              trigger="Contents"
              defaultOpen={true}
            >
              <div className="markdown-container p-2 ps-4">
                <Markdown>{message.content}</Markdown>
              </div>
            </AnimatedCollapsible>
          )}
          {message.context != null && (
            <VStack gap={2}>
              <small>Context</small>
              <DebugValue value={message.context} />
            </VStack>
          )}
          {calls.length > 0 && (
            <VStack gap={8}>
              <small>Tool calls ({calls.length})</small>
              {calls.map((call, index) => (
                <ToolCallDebug
                  key={call.tool_call_id ?? index}
                  call={call}
                  result={call.tool_call_id ? returnsById.get(call.tool_call_id) : undefined}
                />
              ))}
            </VStack>
          )}
          {orphanReturns.length > 0 && (
            <VStack gap={8}>
              <small>Unmatched tool returns ({orphanReturns.length})</small>
              {orphanReturns.map((event, index) => (
                <ToolReturnDebug
                  key={event.tool_call_id ?? index}
                  event={event}
                />
              ))}
            </VStack>
          )}
          {message.usage && (
            <AnimatedCollapsible
              trigger="Usage info"
              defaultOpen={false}
            >
              <DebugValue value={message.usage} />
            </AnimatedCollapsible>
          )}
        </VStack>
      </CardContent>
    </Card>
  );
};

const ConversationHeader = ({ chat }: { chat: AdminChatDetail }) => {
  const { expandAll, setExpandAll } = useContext(ExpandAllContext);

  return (
    <div>
      <Card align="left">
        <CardHeader>
          <HStack justify="space-between">
            <HStack
              align="center"
              wrap
            >
              <Button
                variant="outline"
                size="fit"
              >
                <Link
                  href={`/manage/registrations/view/${chat.registration_id}`}
                  target="_blank"
                >
                  <h2>{chat.user_name}</h2>
                  {chat.user_email && <small>{chat.user_email}</small>}
                </Link>
              </Button>
              <VStack scrollY>
                <HStack wrap>
                  <Badge variant="default">{chat.message_count} messages</Badge>
                  <Badge variant="outline">{chat.tool_call_count} tool calls</Badge>
                  <Badge variant="outline">{chat.type}</Badge>
                </HStack>
                <HStack wrap>
                  <small>
                    <b>Started</b> {formatDate(chat.created_date)}
                  </small>
                  <small>
                    <b>Chat ID</b>: {chat.id}
                  </small>
                </HStack>
              </VStack>
            </HStack>
            <Button
              size="sm"
              variant="invisible"
              onClick={() => setExpandAll(!expandAll)}
            >
              {expandAll ? "Collapse" : "Expand"} All
            </Button>
          </HStack>
        </CardHeader>
      </Card>
    </div>
  );
};

const AIConversationDetail = ({ id }: { id: string }) => {
  const topbar = useContext(TopbarContext);
  const [chat, setChat] = useState<AdminChatDetail | undefined>();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const syncData = async () => {
      setLoading(true);
      const result = await adminGetChat(id);
      setChat(result);
      setLoading(false);
    };

    syncData();
  }, [id]);

  useEffect(() => {
    if (!chat) {
      return;
    }
    topbar.setPaths([
      { name: "Admin", url: "/admin" },
      { name: "AI Conversations", url: "/admin/conversations" },
      { name: chat.user_name }
    ]);
  }, [chat]);

  return (
    <ExpandAllProvider>
      <div className="main-content">
        {chat && (
          <VStack
            grow
            scrollY
          >
            <ConversationHeader chat={chat} />
            <VStack scrollY>
              <Skeleton deps={[!loading]}>
                <ConversationMessages chat={chat} />
              </Skeleton>
            </VStack>
          </VStack>
        )}
      </div>
    </ExpandAllProvider>
  );
};

const ConversationMessages = ({ chat }: { chat: AdminChatDetail }) => {
  const returnsById = new Map<string, AdminToolEvent>();
  const callIds = new Set<string>();

  for (const message of chat.messages) {
    for (const event of message.tool_events ?? []) {
      if (event.event === "tool_call" && event.tool_call_id) {
        callIds.add(event.tool_call_id);
      }
      if (event.event === "tool_return" && event.tool_call_id) {
        returnsById.set(event.tool_call_id, event);
      }
    }
  }

  return (
    <VStack
      gap={12}
      scrollY
    >
      {chat.messages.map((message) => (
        <MessageCard
          key={message.id}
          message={message}
          returnsById={returnsById}
          callIds={callIds}
        />
      ))}
    </VStack>
  );
};

export { AIConversationDetail };
