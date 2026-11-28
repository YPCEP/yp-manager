"use client";

import { HStack, VStack } from "@/components/ui-custom/Flex";
import { Modal } from "@/components/ui-custom/modal/Modal";
import { Skeleton } from "@/components/ui-custom/skeleton/Skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import ShowByFeature from "@/components/utils/ShowByFeature";
import { TopbarContext } from "@/features/navbar/Topbar";
import {
  CreateActivityForRegistrationDocument,
  GetRegistrationActivitiesDocument,
  WriteActivityWithDetailsDocument
} from "@/graphql";
import { execMutation, execQuery } from "@/lib/graphql/client";
import { ActivityData, ActivityTypeData, RegistrationData } from "@/lib/graphql/schema";
import { UserContext } from "@/lib/providers/UserProvider";
import { getFullName } from "@/lib/registrations";
import { Check } from "lucide-react";
import Link from "next/link";
import { useContext, useEffect, useState } from "react";
import Markdown from "react-markdown";
import { toast } from "react-toastify";

const ActivityLogger = ({
  registration,
  data,
  assignedById,
  onComplete,
  onDiscard,
  onChangeType,
  existingActivity
}: {
  registration?: RegistrationData;
  data?: ActivityTypeData;
  assignedById?: string;
  onComplete: () => void;
  onDiscard?: () => void;
  onChangeType?: () => void;
  existingActivity?: ActivityData;
}) => {
  const [responseData, setResponseData] = useState<Record<string, string | undefined>>(existingActivity?.data || {});
  const [noteContents, setNoteContents] = useState<string | undefined>(existingActivity?.notes);

  // Handle data update.
  const handleUpdate = (key: string, value: string) => {
    const newData = { ...responseData, [key]: value };

    // If empty, remove from data.
    if (value == "") {
      delete newData[key];
    }

    setResponseData(newData);
  };

  const handleSave = async () => {
    if (!data || !registration) {
      return;
    }

    const now = new Date().toISOString();

    // Create the activity on the first save so discarded drafts leave no record.
    let activityId = existingActivity?.id;
    if (!activityId) {
      const created = await execMutation(CreateActivityForRegistrationDocument, {
        typeId: data.id,
        assignedToId: registration.id,
        assignedById: assignedById,
        date: now,
        notes: ""
      });
      activityId = created?.activity?.create ?? undefined;

      if (!activityId) {
        toast.error("Failed to log activity. Do you have permission?");
        return;
      }
    }

    const response = (
      await execMutation(WriteActivityWithDetailsDocument, {
        activityId,
        data: responseData,
        notes: noteContents,
        date: existingActivity?.date ?? now
      })
    )?.activity as boolean | undefined;

    if (!response) {
      toast.error("Failed to log activity. Do you have permission?");
      return;
    }

    toast.success(`Activity ${existingActivity ? "updated" : "logged"} successfully`);
    onComplete();
  };

  return (
    <>
      <VStack
        height="100%"
        align="center"
        scrollY
      >
        <VStack
          grow
          gap={16}
          justify="center"
          className="max-w-240"
          scrollY
        >
          <VStack
            gap={4}
            className="text-center"
            align="center"
          >
            <h2>
              {getFullName(registration)}
              {existingActivity && ` - ${new Date(existingActivity.date).toLocaleDateString()}`}
            </h2>
            <h1>
              {data?.name}
              {existingActivity && (
                <Tooltip>
                  {"\t"}
                  <TooltipTrigger>
                    <Badge variant="warning">
                      <span className="text-lg">Duplicate</span>
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent>This activity has already been started or completed</TooltipContent>
                </Tooltip>
              )}
            </h1>
            {onChangeType && (
              <Button
                size="sm"
                variant="invisible"
                onClick={() => onChangeType()}
              >
                <u> Change activity type</u>
              </Button>
            )}
          </VStack>
          <HStack scrollY>
            <Card
              align="left"
              className="min-h-fit"
            >
              <CardContent>
                <div className="grid lg:grid-cols-2 gap-8">
                  <VStack gap={16}>
                    <VStack>
                      <h2 className="text-accent-dark">
                        <b>Responses</b>
                      </h2>
                      {data?.fields["fields"]?.map((name: string, i) => {
                        return (
                          <VStack
                            key={name}
                            data-testid="activity-field-container"
                            data-field-name={name}
                          >
                            <span>{name}</span>
                            <Input
                              autoFocus={i == 0}
                              placeholder="Type here..."
                              value={responseData[name] || ""}
                              onChange={(e) => handleUpdate(name, e.target.value)}
                              data-testid="activity-field"
                            />
                          </VStack>
                        );
                      })}
                    </VStack>
                    <small>
                      Activity will show as completed when all responses are answered. Partial responses are still
                      saved.
                    </small>
                    <HStack>
                      <Button
                        onClick={handleSave}
                        size="fill"
                        data-testid="save-activity-button"
                      >
                        Save activity
                      </Button>
                      <Button
                        onClick={() => onDiscard?.()}
                        size="fill"
                        variant="outline"
                        data-testid="discard-button"
                      >
                        Discard changes
                      </Button>
                    </HStack>
                  </VStack>
                  <VStack gap={32}>
                    <VStack gap={16}>
                      <h2 className="text-accent-dark">
                        <b>Activity description</b>
                      </h2>
                      <div className="markdown-container">
                        <Markdown
                          components={{
                            // Open links in new tab.
                            a: ({ children, ...props }) => {
                              props.target = "_blank";
                              props.rel = "noopener noreferrer";
                              return <a {...props}>{children}</a>;
                            }
                          }}
                        >
                          {data?.description}
                        </Markdown>
                      </div>
                    </VStack>
                    <VStack gap={16}>
                      <h2 className="text-accent-dark">
                        <b>Assigner notes</b>
                      </h2>
                      <textarea
                        value={noteContents}
                        onChange={(e) => {
                          setNoteContents(e.target.value as string | undefined);
                        }}
                        placeholder="Write notes here..."
                        className="bg-muted rounded-md text-sm p-2 min-h-32"
                      />
                    </VStack>
                  </VStack>
                </div>
              </CardContent>
            </Card>
          </HStack>
        </VStack>
      </VStack>
    </>
  );
};
const ProgressActivityList = ({ registrationId }: { registrationId: string }) => {
  const self = useContext(UserContext).self;
  const [registration, setRegistration] = useState<RegistrationData | undefined>();
  const [selectedActivity, setSelectedActivity] = useState<ActivityData | undefined>();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const topbar = useContext(TopbarContext);

  const fetchData = async () => {
    const result = await execQuery(GetRegistrationActivitiesDocument, { id: registrationId }, "no-cache");
    setRegistration(result?.registration as RegistrationData | undefined);
  };

  useEffect(() => {
    fetchData();
  }, [registrationId]);

  useEffect(() => {
    if (registration) {
      topbar.setPaths([
        { name: "Progress", url: "/progress" },
        {
          name: getFullName(registration),
          url: `/progress?id=${registration.id}`
        },
        { name: "Activities" }
      ]);
    }
  }, [registration]);

  const handleOpenLogger = (activity: ActivityData) => {
    setSelectedActivity(activity);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    fetchData();
  };

  return (
    <>
      <Modal
        open={isModalOpen}
        onClose={handleCloseModal}
      >
        {selectedActivity && registration && (
          <ActivityLogger
            registration={registration}
            data={registration.tasks.find((t) => t.id === selectedActivity.type.id)}
            existingActivity={selectedActivity}
            onComplete={handleCloseModal}
          />
        )}
      </Modal>
      <div className="main-content">
        <Skeleton
          deps={[registration]}
          height={500}
          width="60%"
        >
          <VStack gap={24}>
            <div data-testid="progress-activities-header">
              <h1>
                Activities for&nbsp;
                {self?.role.features.includes("managepanel") ? (
                  <Link
                    href={`/profile/${registration?.id}`}
                    className="text-accent-dark hover:underline"
                  >
                    {getFullName(registration)}
                  </Link>
                ) : (
                  <span className="text-accent-dark">{getFullName(registration)}</span>
                )}
              </h1>
              <h2>Complete the activities below to track your progress.</h2>
            </div>

            <VStack
              gap={24}
              className="lg:w-3/5"
            >
              {(() => {
                // Keep track of which activity types we've seen, so we can add parentheses for the index.
                const visitedActivityTypes: string[] = [];

                return registration?.activities
                  .toSorted((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
                  .map((activity) => {
                    const task = activity.type;

                    // Track type, so we know how many times it was used.
                    const typeId = task.id;
                    visitedActivityTypes.push(typeId);

                    // If it's duplicate, add the index in parentheses.
                    const duplicateIndex = visitedActivityTypes.filter((id) => id == typeId).length;
                    const isDuplicate = duplicateIndex > 1;
                    const title = isDuplicate ? `${task.name} (${duplicateIndex})` : task.name;

                    const isCompleted = Object.keys(activity.data || {}).length == (task.fields.fields?.length || 0);

                    return (
                      <Card
                        key={activity.id}
                        align="left"
                        data-testid="activity-card"
                      >
                        <CardHeader>
                          <HStack
                            justify="space-between"
                            align="start"
                            gap={16}
                          >
                            <div className="space-y-1">
                              <CardTitle className="text-xl">{title}</CardTitle>
                              <div className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                                {task.category}
                              </div>
                            </div>
                            {isCompleted ? (
                              <Badge variant="success">Completed</Badge>
                            ) : (
                              <Badge variant="warning">Incomplete</Badge>
                            )}
                          </HStack>
                        </CardHeader>
                        <CardContent>
                          <div className="markdown-container">
                            <Markdown
                              components={{
                                // Open links in new tab.
                                a: ({ children, ...props }) => {
                                  props.target = "_blank";
                                  props.rel = "noopener noreferrer";
                                  return <a {...props}>{children}</a>;
                                }
                              }}
                            >
                              {task.description}
                            </Markdown>
                          </div>
                          {task.fields?.fields && task.fields.fields.length > 0 && (
                            <VStack className="bg-muted/60 p-4 rounded-md">
                              <span className="text-sm font-semibold">Information required:</span>
                              <ul className="list-disc list-insid text-sm ml-4">
                                {task.fields.fields.map((field: string) => {
                                  const isComplete = Object.keys(activity.data || {}).includes(field);
                                  return (
                                    <div key={field}>
                                      <HStack
                                        gap={4}
                                        align="center"
                                      >
                                        <li className={isComplete ? "text-foreground/80" : ""}>{field}</li>
                                        {isComplete && (
                                          <Check
                                            size={16}
                                            className="stroke-green-700"
                                          />
                                        )}
                                      </HStack>
                                      {isComplete && (
                                        <span className="text-accent-dark font-bold">{activity.data?.[field]}</span>
                                      )}
                                    </div>
                                  );
                                })}
                              </ul>
                            </VStack>
                          )}
                          {activity.notes?.trim() && (
                            <VStack className="bg-yellow-200/30 p-4 rounded-md">
                              {
                                <div key={activity.id}>
                                  <span className="text-sm">
                                    On&nbsp;
                                    <span className="font-bold">{new Date(activity.date).toLocaleDateString()}</span>
                                    ,&nbsp;
                                    <span className="font-bold">
                                      {"name" in activity.assignedBy
                                        ? activity.assignedBy.name
                                        : getFullName(activity.assignedBy)}
                                    </span>
                                    &nbsp;wrote:
                                  </span>
                                  <div className="border-l border-l-gray/80 ps-2 my-2">{activity.notes}</div>
                                </div>
                              }
                            </VStack>
                          )}
                        </CardContent>
                        <ShowByFeature feature="activity_management">
                          <CardFooter>
                            <Button
                              size="sm"
                              data-testid="activity-log-button"
                              onClick={() => handleOpenLogger(activity)}
                              variant={isCompleted ? "outline" : "default"}
                            >
                              {isCompleted ? "Edit Activity" : "Log Activity"}
                            </Button>
                          </CardFooter>
                        </ShowByFeature>
                      </Card>
                    );
                  });
              })()}
            </VStack>
          </VStack>
        </Skeleton>
      </div>
    </>
  );
};
export { ActivityLogger, ProgressActivityList };
