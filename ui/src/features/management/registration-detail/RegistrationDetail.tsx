import { HStack, VStack } from "@/components/ui-custom/Flex";
import { Modal } from "@/components/ui-custom/modal/Modal";
import { SidePanel } from "@/components/ui-custom/panel/Panel";
import { Skeleton } from "@/components/ui-custom/skeleton/Skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ProfilePhoto } from "@/features/management/registration-detail/ProfilePhoto";
import { RegistrationActions } from "@/features/management/registration-detail/RegistrationActions";
import { RegistrationDetailData } from "@/features/management/registration-detail/RegistrationDetailData";
import { useSyncedRegistration } from "@/features/management/registration-detail/useSyncedRegistration";
import { TopbarContext } from "@/features/navbar/Topbar";
import { RegistrationDetailDocument, RegistrationDetailWriteDataDocument } from "@/graphql";
import { useIsMobile } from "@/hooks/use-mobile";
import { AIHint, getRegistrationHints } from "@/lib/api/ai";
import { execMutation, execQuery } from "@/lib/graphql/client";
import { RegistrationData } from "@/lib/graphql/schema";
import { UserContext } from "@/lib/providers/UserProvider";
import { getFullName } from "@/lib/registrations";
import { storageGet, storageSet } from "@/lib/storage";
import { FetchPolicy } from "@apollo/client";
import { Info, Menu, Star, Undo2 } from "lucide-react";
import { useContext, useEffect, useRef, useState } from "react";

const RegistrationDetail = ({ id }: { id: string }) => {
  const self = useContext(UserContext).self;
  const topbar = useContext(TopbarContext);
  const isScreenSmall = useIsMobile(1024);

  const { registrationData, registrationDataRef, setRegistrationDataSync } = useSyncedRegistration();
  const requestSequenceRef = useRef(0);
  const [hints, setHints] = useState<AIHint[] | undefined>();
  const [isPinned, setIsPinned] = useState(false);

  const [isMobileExpanded, setIsMobileExpanded] = useState(false);

  // The pinned-registration summary entries saved to local storage.
  interface PinnedRegistration {
    id: string;
    name: string;
    roleName: string;
  }

  useEffect(() => {
    if (!id) return;
    const pinned = storageGet<PinnedRegistration[]>("pinned_registrations") ?? [];
    setIsPinned(pinned.some((p: PinnedRegistration) => p.id === id));
  }, [id]);

  // Close mobile modal if the screen becomes big.
  useEffect(() => {
    if (!isScreenSmall && isMobileExpanded) {
      setIsMobileExpanded(false);
    }
  }, [isScreenSmall, isMobileExpanded]);

  const togglePin = () => {
    if (!registrationData) return;
    const pinned = storageGet<PinnedRegistration[]>("pinned_registrations") ?? [];
    let newPinned;
    if (isPinned) {
      newPinned = pinned.filter((p: PinnedRegistration) => p.id !== registrationData.id);
    } else {
      newPinned = [
        ...pinned,
        {
          id: registrationData.id,
          name: getFullName(registrationData),
          roleName: registrationData.role.name
        }
      ];
    }
    storageSet("pinned_registrations", newPinned);
    setIsPinned(!isPinned);
  };

  const handleEdit = async (key: string, value?: string) => {
    const base = registrationDataRef.current ?? registrationData;
    if (!base) {
      return;
    }

    const newRegistrationData = { ...base.data };
    if (value === undefined) {
      delete newRegistrationData[key];
    } else {
      newRegistrationData[key] = value;
    }

    // Update the ref immediately, so edits made before the refetch
    // completes still build on this change.
    registrationDataRef.current = { ...base, data: newRegistrationData };

    await execMutation(RegistrationDetailWriteDataDocument, { id: base.id, data: newRegistrationData });

    setHints(undefined);
    await syncData("network-only");
  };

  const syncData = async (fetchPolicy?: FetchPolicy) => {
    const requestSequence = ++requestSequenceRef.current;
    const registrationData = (await execQuery(RegistrationDetailDocument, { id }, fetchPolicy))?.registration as
      RegistrationData | undefined;

    // Ignore the response if a different registration was opened while it was in flight.
    if (requestSequence !== requestSequenceRef.current) {
      return;
    }

    // The request failed and the user was already notified.
    if (!registrationData) {
      return;
    }

    // Set the data, and add the group name to the registration data as a field.
    setRegistrationDataSync({
      ...registrationData,
      data: {
        ...registrationData.data,
        Group: registrationData.groups.at(0)?.name
      }
    });

    // Get AI hints.
    const hints = await getRegistrationHints(id);

    // Discard the hints too if the registration changed while they were loading.
    if (requestSequence !== requestSequenceRef.current) {
      return;
    }
    setHints(hints);
  };

  useEffect(() => {
    syncData();
  }, [id]);

  useEffect(() => {
    if (!registrationData) {
      return;
    }

    topbar.setPaths([
      { name: "Management", url: "/manage" },
      { name: "Registrations", url: "/manage/registrations" },
      {
        name: getFullName(registrationData),
        action: (
          <Tooltip delayDuration={200}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={togglePin}
              >
                <Star
                  size={16}
                  fill={isPinned ? "currentColor" : "none"}
                  className={isPinned ? "text-accent" : "text-gray-400"}
                />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{isPinned ? "Remove from favorites" : "Save to favorites"}</TooltipContent>
          </Tooltip>
        )
      }
    ]);
  }, [registrationData, isPinned]);

  return (
    <>
      {registrationData && (
        <Modal
          allowClose={false}
          open={isMobileExpanded}
          onClose={() => setIsMobileExpanded(false)}
        >
          {isMobileExpanded && (
            <VStack
              gap={0}
              grow
              align="center"
            >
              <VStack className="max-w-full md:max-w-140">
                <Button
                  variant="invisible"
                  onClick={() => setIsMobileExpanded(false)}
                >
                  <HStack align="center">
                    Return to Details
                    <Undo2 size={18} />
                  </HStack>
                </Button>
                <RegistrationActions
                  registrationData={registrationData}
                  onAction={() => syncData("network-only")}
                />
              </VStack>
            </VStack>
          )}
        </Modal>
      )}
      <Skeleton
        grow
        margin={30}
        width="100%"
        deps={[self, registrationData]}
      >
        <HStack
          gap={0}
          shrink
          className="min-h-0"
        >
          <div className="main-content">
            <VStack scrollY>
              {isScreenSmall && (
                /* Mobile header with Quick Actions button. */
                <VStack>
                  <Card>
                    <CardHeader>
                      <HStack
                        justify="space-around"
                        align="center"
                        wrap
                      >
                        <h2 className="text-2xl!">{getFullName(registrationData)}</h2>
                        <Button onClick={() => setIsMobileExpanded(true)}>
                          <HStack align="center">
                            <span className="text-wrap">Quick Actions</span>
                            <div>
                              <Menu size={18} />
                            </div>
                          </HStack>
                        </Button>
                      </HStack>
                    </CardHeader>
                  </Card>
                </VStack>
              )}

              {
                // Desktop header with pfp and hints. Do not load at all on mobile, but it might still be mounted on mid-sized screens.
                !isScreenSmall && (
                  <HStack>
                    <ProfilePhoto
                      registration={registrationData}
                      onEdit={handleEdit}
                    />

                    <Separator orientation="vertical" />
                    <HStack
                      grow
                      scrollX
                    >
                      <Skeleton
                        deps={[hints]}
                        height="128px"
                      >
                        <HStack grow>
                          {hints?.map((hint, i) => (
                            <Button
                              key={i}
                              variant="outline"
                              className="max-w-60 text-left"
                              size="fit"
                            >
                              <VStack gap={4}>
                                <HStack align="center">
                                  <Info size={16} />
                                  <small>
                                    <b>{hint.title}</b>
                                  </small>
                                </HStack>
                                <small className="text-wrap">{hint.description}</small>
                              </VStack>
                            </Button>
                          ))}
                          {hints?.length === 0 && (
                            <Card
                              align="left"
                              size="grow"
                              className="h-full"
                            >
                              <CardContent className="flex items-center justify-center h-full text-sm text-gray">
                                No hints available.
                              </CardContent>
                            </Card>
                          )}
                        </HStack>
                      </Skeleton>
                    </HStack>
                  </HStack>
                )
              }

              <VStack scrollY>
                <RegistrationDetailData
                  registration={registrationData}
                  onEdit={handleEdit}
                />
              </VStack>
            </VStack>
          </div>
          {
            // Avoid mounting at all on mobile. It will still mount on non-mobile screens smaller than lg.
            registrationData && !isScreenSmall && (
              <VStack>
                <SidePanel width={440}>
                  <div className="my-8 mx-4">
                    <RegistrationActions
                      registrationData={registrationData}
                      onAction={() => syncData("network-only")}
                    />
                  </div>
                </SidePanel>
              </VStack>
            )
          }
        </HStack>
      </Skeleton>
    </>
  );
};

export { RegistrationDetail };
