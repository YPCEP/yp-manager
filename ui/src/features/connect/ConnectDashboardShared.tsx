import { HStack, VStack } from "@/components/ui-custom/Flex";
import { SidePanel } from "@/components/ui-custom/panel/Panel";
import { Skeleton } from "@/components/ui-custom/skeleton/Skeleton";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  approveConnection,
  ConnectionOutput,
  denyConnection,
  listConnections,
  listIncomingRequests,
  requestConnection
} from "@/lib/api/connect";
import { MatchOutput, myMatches } from "@/lib/api/matcher";
import { ArrowDownRight, ArrowUpRight, Mail, User } from "lucide-react";
import Link from "next/link";
import { ChangeEvent, useEffect, useState } from "react";
import { toast } from "react-toastify";

const OutgoingRequests = ({
  connections,
  fetchConnections
}: {
  connections: ConnectionOutput[];
  fetchConnections: () => void;
}) => {
  const [requestingId, setRequestingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  return (
    <VStack className="w-full">
      {connections.length === 0 ? (
        <p className="text-sm text-gray">No connections yet.</p>
      ) : (
        connections.map((conn) => (
          <Accordion
            key={conn.id}
            type="multiple"
          >
            <AccordionItem value={conn.id}>
              <AccordionTrigger>
                <VStack gap={0}>
                  <Link href={`/profile/${conn.candidate_registration_id}`}>
                    <h2 className="text-lg font-bold text-accent-dark hover:underline">{conn.candidate_name}</h2>
                  </Link>
                  <p className="text-xs font-medium">{conn.status.toUpperCase()}</p>
                </VStack>
              </AccordionTrigger>
              <AccordionContent>
                <VStack>
                  {conn.summary && <div className="text-xs text-muted-foreground text-left">{conn.summary}</div>}
                  {conn.message && <div className="text-xs bg-gray-200 p-2 rounded-md text-left">{conn.message}</div>}
                  {conn.status === "watching" &&
                    (requestingId === conn.candidate_registration_id ? (
                      <VStack>
                        <Textarea
                          className="w-full text-sm p-2 border rounded-md"
                          placeholder="Add a message..."
                          value={message}
                          onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setMessage(e.target.value)}
                        />
                        <HStack>
                          <Button
                            size="sm"
                            onClick={async () => {
                              await requestConnection(conn.candidate_registration_id, message);
                              setRequestingId(null);
                              setMessage("");
                              fetchConnections();
                            }}
                          >
                            Send
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setRequestingId(null)}
                          >
                            Cancel
                          </Button>
                        </HStack>
                      </VStack>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setRequestingId(conn.candidate_registration_id);
                          setMessage("");
                        }}
                      >
                        Request Connection
                      </Button>
                    ))}
                </VStack>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        ))
      )}
    </VStack>
  );
};

const IncomingRequests = ({ requests, fetchRequests }: { requests: ConnectionOutput[]; fetchRequests: () => void }) => {
  return (
    <VStack className="w-full">
      <VStack>
        {requests.length === 0 ? (
          <p className="text-sm text-gray">No incoming requests.</p>
        ) : (
          requests.map((conn) => (
            <Accordion
              key={conn.id}
              type="multiple"
            >
              <AccordionItem value={conn.id}>
                <AccordionTrigger>
                  <VStack gap={0}>
                    <h2 className="text-lg font-bold text-accent-dark">{conn.candidate_name}</h2>
                    <p className="text-xs font-medium">{conn.status.toUpperCase()}</p>
                  </VStack>
                </AccordionTrigger>
                <AccordionContent>
                  <VStack>
                    <div className="text-xs bg-gray-200 p-2 rounded-md text-left">{conn.message}</div>
                    <HStack>
                      <Button
                        size="fill"
                        variant="default"
                        onClick={async () => {
                          await approveConnection(conn.id);
                          fetchRequests();
                        }}
                      >
                        Approve
                      </Button>
                      <Button
                        size="fill"
                        variant="destructive"
                        onClick={async () => {
                          await denyConnection(conn.id);
                          fetchRequests();
                        }}
                      >
                        Deny
                      </Button>
                    </HStack>
                  </VStack>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          ))
        )}
      </VStack>
    </VStack>
  );
};

const ConnectionRequests = () => {
  const [outgoing, setOutgoing] = useState<ConnectionOutput[] | undefined>();
  const [incoming, setIncoming] = useState<ConnectionOutput[] | undefined>();

  const fetchData = async () => {
    // Outgoing.
    const outgoing = await listConnections();
    setOutgoing(outgoing);

    // Incoming.
    const incoming = await listIncomingRequests();
    setIncoming(incoming);
  };
  useEffect(() => {
    fetchData();
  }, []);

  return (
    <>
      <SidePanel
        minWidth={300}
        resizable
        resizableId="connect"
      >
        <VStack
          grow
          gap={32}
          scrollY
          className="p-4 bg-background-solid"
        >
          <VStack>
            <HStack>
              <ArrowDownRight />
              <h2 className="font-medium">Incoming Requests</h2>
            </HStack>
            <Skeleton
              height={120}
              deps={[incoming, outgoing]}
            >
              <IncomingRequests
                requests={incoming || []}
                fetchRequests={fetchData}
              />
            </Skeleton>
          </VStack>
          <VStack>
            <HStack>
              <ArrowUpRight />
              <h2 className="font-medium">Outgoing Requests</h2>
            </HStack>
            <Skeleton
              height={120}
              deps={[incoming, outgoing]}
            >
              <OutgoingRequests
                connections={outgoing || []}
                fetchConnections={fetchData}
              />
            </Skeleton>
          </VStack>
          <VStack>
            <Button
              asChild
              variant="outline"
              size="sm"
            >
              <Link href="/connect/match">Find More Connections</Link>
            </Button>
          </VStack>
        </VStack>
      </SidePanel>
    </>
  );
};

const Matches = () => {
  const [matches, setMatches] = useState<MatchOutput[]>();
  const [requestingId, setRequestingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const fetchData = async () => {
    setMatches(await myMatches());
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSendMessage = async (match: MatchOutput) => {
    if (!message) {
      toast.warning("Message required");
      return;
    }

    await requestConnection(match.candidate_id, message);
    setRequestingId(null);
    setMessage("");
    toast.success("Request sent");
  };

  return (
    <>
      <VStack>
        <Card className="w-88 max-h-140">
          <CardHeader className="bg-accent-dark text-secondary-foreground">
            <CardTitle>Suggested Matches</CardTitle>
          </CardHeader>
          <CardContent className="text-left overflow-y-auto">
            <VStack>
              <Accordion type="multiple">
                {matches?.map((match) => {
                  return (
                    <AccordionItem
                      key={match.candidate_id}
                      value={match.candidate_id}
                    >
                      <AccordionTrigger>
                        <HStack
                          justify="space-between"
                          align="center"
                        >
                          <HStack align="center">
                            <VStack
                              gap={0}
                              className="text-center border rounded-md px-3 py-1"
                            >
                              <span className="font-bold tracking-tighter text-nowrap">{match.score} / 10</span>
                              <span className="text-gray text-xs">Score</span>
                            </VStack>
                            <VStack
                              gap={0}
                              align="start"
                            >
                              <span className="font-medium">{match.candidate_name || "Unknown"}</span>
                              <span className="text-sm text-gray">{match.candidate_role || "Unknown Role"}</span>
                            </VStack>
                          </HStack>
                        </HStack>
                      </AccordionTrigger>
                      <AccordionContent>
                        <VStack>
                          <div className="text-sm text-left bg-muted rounded-sm p-2">{match.summary}</div>
                          <Button
                            asChild
                            size="sm"
                            variant="outline"
                          >
                            <Link
                              href={`/profile/${match.candidate_id}`}
                              target="_blank"
                            >
                              <HStack>
                                <User size={16} />
                                View Profile
                              </HStack>
                            </Link>
                          </Button>
                          {requestingId === match.candidate_id ? (
                            <VStack>
                              <Textarea
                                className="w-full text-sm p-2 border rounded-md"
                                placeholder="Add a message..."
                                value={message}
                                onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setMessage(e.target.value)}
                              />
                              <HStack>
                                <Button
                                  size="sm"
                                  onClick={() => handleSendMessage(match)}
                                >
                                  Send
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghostDark"
                                  onClick={() => setRequestingId(null)}
                                >
                                  Cancel
                                </Button>
                              </HStack>
                            </VStack>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setRequestingId(match.candidate_id);
                                setMessage("");
                              }}
                            >
                              <Mail size={16} />
                              Request Connection
                            </Button>
                          )}
                        </VStack>
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}
                {matches?.length == 0 && <p className="text-sm text-gray text-center">No matches found.</p>}
              </Accordion>
            </VStack>
          </CardContent>
        </Card>
      </VStack>
    </>
  );
};

export { ConnectionRequests, Matches };
