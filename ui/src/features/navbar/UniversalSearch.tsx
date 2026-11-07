import { HStack, VStack } from "@/components/ui-custom/Flex";
import { InputPlus } from "@/components/ui-custom/InputPlus";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { UniversalSearchRegistrationsDocument } from "@/graphql";
import { ChatSummary, listChats } from "@/lib/api/ai";
import { execQuery } from "@/lib/graphql/client";
import { CommentData, RegistrationData } from "@/lib/graphql/schema";
import { getFullName } from "@/lib/registrations";
import { storageGet, storageSet } from "@/lib/storage";
import { ChevronRight, Clock, MessageSquare, Search, Stars, User, X } from "lucide-react";
import Link from "next/link";
import { ReactNode, useEffect, useRef, useState } from "react";

const UniversalSearch = ({
  anchor,
  align,
  buttonContent
}: {
  anchor?: ReactNode;
  align?: "start" | "center" | "end";
  buttonContent: ReactNode;
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const [term, setTerm] = useState("");
  const [isOpened, setIsOpened] = useState(false);

  const [registrations, setRegistrations] = useState<RegistrationData[]>([]);
  const [comments, setComments] = useState<CommentData[]>([]);
  const [aiChats, setAiChats] = useState<ChatSummary[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  useEffect(() => {
    const stored = storageGet<string[]>("recentSearches");
    if (stored) {
      setRecentSearches(stored);
    }
  }, [isOpened]);

  const addRecentSearch = (search: string) => {
    if (!search.trim()) return;
    const updated = [search.trim(), ...recentSearches.filter((s) => s !== search.trim())].slice(0, 10);
    setRecentSearches(updated);
    storageSet("recentSearches", updated);
  };

  const clearRecentSearch = (search: string) => {
    const updated = recentSearches.filter((s) => s !== search);
    setRecentSearches(updated);
    storageSet("recentSearches", updated);
  };

  const clearAllRecentSearches = () => {
    setRecentSearches([]);
    storageSet("recentSearches", []);
  };

  const doSearch = async () => {
    // Fuzzy search.

    const result = await execQuery(UniversalSearchRegistrationsDocument, { searchTerm: term });
    setRegistrations((result?.registrations as RegistrationData[] | undefined) ?? []);
    setComments((result?.comments as CommentData[] | undefined) ?? []);
    const chats = await listChats("general", term);
    setAiChats(chats.slice(0, 5));
  };

  useEffect(() => {
    if (!term) {
      setRegistrations([]);
      setComments([]);
      setAiChats([]);
      return;
    }
    const delay = setTimeout(async () => {
      await doSearch();
    }, 200);
    return () => clearTimeout(delay);
  }, [term]);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.autocomplete = "off";
    }

    const handler = (event: KeyboardEvent) => {
      // Don't open if another input is focused.
      const activeTag = document.activeElement?.tagName.toLowerCase();
      if (activeTag == "input" || activeTag == "textarea") {
        return;
      }

      if (event.target && event.key === "/") {
        setIsOpened(true);
        event.preventDefault();
      }
    };

    document.body.addEventListener("keydown", handler);
    return () => {
      document.body.removeEventListener("keydown", handler);
    };
  }, []);

  return (
    <>
      <div
        className="fixed inset-0 w-screen h-screen bg-blue-950/10 z-99"
        hidden={!isOpened}
      ></div>
      <Popover
        open={isOpened}
        onOpenChange={() => setIsOpened(!isOpened)}
      >
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="fill"
            className="h-11 md:cursor-text"
          >
            {buttonContent}
          </Button>
        </PopoverTrigger>
        {anchor}
        <PopoverContent
          align={align}
          className="p-1 w-[calc(100vw-16px)] h-[calc(100dvh-48px)] max-w-200 max-h-130 z-100 flex flex-col overflow-hidden"
          avoidCollisions={true}
          collisionPadding={8}
        >
          <div className="shrink-0">
            <InputPlus
              ref={inputRef}
              clearable
              placeholder="Search anything..."
              value={term}
              onChange={(e) => setTerm(e.target.value)}
            >
              <Search size={16} />
            </InputPlus>
          </div>
          <VStack
            scrollY
            grow
            className="overflow-y-auto overflow-x-hidden min-h-0 min-w-0 w-full"
          >
            {!term && recentSearches.length == 0 && (
              <small className="text-muted-foreground m-2">No recent searches</small>
            )}
            {!term && recentSearches.length > 0 && (
              <VStack className="m-2 min-w-0">
                <HStack
                  justify="space-between"
                  align="center"
                  className="text-muted-foreground font-medium"
                >
                  <small>Recent Searches</small>
                  <Button
                    variant="ghost"
                    size="compact"
                    className="hover:text-destructive"
                    onClick={clearAllRecentSearches}
                  >
                    <small>Clear All</small>
                  </Button>
                </HStack>
                {recentSearches.map((search) => (
                  <HStack
                    key={search}
                    justify="space-between"
                    align="center"
                    className="w-full min-w-0"
                  >
                    <Button
                      variant="invisible"
                      size="compact"
                      className="w-full min-w-0 p-1 justify-start"
                      onClick={() => setTerm(search)}
                    >
                      <HStack
                        align="center"
                        justify="start"
                        grow
                        className="min-w-0 w-full"
                      >
                        <Clock
                          size={16}
                          className="text-muted-foreground shrink-0"
                        />
                        <span className="truncate">{search}</span>
                      </HStack>
                    </Button>
                    <Button
                      variant="ghost"
                      size="compact"
                      className="text-muted-foreground hover:text-destructive shrink-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        clearRecentSearch(search);
                      }}
                    >
                      <X size={16} />
                    </Button>
                  </HStack>
                ))}
              </VStack>
            )}
            <VStack
              className="m-1 mx-2 min-w-0"
              gap={2}
            >
              {registrations.map((registration) => (
                <Button
                  key={registration.id}
                  asChild
                  variant="invisible"
                  size="compact"
                  className="w-full justify-start h-auto"
                  onClick={() => {
                    addRecentSearch(term);
                    setIsOpened(false);
                  }}
                >
                  <Link
                    href={`/manage/registrations/view/${registration.id}`}
                    className="w-full min-w-0"
                  >
                    <HStack
                      grow
                      className="p-1 px-2 w-full min-w-0"
                      align="center"
                      justify="space-between"
                    >
                      <HStack
                        align="center"
                        className="min-w-0 shrink"
                      >
                        <User
                          size={16}
                          className="text-muted-foreground shrink-0"
                        />
                        <span className="truncate">{getFullName(registration)}</span>
                        <Badge
                          variant="outline"
                          className="shrink-0"
                        >
                          {registration.role.name}
                        </Badge>
                      </HStack>
                      <span className="text-muted-foreground truncate shrink-0 max-w-[35%] text-right text-xs sm:text-sm">
                        {registration.groups.at(0)?.name}
                      </span>
                    </HStack>
                  </Link>
                </Button>
              ))}

              {comments.length > 0 && <Separator />}
              {comments.map((comment) => (
                <Button
                  key={comment.id}
                  asChild
                  variant="invisible"
                  size="compact"
                  className="w-full justify-start h-auto py-2"
                  onClick={() => {
                    addRecentSearch(term);
                    setIsOpened(false);
                  }}
                >
                  <Link
                    href={`/manage/registrations/view/${comment.registration?.id}`}
                    className="w-full min-w-0"
                  >
                    <VStack
                      grow
                      gap={1}
                      className="w-full min-w-0"
                    >
                      <HStack
                        grow
                        className="px-2 w-full min-w-0"
                        align="center"
                        gap={4}
                      >
                        <MessageSquare
                          size={12}
                          className="text-muted-foreground shrink-0"
                        />
                        <HStack
                          className="text-xs text-muted-foreground w-full min-w-0"
                          justify="space-between"
                          align="center"
                          grow
                        >
                          <HStack
                            align="center"
                            gap={2}
                            className="min-w-0 shrink"
                          >
                            <span className="font-medium shrink-0">
                              {comment.commenter.firstName} {comment.commenter.lastName}
                            </span>
                            {comment.registration && (
                              <>
                                <ChevronRight
                                  size={14}
                                  className="shrink-0"
                                />
                                <span className="text-muted-foreground truncate">
                                  {getFullName(comment.registration)} ({comment.registration.role.name})
                                </span>
                              </>
                            )}
                          </HStack>
                          <span className="shrink-0 text-right ms-2">
                            {new Date(comment.date).toLocaleDateString()}
                          </span>
                        </HStack>
                      </HStack>
                      <span className="truncate ms-2 max-w-full">"{comment.content}"</span>
                    </VStack>
                  </Link>
                </Button>
              ))}

              {aiChats.length > 0 && <Separator />}
              {aiChats.map((chat) => (
                <Button
                  key={chat.id}
                  asChild
                  variant="invisible"
                  size="compact"
                  className="w-full justify-start h-auto py-2"
                  onClick={() => {
                    addRecentSearch(term);
                    setIsOpened(false);
                  }}
                >
                  <Link
                    href={`/assistant?id=${chat.id}`}
                    className="w-full min-w-0"
                  >
                    <VStack
                      grow
                      gap={1}
                      className="w-full min-w-0"
                    >
                      <HStack
                        grow
                        className="px-2 w-full min-w-0"
                        align="center"
                        gap={4}
                      >
                        <HStack
                          className="text-xs text-muted-foreground w-full min-w-0"
                          justify="space-between"
                          align="center"
                          grow
                        >
                          <HStack
                            align="center"
                            className="min-w-0 shrink-0"
                          >
                            <Stars
                              size={14}
                              className="shrink-0"
                            />
                            <span> AI Chat</span>
                          </HStack>
                          <span className="shrink-0 text-right ms-2">{new Date(chat.date).toLocaleDateString()}</span>
                        </HStack>
                      </HStack>
                      <span className="truncate ms-2 max-w-full">{chat.name}</span>
                    </VStack>
                  </Link>
                </Button>
              ))}
            </VStack>
          </VStack>
        </PopoverContent>
      </Popover>
    </>
  );
};

export { UniversalSearch };
