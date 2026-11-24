"use client";

import { HStack, VStack } from "@/components/ui-custom/Flex";
import { Modal } from "@/components/ui-custom/modal/Modal";
import { Skeleton } from "@/components/ui-custom/skeleton/Skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TopbarContext } from "@/features/navbar/Topbar";
import { ActivityLogger } from "@/features/progress/ProgressActivityList";
import { CreateActivityForRegistrationDocument, ProgressRegistrationsDocument } from "@/graphql";
import { useIsMobile } from "@/hooks/use-mobile";
import { execMutation, execQuery } from "@/lib/graphql/client";
import { ActivityData, ActivityTypeData, RegistrationData } from "@/lib/graphql/schema";
import { UserContext } from "@/lib/providers/UserProvider";
import { getFullName, getProfilePhoto } from "@/lib/registrations";
import { Check, ChevronRight, CircleDashed, Clock, MoreVertical, Plus, Search, Sparkles, User } from "lucide-react";
import Link from "next/link";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";

/**
Whether every field defined by an activity's type has been answered.
This mirrors the completion rule used by the activity panel.
 */
const isActivityComplete = (activity: ActivityData): boolean => {
  const fields = activity.type.fields?.fields ?? [];
  return Object.keys(activity.data || {}).length >= fields.length;
};

/** The timestamp of the most recent activity on a registration, or 0 when it has none. */
const getLastActivityTime = (registration: RegistrationData): number =>
  registration.activities.reduce((latest, activity) => {
    const time = new Date(activity.date).getTime();
    return time > latest ? time : latest;
  }, 0);

/** The required activity types on a registration, ordered by their configured position. */
const getRequiredTasks = (registration: RegistrationData): ActivityTypeData[] =>
  registration.tasks.toSorted((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

/** The activity instance that currently represents a required task type, if one has been assigned. */
const getActivityForTask = (registration: RegistrationData, taskId: string): ActivityData | undefined =>
  registration.activities.find((activity) => activity.type.id === taskId);

/**
The required tasks on a registration that are not complete yet.
A task counts as complete once any activity of its type has every field answered.
 */
const getPendingTasks = (registration: RegistrationData): ActivityTypeData[] => {
  const completedTypeIds = new Set(
    registration.activities.filter((activity) => isActivityComplete(activity)).map((activity) => activity.type.id)
  );

  return getRequiredTasks(registration).filter((task) => !completedTypeIds.has(task.id));
};

interface ActivityPick {
  registration: RegistrationData;
  task: ActivityTypeData;
  // The assigned activity instance, when one already exists for the task.
  activity?: ActivityData;
}

/**
The next required activities across every assignee.

Assignees with the newest activity come first, and each pass of the round-robin
gives every assignee one pick before any assignee receives a second.
 */
const buildActivityPicks = (registrations: RegistrationData[]): ActivityPick[] => {
  const groups = registrations
    .map((registration) => ({
      registration,
      lastActivity: getLastActivityTime(registration),
      pending: getPendingTasks(registration)
    }))
    // Assignees without activity sort to the end, so they only fill leftover spots.
    .toSorted((a, b) => b.lastActivity - a.lastActivity);

  const picks: ActivityPick[] = [];
  const maxPending = groups.reduce((max, group) => Math.max(max, group.pending.length), 0);

  for (let index = 0; index < maxPending; index++) {
    for (const group of groups) {
      const task = group.pending[index];
      if (task) {
        picks.push({
          registration: group.registration,
          task,
          activity: getActivityForTask(group.registration, task.id)
        });
      }
    }
  }

  return picks;
};

const ProgressSearchBar = ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
  <InputGroup className="h-12 rounded-full bg-background-solid shadow-sm">
    <InputGroupAddon className="pl-4">
      <Search size={18} />
    </InputGroupAddon>
    <InputGroupInput
      placeholder="Search assignees..."
      value={value}
      onChange={(event) => onChange(event.target.value)}
      data-testid="progress-search"
    />
  </InputGroup>
);

const ProgressActivityRow = ({
  activity,
  onLog
}: {
  activity: ActivityData;
  onLog: (activity: ActivityData) => void;
}) => {
  const complete = isActivityComplete(activity);

  return (
    <HStack
      align="center"
      gap={12}
      className="cursor-pointer rounded-md border p-3 transition-colors hover:bg-muted/60"
      onClick={() => onLog(activity)}
      data-testid="progress-activity-row"
    >
      <VStack
        grow
        align="start"
        gap={2}
      >
        <HStack
          align="center"
          gap={8}
        >
          <span className="font-medium">{activity.type.name}</span>
          {complete ? (
            <Check
              size={16}
              className="text-green-600"
            />
          ) : (
            <CircleDashed
              size={14}
              className="text-warning"
            />
          )}
        </HStack>
        <small>{new Date(activity.date).toLocaleDateString()}</small>
      </VStack>
      <ChevronRight
        size={16}
        className="text-gray"
      />
    </HStack>
  );
};

const ProgressFeedCard = ({
  registration,
  onLogActivity
}: {
  registration: RegistrationData;
  onLogActivity: (registration: RegistrationData, activity: ActivityData) => void;
}) => {
  const activities = registration.activities.toSorted((a, b) => (a.type.sortOrder || 0) - (b.type.sortOrder || 0));
  const totalTasks = registration.tasks.length;
  // Count each completed activity type only once.
  const completedCount = new Set(
    registration.activities.filter((activity) => isActivityComplete(activity)).map((activity) => activity.type.id)
  ).size;

  return (
    <Card
      align="left"
      data-testid="progress-feed-card"
    >
      <CardHeader className="border-b-2 border-primary">
        <HStack
          align="center"
          gap={16}
        >
          {getProfilePhoto(registration) ? (
            <img
              src={getProfilePhoto(registration)}
              className="h-12 w-12 rounded-full object-cover"
              alt="Profile Picture"
            />
          ) : (
            <User className="h-12 w-12 text-accent-dark" />
          )}
          <VStack
            grow
            align="start"
            gap={2}
          >
            <Button
              asChild
              variant="inline"
              className="h-fit p-0"
              data-testid="progress-feed-name"
            >
              <Link href={`/manage/registrations/view/${registration.id}`}>
                <CardTitle>{getFullName(registration)}</CardTitle>
              </Link>
            </Button>
            <small>
              {registration.role?.name}
              {registration.groups.at(0)?.name ? ` in ${registration.groups.at(0)?.name}` : ""}
            </small>
          </VStack>
          <VStack
            align="end"
            gap={4}
            className="w-32"
          >
            <small data-testid="task-completion">
              {completedCount}/{totalTasks}
            </small>
            <Progress
              value={totalTasks ? (completedCount / totalTasks) * 100 : 0}
              trackVariant="light"
              completion={completedCount >= totalTasks ? "complete" : "incompleteDark"}
            />
          </VStack>
        </HStack>
      </CardHeader>
      <CardContent className="pt-4">
        {activities.length ? (
          <VStack gap={8}>
            {activities.map((activity) => (
              <ProgressActivityRow
                key={activity.id}
                activity={activity}
                onLog={(selected) => onLogActivity(registration, selected)}
              />
            ))}
          </VStack>
        ) : (
          <small className="text-muted-foreground">No activity has been logged for this assignee yet.</small>
        )}
      </CardContent>
    </Card>
  );
};

const ActivityPickBox = ({ pick }: { pick: ActivityPick }) => (
  <div className="w-full truncate text-left">
    <HStack justify="space-between">
      <small>{getFullName(pick.registration)}</small>
      {pick.task.sortOrder !== undefined && (
        <small className="text-gray">
          {pick.task.sortOrder}/{pick.registration.tasks.length}
        </small>
      )}
    </HStack>
    <small className="font-medium">{pick.task.name}</small>
  </div>
);

const AddActivityPanel = ({
  picks,
  onOpenModal,
  onQuickPick
}: {
  picks: ActivityPick[];
  onOpenModal: () => void;
  onQuickPick: (pick: ActivityPick) => void;
}) => {
  const isMobile = useIsMobile();
  const quickPicks = picks.slice(0, isMobile ? 1 : 3);
  const remainingPicks = picks.slice(quickPicks.length);

  return (
    <div
      className="rounded-t-md border border-b-0 shadow-md bg-background-solid p-4 h-24"
      data-testid="progress-add-panel"
    >
      <HStack
        grow
        align="center"
        gap={8}
      >
        <Tooltip delayDuration={400}>
          <TooltipTrigger asChild>
            <Button
              variant="success"
              onClick={onOpenModal}
              data-testid="progress-add-button"
            >
              <Plus size={32} />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Log activity</TooltipContent>
        </Tooltip>

        <div className="h-12">
          <Separator orientation="vertical" />
        </div>

        <div className="grow grid grid-cols-1 md:grid-cols-3 gap-2">
          {quickPicks.length ? (
            quickPicks.map((pick) => (
              <Button
                key={`${pick.registration.id}_${pick.task.id}`}
                variant="outline"
                size="fill"
                onClick={() => onQuickPick(pick)}
                data-testid="progress-quick-pick"
              >
                <ActivityPickBox pick={pick} />
              </Button>
            ))
          ) : (
            <small className="text-muted-foreground">No required activities right now.</small>
          )}
        </div>

        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="invisible"
              size="icon"
              data-testid="progress-more-picks"
            >
              <MoreVertical />
            </Button>
          </PopoverTrigger>
          <PopoverContent
            side="top"
            align="end"
            className="w-72"
          >
            <VStack align="center">
              <HStack
                align="center"
                className="text-gray"
              >
                <Clock size={12} />
                <small>Pending Assignments</small>
              </HStack>
              <VStack
                scrollY
                className="max-h-100 w-full"
              >
                {remainingPicks.length ? (
                  remainingPicks.map((pick) => (
                    <Button
                      key={`${pick.registration.id}_${pick.task.id}`}
                      variant="outline"
                      onClick={() => onQuickPick(pick)}
                      data-testid="progress-remaining-pick"
                    >
                      <ActivityPickBox pick={pick} />
                    </Button>
                  ))
                ) : (
                  <small className="p-2 text-muted-foreground">No more required activities.</small>
                )}
              </VStack>
            </VStack>
          </PopoverContent>
        </Popover>
      </HStack>
    </div>
  );
};

/**
Main activity picker.

Assignees are shown as circles that grow with the number of activities they have,
so the most active assignees stand out. Selecting an assignee reveals their next
required activities, and the AI dump lives at the bottom of the sheet.
 */
const LogActivityModal = ({
  registrations,
  open,
  initialRegistrationId,
  onClose,
  onSelectPick
}: {
  registrations: RegistrationData[];
  open: boolean;
  initialRegistrationId?: string;
  onClose: () => void;
  onSelectPick: (pick: ActivityPick) => void;
}) => {
  const [selectedId, setSelectedId] = useState<string | undefined>();
  const [dump, setDump] = useState("");

  useEffect(() => {
    // Reset the sheet whenever it is reopened, pre-selecting the requested assignee.
    if (open) {
      setSelectedId(initialRegistrationId);
      setDump("");
    }
  }, [open, initialRegistrationId]);

  const registration = registrations.find((registration) => registration.id === selectedId);
  const required = registration ? getRequiredTasks(registration) : [];

  const handleLogWithAi = () => {
    // The AI logging endpoint is not implemented yet, so this only acknowledges the dump.
    toast.info("Log with AI is coming soon.");
    setDump("");
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
    >
      <VStack
        grow
        scrollY
        align="center"
      >
        <VStack
          grow
          scrollY
          className="max-w-200 w-full"
          gap={16}
        >
          <VStack align="center">
            <h2>Log activity</h2>
          </VStack>

          <VStack
            scrollY
            gap={32}
          >
            <HStack
              wrap
              align="center"
              justify="center"
              gap={24}
            >
              {registrations.map((registration) => {
                const isSelected = registration.id === selectedId;

                return (
                  <VStack
                    key={registration.id}
                    align="center"
                    gap={8}
                  >
                    <div className="w-28 h-28">
                      <Button
                        variant="ghostDark"
                        size="fill"
                        onClick={() => setSelectedId(registration.id)}
                        className={`overflow-hidden rounded-full border-4 transition hover:bg-white/50 ${
                          isSelected ? "border-primary bg-background-solid" : "border-transparent hover:border-border"
                        }`}
                        data-testid="progress-modal-assignee"
                      >
                        {getProfilePhoto(registration) ? (
                          <img
                            src={getProfilePhoto(registration)}
                            className="h-full w-full object-cover"
                            alt="Profile Picture"
                          />
                        ) : (
                          <User className="h-full w-full p-4 text-accent-dark hover:text-white/80" />
                        )}
                      </Button>
                    </div>
                    <span className={isSelected ? "font-bold" : ""}>{getFullName(registration)}</span>
                  </VStack>
                );
              })}
            </HStack>

            {registration && (
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
                {required.length ? (
                  required.map((task) => {
                    const activity = getActivityForTask(registration, task.id);
                    const isComplete = activity && isActivityComplete(activity);
                    return (
                      <Button
                        key={`${registration.id}_${task.id}`}
                        variant={activity ? (isComplete ? "success" : "warning") : "outline"}
                        onClick={() =>
                          onSelectPick({
                            registration,
                            task,
                            activity
                          })
                        }
                      >
                        <span className="truncate text-sm">{task.name}</span>
                      </Button>
                    );
                  })
                ) : (
                  <small className="text-muted-foreground">This assignee has no required activities right now.</small>
                )}
              </div>
            )}
          </VStack>

          <VStack
            align="start"
            gap={8}
            className="border-t pt-4"
          >
            <HStack
              align="center"
              gap={8}
            >
              <Sparkles
                size={16}
                className="text-accent-dark"
              />
              <span className="text-sm font-semibold">Log with AI</span>
            </HStack>
            <Textarea
              placeholder="Paste anything here (emails, notes, call transcripts) and AI will log the relevant activities."
              value={dump}
              onChange={(event) => setDump(event.target.value)}
              className="h-28"
              data-testid="progress-ai-dump"
            />
            <Button
              disabled={!dump.trim()}
              onClick={handleLogWithAi}
              data-testid="progress-ai-submit"
            >
              Log with AI
            </Button>
          </VStack>
        </VStack>
      </VStack>
    </Modal>
  );
};

const ProgressDashboard = () => {
  const topbar = useContext(TopbarContext);

  const [registrations, setRegistrations] = useState<RegistrationData[] | undefined>();
  const [search, setSearch] = useState("");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [pickerRegistrationId, setPickerRegistrationId] = useState<string | undefined>();
  const [loggerTarget, setLoggerTarget] = useState<
    { registration: RegistrationData; activity: ActivityData; fromPicker: boolean } | undefined
  >();
  const creating = useRef(false);
  const self = useContext(UserContext).self;

  const fetchData = async () => {
    const result = (await execQuery(ProgressRegistrationsDocument, {}, "network-only"))?.registrations as
      RegistrationData[] | undefined;
    setRegistrations(result);
  };

  useEffect(() => {
    topbar.setPaths([{ name: "Progress" }]);
  }, []);

  useEffect(() => {
    fetchData();
  }, []);

  const filteredRegistrations = useMemo(() => {
    if (!registrations) {
      return [];
    }

    const term = search.trim().toLowerCase();
    const matched = term
      ? registrations.filter((registration) => {
          const name = getFullName(registration).toLowerCase();
          const role = registration.role?.name?.toLowerCase() ?? "";
          const groups = registration.groups.map((group) => group.name.toLowerCase()).join(" ");
          return name.includes(term) || role.includes(term) || groups.includes(term);
        })
      : registrations;

    // Assignees with recent activity first; those without activities sort last.
    return matched.toSorted((a, b) => getLastActivityTime(b) - getLastActivityTime(a));
  }, [registrations, search]);

  const picks = useMemo(() => buildActivityPicks(filteredRegistrations), [filteredRegistrations]);

  const openLogger = (registration: RegistrationData, activity: ActivityData, fromPicker = false) => {
    setAddModalOpen(false);
    setLoggerTarget({ registration, activity, fromPicker });
  };

  const openPick = async (pick: ActivityPick, fromPicker = false) => {
    // Existing incomplete activities can be logged directly.
    if (pick.activity) {
      openLogger(pick.registration, pick.activity, fromPicker);
      return;
    }

    if (creating.current) {
      return;
    }

    // The task has not been assigned yet, so create the activity before logging it.
    creating.current = true;
    try {
      const result = await execMutation(CreateActivityForRegistrationDocument, {
        typeId: pick.task.id,
        assignedToId: pick.registration.id,
        assignedById: self?.registration.id,
        date: new Date().toISOString(),
        notes: ""
      });
      const activityId = result?.activity?.create;

      if (!activityId) {
        toast.error("Could not start that activity.");
        return;
      }

      // Build the activity locally; the feed refetches once logging completes.
      openLogger(
        pick.registration,
        {
          id: activityId,
          date: new Date().toISOString(),
          assignedTo: pick.registration,
          assignedBy: self?.registration ?? pick.registration,
          type: pick.task,
          data: {}
        },
        fromPicker
      );
    } finally {
      creating.current = false;
    }
  };

  const handleLogged = () => {
    setLoggerTarget(undefined);
    fetchData();
  };

  const handleChangeType = () => {
    // Return to the picker with the same assignee selected.
    const registrationId = loggerTarget?.registration.id;
    setLoggerTarget(undefined);
    setPickerRegistrationId(registrationId);
    setAddModalOpen(true);
  };

  const handleOpenPicker = () => {
    setPickerRegistrationId(undefined);
    setAddModalOpen(true);
  };

  const handleDiscard = () => {
    // Discarding on picker returns to type selector.
    if (loggerTarget.fromPicker) {
      handleChangeType();
      return;
    }

    setLoggerTarget(undefined);
    setAddModalOpen(false);
  };

  return (
    <>
      <Modal
        open={Boolean(loggerTarget)}
        onClose={() => setLoggerTarget(undefined)}
      >
        {loggerTarget && (
          <ActivityLogger
            registration={loggerTarget.registration}
            data={loggerTarget.activity.type}
            existingActivity={loggerTarget.activity}
            onComplete={handleLogged}
            onDiscard={handleDiscard}
            onChangeType={loggerTarget.fromPicker ? handleChangeType : undefined}
          />
        )}
      </Modal>

      <LogActivityModal
        registrations={registrations ?? []}
        open={addModalOpen}
        initialRegistrationId={pickerRegistrationId}
        onClose={() => setAddModalOpen(false)}
        onSelectPick={(pick) => openPick(pick, true)}
      />

      <div className="main-content pb-0!">
        <VStack
          grow
          scrollY
          align="center"
        >
          <VStack
            grow
            scrollY
            justify="space-between"
            className="w-200 max-w-full"
            gap={16}
          >
            <ProgressSearchBar
              value={search}
              onChange={setSearch}
            />

            <VStack
              grow
              scrollY
            >
              <Skeleton
                grow
                deps={[registrations]}
                height="100%"
                width="100%"
              >
                <VStack
                  grow
                  gap={16}
                >
                  {filteredRegistrations.length ? (
                    filteredRegistrations.map((registration) => (
                      <ProgressFeedCard
                        key={registration.id}
                        registration={registration}
                        onLogActivity={openLogger}
                      />
                    ))
                  ) : (
                    <VStack
                      align="center"
                      justify="center"
                      className="p-6 text-center text-muted-foreground"
                    >
                      <User size={40} />
                      <p className="font-medium text-foreground">No assignees found</p>
                      <small>Try a different search, or check back once assignments are available.</small>
                    </VStack>
                  )}
                </VStack>
              </Skeleton>
            </VStack>

            <div>
              <AddActivityPanel
                picks={picks}
                onOpenModal={handleOpenPicker}
                onQuickPick={openPick}
              />
            </div>
          </VStack>
        </VStack>
      </div>
    </>
  );
};

export { isActivityComplete, ProgressDashboard };
