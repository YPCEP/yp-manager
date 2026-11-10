import { HStack, VStack } from "@/components/ui-custom/Flex";
import { ConfirmDialog } from "@/components/ui-custom/modal/ConfirmDialog";
import { Skeleton } from "@/components/ui-custom/skeleton/Skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { OnboardingRegistrationsDocument, OnboardingWriteStageDataDocument } from "@/graphql";
import { useIsMobile } from "@/hooks/use-mobile";
import { execMutation, execQuery } from "@/lib/graphql/client";
import { AssignmentData, RegistrationData } from "@/lib/graphql/schema";
import { useSearchParamsSetter } from "@/lib/hooks";
import { STAGE_KEY, getFirstName, getFullName, getProfilePhoto } from "@/lib/registrations";
import { ArrowRightLeft, Circle, Clock, MessageSquareText, User } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import React, { useEffect, useState } from "react";
import { toast } from "react-toastify";

interface ColData {
  id: string;
  title: string;
  color: string;
}

const COLUMNS: ColData[] = [
  { id: "uncontacted", title: "Uncontacted", color: "text-red-400" },
  { id: "awaiting", title: "Awaiting Response", color: "text-orange-400" },
  { id: "onboarding", title: "Onboarding", color: "text-blue-400" }
];

// Assignment whose parent the current user can read.
type ReadableAssignment = AssignmentData & { parent: RegistrationData };

const hasReadableParent = (assignment: AssignmentData): assignment is ReadableAssignment => assignment.parent !== null;

const OnboardingDesktop = ({
  registrations,
  setRegistrations,
  onChange
}: {
  registrations?: RegistrationData[];
  setRegistrations: (registrations: RegistrationData[]) => void;
  onChange: () => void;
}) => {
  const handleDragStart = (e: React.DragEvent, registrationId: string) => {
    e.dataTransfer.setData("registrationId", registrationId);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent, targetStage: string) => {
    if (!registrations) {
      return;
    }

    e.preventDefault();

    const registrationId = e.dataTransfer.getData("registrationId");
    if (!registrationId) return;

    const registration = registrations?.find((r) => r.id === registrationId);
    if (!registration || registration.data[STAGE_KEY] === targetStage) return;

    setRegistrations(
      registrations.map((r) => (r.id === registrationId ? { ...r, data: { ...r.data, [STAGE_KEY]: targetStage } } : r))
    );

    try {
      const newData = { ...registration.data, [STAGE_KEY]: targetStage };
      await execMutation(OnboardingWriteStageDataDocument, { id: registrationId, data: newData });
    } catch {
      toast.error("Failed to update stage");
    }

    onChange();
  };

  return (
    <HStack
      grow
      scrollY
      gap={16}
    >
      {registrations &&
        COLUMNS.map((col) => {
          const colRegs = registrations
            .filter((r) => r.data?.[STAGE_KEY] === col.id)
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
          return (
            <VStack
              key={col.id}
              gap={16}
              className="w-full"
              onDragOver={handleDragOver}
              onDrop={(e: React.DragEvent) => handleDrop(e, col.id)}
            >
              <HStack
                justify="center"
                align="center"
                className={col.color}
              >
                <HStack align="center">
                  <Circle size={16} />
                  <h3 className="text-center font-medium">{col.title}</h3>
                </HStack>
                <Badge variant="outline">{colRegs.length}</Badge>
              </HStack>
              <VStack
                grow
                scrollY
                className="pe-1"
              >
                {colRegs.map((reg) => (
                  <Card
                    key={reg.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, reg.id)}
                    className="cursor-move"
                    align="left"
                  >
                    <HStack justify="space-between">
                      <CardHeader>
                        <HStack
                          gap={16}
                          align="center"
                        >
                          <div>
                            {getProfilePhoto(reg) ? (
                              <img
                                src={getProfilePhoto(reg)}
                                alt="Profile photo"
                                width={56}
                                height={56}
                                className="object-contain"
                              />
                            ) : (
                              <User className="text-accent-dark h-14 w-14" />
                            )}
                          </div>
                          <VStack gap={0}>
                            <small>{reg.role?.name}</small>
                            <a
                              className="font-medium hover:underline"
                              href={`/manage/registrations/view/${reg.id}`}
                            >
                              {getFullName(reg)}
                            </a>
                            <HStack
                              className="text-gray"
                              gap={16}
                            >
                              <HStack
                                align="center"
                                gap={4}
                              >
                                <Clock size={12} />
                                <small>{new Date(reg.date).toLocaleDateString()}</small>
                              </HStack>

                              <HStack
                                align="center"
                                gap={4}
                              >
                                <MessageSquareText size={12} />
                                <small>{reg.comments.length}</small>
                              </HStack>
                            </HStack>
                          </VStack>
                        </HStack>
                      </CardHeader>
                      <VStack
                        className="pt-1 pe-2"
                        gap={0}
                      >
                        {reg.assignments
                          .filter((assignment) => assignment.type == "supervisor")
                          .filter(hasReadableParent)
                          .filter((assignment) => assignment.parent.id !== reg.id)
                          .map((assignment) => {
                            const parent = assignment.parent;
                            const name = getFullName(parent);
                            return (
                              <div key={assignment.id}>
                                <Tooltip>
                                  <TooltipTrigger>
                                    <Link href={`/manage/registrations/view/${parent.id}`}>
                                      <Badge variant="success">{getFirstName(parent)}</Badge>
                                    </Link>
                                  </TooltipTrigger>
                                  <TooltipContent>Supervised by {name}</TooltipContent>
                                </Tooltip>
                              </div>
                            );
                          })}
                      </VStack>
                    </HStack>
                  </Card>
                ))}
              </VStack>
            </VStack>
          );
        })}
    </HStack>
  );
};

const OnboardingMobile = ({
  registrations,
  setRegistrations,
  onChange
}: {
  registrations?: RegistrationData[];
  setRegistrations: (registrations: RegistrationData[]) => void;
  onChange: () => void;
}) => {
  const params = useSearchParams();
  const paramsSetter = useSearchParamsSetter();

  const urlColId = params.get("stage");
  const urlCol = urlColId ? COLUMNS.find((col) => col.id === urlColId) || null : null;

  const [activeCol, setActiveCol] = useState<ColData>(urlCol || COLUMNS[0]);
  const [movingRegistration, setMovingRegistration] = useState<RegistrationData | undefined>();
  const [movingStage, setMovingStage] = useState<ColData | undefined>();

  const colRegs = registrations
    ?.filter((r) => r.data?.[STAGE_KEY] === activeCol.id)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  useEffect(() => {
    paramsSetter({ stage: activeCol.id });
  }, [activeCol]);

  const handleMove = async () => {
    if (!registrations) {
      return;
    }

    if (!movingStage) {
      toast.error("No stage selected.");
      return;
    }
    const targetStage = movingStage.id;

    if (!movingRegistration || movingRegistration.data[STAGE_KEY] === targetStage) {
      return;
    }

    setRegistrations(
      registrations.map((r) =>
        r.id === movingRegistration.id ? { ...r, data: { ...r.data, [STAGE_KEY]: targetStage } } : r
      )
    );

    try {
      const newData = { ...movingRegistration.data, [STAGE_KEY]: targetStage };
      await execMutation(OnboardingWriteStageDataDocument, { id: movingRegistration.id, data: newData });
      toast.success(`Moved ${getFirstName(movingRegistration)} to ${movingStage.title}`);
    } catch {
      toast.error("Failed to move.");
    }

    setMovingRegistration(undefined);
    setMovingStage(undefined);
    onChange();
  };

  return (
    <VStack
      grow
      scrollY
    >
      <ConfirmDialog
        open={!!movingRegistration}
        title="Update Stage"
        confirmLabel={movingStage ? `Move to ${movingStage?.title}` : "Move"}
        message={
          <VStack
            grow
            scrollY
            gap={4}
            align="center"
            className="my-4 max-h-60"
          >
            {COLUMNS.filter((col) => col != activeCol).map((col) => (
              <Button
                className="w-60"
                variant={movingStage == col ? "default" : "outline"}
                size="fit"
                key={col.id}
                onClick={() => setMovingStage(col)}
              >
                <HStack
                  grow
                  gap={16}
                  className={movingStage == col ? "text-white" : col.color}
                >
                  <Circle size={16} />
                  <VStack grow>
                    <span className="text-left  w-40 truncate">{col.title}</span>
                  </VStack>
                </HStack>
              </Button>
            ))}
          </VStack>
        }
        onConfirm={handleMove}
        onCancel={() => {
          setMovingRegistration(undefined);
          setMovingStage(undefined);
        }}
      />
      <HStack
        align="center"
        className={`${activeCol.color} font-medium`}
      >
        <Circle size={16} />
        <select
          onChange={(e) => setActiveCol(COLUMNS.find((col) => col.id == e.target.value) || COLUMNS[0])}
          value={activeCol.id}
        >
          {COLUMNS.map((col) => (
            <option
              key={col.id}
              value={col.id}
              className={col.color}
            >
              {col.title}
            </option>
          ))}
        </select>
      </HStack>
      <VStack
        grow
        scrollY
      >
        {colRegs?.map((reg) => (
          <Card
            key={reg.id}
            draggable
            className="cursor-move"
            align="left"
          >
            <HStack justify="space-between">
              <CardHeader className="grow">
                <HStack
                  grow
                  justify="space-between"
                >
                  <Link href={`/manage/registrations/view/${reg.id}`}>
                    <HStack
                      gap={16}
                      align="center"
                    >
                      <div>
                        {getProfilePhoto(reg) ? (
                          <img
                            src={getProfilePhoto(reg)}
                            alt="Profile photo"
                            width={56}
                            height={56}
                            className="object-contain"
                          />
                        ) : (
                          <User className="text-accent-dark h-14 w-14" />
                        )}
                      </div>
                      <VStack gap={0}>
                        <small>{reg.role?.name}</small>
                        <a
                          className="font-medium hover:underline"
                          href={`/manage/registrations/view/${reg.id}`}
                        >
                          {getFullName(reg)}
                        </a>
                        <HStack
                          className="text-gray"
                          gap={16}
                        >
                          <HStack
                            align="center"
                            gap={4}
                          >
                            <Clock size={12} />
                            <small>{new Date(reg.date).toLocaleDateString()}</small>
                          </HStack>

                          <HStack
                            align="center"
                            gap={4}
                          >
                            <MessageSquareText size={12} />
                            <small>{reg.comments.length}</small>
                          </HStack>
                        </HStack>
                      </VStack>
                    </HStack>
                  </Link>
                  <VStack
                    justify="space-between"
                    align="end"
                  >
                    <Button
                      size="icon"
                      variant="outline"
                      onClick={() => setMovingRegistration(reg)}
                    >
                      <ArrowRightLeft
                        size={18}
                        className="text-foreground/80"
                      />
                    </Button>
                    {
                      // Label/badge to show the supervisor, if present.
                      // This does not link to the supervisor's registration on mobile.
                      reg.assignments
                        .filter((assignment) => assignment.type == "supervisor")
                        .filter(hasReadableParent)
                        .filter((assignment) => assignment.parent.id !== reg.id)
                        .map((assignment) => {
                          const parent = assignment.parent;
                          const name = getFullName(parent);
                          return (
                            <div key={assignment.id}>
                              <Tooltip>
                                <TooltipTrigger>
                                  <Badge variant="success">{getFirstName(parent)}</Badge>
                                </TooltipTrigger>
                                <TooltipContent>Supervised by {name}</TooltipContent>
                              </Tooltip>
                            </div>
                          );
                        })
                    }
                  </VStack>
                </HStack>
              </CardHeader>
            </HStack>
          </Card>
        ))}
      </VStack>
    </VStack>
  );
};

const Onboarding = () => {
  const isMobile = useIsMobile();

  const [registrations, setRegistrations] = useState<RegistrationData[] | undefined>();

  const fetchRegistrations = async (skipCache: boolean = false) => {
    // Fetch registrations, invalidating the cache if needed. The cache is invalidated when stages are updated.
    const res = await execQuery(
      OnboardingRegistrationsDocument,
      {
        dataKey: STAGE_KEY,
        dataValues: ["uncontacted", "awaiting", "onboarding", "active"]
      },
      skipCache ? "network-only" : undefined
    );
    const allRegs = res?.registrations as RegistrationData[] | undefined;
    if (!allRegs) {
      return;
    }

    // Hide active registrations. Maybe this can be handled server side somehow.
    const nonActiveRegs = allRegs.filter((reg) => reg.status != "active");
    setRegistrations(nonActiveRegs);
  };

  useEffect(() => {
    fetchRegistrations();
  }, []);

  return (
    <div className="main-content">
      <Skeleton
        grow
        deps={[registrations]}
      >
        {isMobile ? (
          <OnboardingMobile
            registrations={registrations}
            setRegistrations={setRegistrations}
            onChange={() => fetchRegistrations(true)}
          />
        ) : (
          <OnboardingDesktop
            registrations={registrations}
            setRegistrations={setRegistrations}
            onChange={() => fetchRegistrations(true)}
          />
        )}
      </Skeleton>
    </div>
  );
};

export { Onboarding };
