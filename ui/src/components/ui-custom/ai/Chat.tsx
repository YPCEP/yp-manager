import { Conversation, ConversationContent } from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { HStack, VStack } from "@/components/ui-custom/Flex";
import { Modal } from "@/components/ui-custom/modal/Modal";
import { Skeleton } from "@/components/ui-custom/skeleton/Skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from "@/components/ui/input-group";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import {
  AIChat,
  AIContext,
  AIEvent,
  AIMessage,
  AIToolCallEvent,
  ChatSummary,
  ChatType,
  MatchToolResult,
  getChat,
  listChats,
  streamChat
} from "@/lib/api/ai";
import { RegistrationNameSearchModel, searchRegistrationByName } from "@/lib/api/search";
import { useDevice, useSearchParamsSetter } from "@/lib/hooks";
import { applyMention, getMentionQuery } from "@/lib/mentions";
import {
  ArrowUpIcon,
  BookOpenText,
  History,
  MessageCircle,
  PlusCircle,
  TriangleAlert,
  Undo2,
  User,
  X
} from "lucide-react";
import { nanoid } from "nanoid";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChangeEvent, Fragment, KeyboardEvent, ReactElement, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";

const ChatHistoryContent = ({
  chatId,
  chats,
  loadCallback
}: {
  chatId?: string;
  chats?: AIChat[];
  loadCallback: (id?: string) => void;
}) => (
  <VStack
    grow
    scrollY
  >
    <HStack
      justify="space-between"
      className="px-4"
    >
      <HStack
        align="center"
        className="font-medium text-foreground/80"
      >
        <History size={20} />
        <span>History</span>
      </HStack>
      <Button
        size="sm"
        onClick={() => loadCallback(undefined)}
      >
        <HStack align="center">
          <PlusCircle size={18} />
          <span>New Chat</span>
        </HStack>
      </Button>
    </HStack>
    <VStack
      grow
      scrollY
    >
      <Skeleton
        grow
        deps={[chats]}
        height="100%"
      >
        <VStack scrollY>
          {chats?.map((chat: AIChat) => {
            const timeSince = new Date().getTime() - chat.date.getTime();
            const msToDay = 1000 * 60 * 60 * 24;
            const daysSince = timeSince / msToDay;

            let chatDate = Math.floor(daysSince) + "d";
            if (daysSince < 1) {
              chatDate = chat.date.toLocaleTimeString("en-US", { hour: "numeric", minute: "numeric" });
            }

            return (
              <Button
                key={chat.id}
                variant={chat.id === chatId ? "outlineTransparent" : "invisible"}
                size="fill"
                onClick={() => loadCallback(chat.id)}
              >
                <HStack
                  grow
                  align="center"
                  justify="space-between"
                  className="min-w-0"
                >
                  <HStack
                    align="center"
                    justify="left"
                    grow
                    className="min-w-0"
                  >
                    <MessageCircle
                      size={12}
                      className="text-muted-foreground shrink-0"
                    />
                    <small className="text-left truncate min-w-0">{chat.name}</small>
                  </HStack>
                  <small className="text-muted-foreground shrink-0">{chatDate}</small>
                </HStack>
              </Button>
            );
          })}
        </VStack>
      </Skeleton>
    </VStack>
  </VStack>
);

const ChatHistory = ({
  chatId,
  chats,
  loadCallback
}: {
  chatId?: string;
  chats?: AIChat[];
  loadCallback: (id?: string) => void;
}) => (
  <HStack className="hidden md:flex">
    <Separator orientation="vertical" />
    <VStack
      className="w-60 xl:w-72"
      scrollY
    >
      <ChatHistoryContent
        chatId={chatId}
        chats={chats}
        loadCallback={loadCallback}
      />
    </VStack>
  </HStack>
);

const Chat = ({
  chatType,
  showHistory = true,
  placeholderPrompt = "Ask anything...",
  placeholderHeader,
  initialPrompt,
  autoSubmit,
  disclaimer = "AI can make mistakes. Double check its responses.",
  onResponseComplete,
  suggestions,
  contextData,
  onAddContextClick
}: {
  chatType: ChatType;
  showHistory?: boolean;
  placeholderPrompt?: string;
  placeholderHeader?: ReactElement;
  initialPrompt?: string;
  autoSubmit?: boolean;
  disclaimer?: string;
  onResponseComplete?: () => void;
  suggestions?: Record<string, string>;
  contextData?: AIContext[];
  onAddContextClick?: () => void;
}) => {
  const isMobile = useDevice().mobile;
  const params = useSearchParams();
  const paramsSetter = useSearchParamsSetter();

  const [isMobileHistoryOpen, setIsMobileHistoryOpen] = useState(false);
  const [userContent, setUserContent] = useState<string>(initialPrompt || "");
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [chatId, setChatId] = useState<string | undefined>();
  const [chats, setChats] = useState<AIChat[] | undefined>();
  const [hasAutoSubmitted, setHasAutoSubmitted] = useState<boolean>(false);

  const [searchQuery, setSearchQuery] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<RegistrationNameSearchModel[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // The stream in progress, so a new message can supersede it and unmounting can cancel it.
  const streamAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => streamAbortRef.current?.abort();
  }, []);

  useEffect(() => {
    if (searchQuery !== null) {
      const delay = setTimeout(async () => {
        const results = await searchRegistrationByName(searchQuery, 5);
        setSearchResults(results);
      }, 200);
      return () => clearTimeout(delay);
    } else {
      setSearchResults([]);
    }
  }, [searchQuery]);

  const syncChats = async () => {
    const newChats = await listChats(chatType);

    const newChatsConverted = newChats.map((chat: ChatSummary) => ({
      id: chat.id,
      name: chat.name,
      date: new Date(chat.date)
    }));

    setChats(newChatsConverted);
  };

  useEffect(() => {
    if (!showHistory) {
      return;
    }
    syncChats();
  }, [showHistory]);

  // Set pre-filled prompt.
  useEffect(() => {
    if (initialPrompt === undefined || hasAutoSubmitted) {
      return;
    }
    setUserContent(initialPrompt);
    if (initialPrompt && autoSubmit) {
      handleSubmit(initialPrompt);
      setHasAutoSubmitted(true);
    }
  }, [initialPrompt, autoSubmit]);

  // Load a chat by ID and update state.
  // If ID is undefined, it clears messages (used when creating a new chat).
  const loadChat = async (id?: string) => {
    paramsSetter({ id: id });
    setChatId(id);

    // No chat ID will show the new chat prompt.
    if (!id) {
      setMessages([]);
      return;
    }

    const messages = await getChat(id, chatType);
    setMessages(messages);
  };

  // Resume state from query param.
  useEffect(() => {
    const chatId = params.get("id");
    if (chatId) {
      loadChat(chatId);
    }
  }, []);

  const handleSubmit = async (overrideContent?: string) => {
    const activeContent = overrideContent || userContent;
    if (activeContent == "") {
      toast.error("You must enter a message");
      return;
    }

    const userMessage: AIMessage = {
      id: nanoid(),
      role: "user",
      content: activeContent,
      context: contextData
    };
    const prevMessages = [...messages, userMessage];

    let modelContent = "";
    let toolEvents: AIEvent[] = [];
    const responseId = nanoid();
    const callback = (id: string, text: string, eventData?: AIEvent) => {
      // Update new ID when it comes through.
      if (id) {
        setChatId(id);
        paramsSetter({ id: id });
      }

      modelContent += text;

      if (eventData) {
        toolEvents = [...toolEvents, eventData];
      }

      const respMessage: AIMessage = {
        id: responseId,
        role: "model",
        content: modelContent,
        tool_events: toolEvents
      };

      const newMessages = [...prevMessages, respMessage];
      setMessages(newMessages);
    };

    // Abort the stream of any superseded message.
    streamAbortRef.current?.abort();
    const streamAbort = new AbortController();
    streamAbortRef.current = streamAbort;

    // A new chat is only persisted by the server once its first response succeeds.
    const startedNewChat = !chatId;

    setMessages(prevMessages);
    setIsLoading(true);
    setUserContent("");
    try {
      await streamChat(chatId, activeContent, callback, chatType, contextData, streamAbort.signal);
      await syncChats();
    } catch (error) {
      // Aborting a superseded stream is intentional, so its cancellation error is ignored.
      const isAbort = error instanceof DOMException && error.name === "AbortError";
      if (!isAbort) {
        // A failed first message never persists a chat, so drop the ID the server streamed.
        if (startedNewChat) {
          setChatId(undefined);
          paramsSetter({ id: undefined });
        }
        toast.error("Could not send the message. Please try again.");
      }
    } finally {
      // Only wrap up if this stream is still the active one.
      if (streamAbortRef.current === streamAbort) {
        streamAbortRef.current = null;

        // Always stop loading, even if the stream request failed.
        setIsLoading(false);
        onResponseComplete?.();
      }
    }
  };

  const handleKeyDown = async (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.shiftKey) {
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      await handleSubmit();
    }
  };

  const handleContentChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setUserContent(value);
    setSearchQuery(getMentionQuery(value, e.target.selectionStart ?? 0));
  };

  const handleSelectName = (name: string) => {
    const textarea = textareaRef.current;
    const cursorPosition = textarea?.selectionStart ?? userContent.length;

    const mention = applyMention(userContent, cursorPosition, name);
    if (!mention) {
      return;
    }

    setUserContent(mention.text);
    setSearchQuery(null);

    setTimeout(() => {
      if (textarea) {
        textarea.focus();
        textarea.setSelectionRange(mention.cursor, mention.cursor);
      }
    }, 0);
  };

  const isEmpty = messages?.length === 0;
  const hasIDParam = params.get("id") !== null;

  const handleMobileLoadChat = (id?: string) => {
    setIsMobileHistoryOpen(false);
    loadChat(id);
  };

  return (
    <>
      {isMobile && showHistory && (
        <Modal
          allowClose={false}
          open={isMobileHistoryOpen}
          onClose={() => setIsMobileHistoryOpen(false)}
        >
          {isMobileHistoryOpen && (
            <VStack scrollY>
              <Button
                onClick={() => setIsMobileHistoryOpen(false)}
                variant="invisible"
              >
                <HStack align="center">
                  Return to Chat
                  <Undo2 size={18} />
                </HStack>
              </Button>
              <VStack
                align="center"
                justify="center"
                scrollY
              >
                <VStack
                  className="max-w-80"
                  scrollY
                >
                  <ChatHistoryContent
                    chatId={chatId}
                    chats={chats}
                    loadCallback={handleMobileLoadChat}
                  />
                </VStack>
              </VStack>
            </VStack>
          )}
        </Modal>
      )}
      <HStack
        gap={32}
        grow
        scrollY
        justify="space-between"
      >
        <VStack
          grow
          gap={16}
          justify="center"
          align="center"
        >
          <VStack
            grow
            scrollY
            justify="center"
            align="center"
            className="w-full max-w-180"
          >
            {isMobile && showHistory && !isEmpty && (
              <HStack
                className="w-full"
                justify="end"
              >
                <Button
                  variant="outline"
                  className="text-foreground/80"
                  onClick={() => setIsMobileHistoryOpen(true)}
                >
                  <HStack align="center">
                    <History size={20} />
                    <span className="text-md">History</span>
                  </HStack>
                </Button>
                <Button onClick={() => loadChat(undefined)}>
                  <HStack align="center">
                    <PlusCircle size={20} />
                  </HStack>
                </Button>
              </HStack>
            )}
            {isEmpty && !hasIDParam && placeholderHeader}
            {isEmpty && hasIDParam && (
              <Skeleton
                grow
                height="100%"
                deps={[!isEmpty]}
              />
            )}
            {!isEmpty && (
              <Conversation className="w-full">
                <ConversationContent>
                  {messages?.map((message) => (
                    <Fragment key={message.id}>
                      {message.tool_events
                        ?.filter((event: AIEvent) => event.event == "tool_call")
                        .map((event: AIEvent, eventIdx: number) => {
                          event = event as AIToolCallEvent;

                          if (event.tool_name != "display_matches") {
                            return null;
                          }

                          const matchResults = event.args.match_data as MatchToolResult[];
                          if (matchResults.length === 0) {
                            return null;
                          }
                          return (
                            <VStack
                              key={`te_${eventIdx}`}
                              gap={16}
                            >
                              {matchResults.map((match: MatchToolResult) => (
                                <Card
                                  key={match.candidate_id}
                                  align="left"
                                  className="max-w-200"
                                >
                                  <CardContent>
                                    <HStack
                                      justify="space-between"
                                      align="center"
                                      className="my-2"
                                    >
                                      <small className="uppercase text-accent-dark">
                                        <b>{match.candidate_role} Match:</b> {match.candidate_name}
                                      </small>
                                      <HStack align="center">
                                        <Badge variant={match.score >= 8 ? "default" : "outline"}>
                                          Score: {match.score}
                                        </Badge>
                                      </HStack>
                                    </HStack>
                                    {match.industry_alignment && (
                                      <div>
                                        <b>Industry Overlap</b>
                                        <p>
                                          <small>{match.industry_alignment}</small>
                                        </p>
                                      </div>
                                    )}
                                    {match.goals_alignment && (
                                      <div>
                                        <b>Goal Alignment</b>
                                        <p>
                                          <small>{match.goals_alignment}</small>
                                        </p>
                                      </div>
                                    )}
                                    {match.overall_fit && (
                                      <div>
                                        <b>Overall Fit</b>
                                        <p>
                                          <small>{match.overall_fit}</small>
                                        </p>
                                      </div>
                                    )}
                                    <small className="text-muted-foreground">{match.reason}</small>
                                    <div className="mt-2">
                                      <Button
                                        asChild
                                        size="sm"
                                        variant="outline"
                                      >
                                        <Link href={`/assistant/match/${event.args.target_id}/${match.candidate_id}`}>
                                          <HStack grow>
                                            <BookOpenText size={18} />
                                            <span>Compare</span>
                                          </HStack>
                                        </Link>
                                      </Button>
                                    </div>
                                  </CardContent>
                                </Card>
                              ))}
                            </VStack>
                          );
                        })}
                      {message.content && (
                        <Message
                          key={message.id}
                          from={message.role == "user" ? "user" : "assistant"}
                        >
                          <MessageContent>
                            <MessageResponse>{message.content}</MessageResponse>
                            {message.context && message.context.length > 0 && (
                              <HStack
                                wrap
                                gap={2}
                                className="mt-2"
                              >
                                {message.context.map((item, i) => (
                                  <Badge
                                    key={i}
                                    variant="outline"
                                  >
                                    <small className="text-background">{item.label}</small>
                                  </Badge>
                                ))}
                              </HStack>
                            )}
                          </MessageContent>
                        </Message>
                      )}
                    </Fragment>
                  ))}
                  <Skeleton
                    deps={[!isLoading]}
                    height={100}
                    children={null}
                  />
                </ConversationContent>
              </Conversation>
            )}
            <Popover
              open={searchQuery !== null && searchResults.length > 0}
              onOpenChange={(open) => {
                if (!open) {
                  setSearchQuery(null);
                }
              }}
            >
              <PopoverAnchor asChild>
                <InputGroup className="bg-background-solid w-full">
                  <InputGroupTextarea
                    ref={textareaRef}
                    id="chat-textarea"
                    placeholder={placeholderPrompt}
                    value={userContent}
                    onChange={handleContentChange}
                    onKeyDown={handleKeyDown}
                  />
                  <InputGroupAddon
                    className="mt-auto"
                    align="block-end"
                  >
                    <HStack
                      className="w-full"
                      justify="space-between"
                      align="center"
                    >
                      <HStack
                        gap={4}
                        align="center"
                      >
                        {onAddContextClick && (
                          <InputGroupButton
                            variant="ghostDark"
                            className="rounded-full"
                            size="icon-sm"
                            onClick={onAddContextClick}
                          >
                            <PlusCircle size={16} />
                          </InputGroupButton>
                        )}
                        {contextData && contextData.length > 0 && (
                          <HStack
                            wrap
                            gap={2}
                          >
                            {contextData.map((item) => (
                              <Button
                                key={item.key}
                                variant="outlineTransparent"
                                size="compact"
                                onClick={item.onRemove}
                              >
                                <HStack
                                  className="px-2"
                                  align="center"
                                >
                                  <small>{item.label}</small> <X size={12} />
                                </HStack>
                              </Button>
                            ))}
                          </HStack>
                        )}
                      </HStack>
                      <InputGroupButton
                        variant="default"
                        className="rounded-full ms-auto"
                        size="icon-sm"
                        onClick={() => handleSubmit()}
                      >
                        <ArrowUpIcon size={16} />
                      </InputGroupButton>
                    </HStack>
                  </InputGroupAddon>
                </InputGroup>
              </PopoverAnchor>
              <PopoverContent
                side="top"
                align="start"
                onOpenAutoFocus={(e) => e.preventDefault()}
                className="w-64 p-1"
              >
                <VStack
                  className="max-h-60 overflow-y-auto"
                  gap={2}
                >
                  {searchResults.map((result) => (
                    <Button
                      key={result.id}
                      variant="ghostDark"
                      size="fill"
                      className="px-2 py-1 justify-start"
                      onClick={() =>
                        handleSelectName(`${result.first_name}${result.last_name ? " " + result.last_name : ""}`)
                      }
                    >
                      <HStack align="center">
                        <User size={14} />
                        <span className="truncate">
                          {result.first_name} {result.last_name}
                        </span>
                      </HStack>
                    </Button>
                  ))}
                </VStack>
              </PopoverContent>
            </Popover>
            {suggestions && isEmpty && (
              <HStack
                wrap
                gap={8}
                justify="center"
              >
                {Object.entries(suggestions).map(([key, value]) => (
                  <Button
                    key={key}
                    variant="outlineTransparent"
                    size="sm"
                    onClick={() => setUserContent(value)}
                  >
                    {key}
                  </Button>
                ))}
              </HStack>
            )}
            <HStack
              align="center"
              justify="center"
            >
              <TriangleAlert size={12} />
              <small>{disclaimer}</small>
            </HStack>

            {
              // Display the history button below everything else when a new chat is open.
              // Otherwise, it looks all weird mixed with the header.
              isMobile && isEmpty && (
                <Button
                  variant="outline"
                  className="text-foreground/80"
                  onClick={() => setIsMobileHistoryOpen(true)}
                >
                  <HStack align="center">
                    <History size={20} />
                    <span className="text-md">Show History</span>
                  </HStack>
                </Button>
              )
            }
          </VStack>
        </VStack>
        {showHistory && !isMobile && (
          <ChatHistory
            chatId={chatId}
            chats={chats}
            loadCallback={loadChat}
          />
        )}
      </HStack>
    </>
  );
};

export { Chat };
