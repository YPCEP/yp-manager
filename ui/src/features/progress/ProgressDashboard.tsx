import { HStack, VStack } from "@/components/ui-custom/Flex";
import { InputPlus, InputSubmitProps } from "@/components/ui-custom/InputPlus";
import { ConfirmDialog } from "@/components/ui-custom/modal/ConfirmDialog";
import { Modal } from "@/components/ui-custom/modal/Modal";
import { Skeleton } from "@/components/ui-custom/skeleton/Skeleton";
import { KVTableList } from "@/components/ui-custom/table/KVTableList";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { AssignActivityPanel } from "@/features/management/RegistrationPanels";
import { RegistrationUploader } from "@/features/management/RegistrationUploader";
import { TopbarContext } from "@/features/navbar/Topbar";
import { getNextSteps } from "@/lib/api/ai";
import { deleteRegistrationFile, FileData, getRegistrationFiles } from "@/lib/api/uploads";
import { execMutation, execQuery } from "@/lib/graphql/client";
import { ActivityData, CommentData, RegistrationData } from "@/lib/graphql/schema";

import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import ShowByFeature from "@/components/utils/ShowByFeature";
import {
  CreateProgressCommentDocument,
  DeleteProgressCommentDocument,
  ProgressRegistrationsDocument,
  RegistrationProgressDetailQueryDocument,
  SubscribeProgressCommentDocument,
  UnsubscribeProgressCommentDocument,
  WriteActivityWithDetailsDocument
} from "@/graphql";
import { useDevice, useSearchParamsSetter } from "@/lib/hooks";
import { UserContext } from "@/lib/providers/UserProvider";
import { getFullName, getProfilePhoto } from "@/lib/registrations";
import { Bell, BellOff, Check, ChevronDown, Eye, File, Info, Pencil, Trash, User, Wrench } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useContext, useEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

const AssignmentListItem = ({
  registration,
  handleSelect
}: {
  registration: RegistrationData;
  handleSelect: (registration: RegistrationData) => void;
}) => {
  const params = useSearchParams();

  const isActive = params.get("id") == registration.id;

  const registrationName = getFullName(registration);
  const totalTasks = registration.tasks.length;
  // Get unique completed activity types.
  const completedCount = new Set(registration.activities.map((activity) => activity.type.id)).size;

  return (
    <>
      <div
        data-testid="assignment-item"
        className={`cursor-pointer rounded-sm p-2 hover:bg-blue-50 ${isActive ? "bg-blue-100" : ""}`}
        onClick={() => handleSelect(registration)}
      >
        <HStack
          align="center"
          gap={16}
        >
          {getProfilePhoto(registration) ? (
            <img
              src={registration?.data["__ProfilePhoto"]}
              className="rounded-md h-12 w-12 object-cover"
              alt="Profile Picture"
            />
          ) : (
            <User className="text-accent-dark h-12 w-12" />
          )}
          <VStack
            grow
            align="start"
            gap={2}
          >
            <CardTitle>{registrationName}</CardTitle>
            <HStack
              gap={0}
              justify="space-between"
              className="w-full"
            >
              <small>
                {registration.role.name} in {registration.groups.at(0)?.name}
              </small>
              <small data-testid="task-completion">
                {completedCount}/{totalTasks}
              </small>
            </HStack>
            <Progress
              value={(completedCount / totalTasks) * 100 + 2}
              trackVariant="light"
              completion={completedCount >= totalTasks ? "complete" : "incompleteDark"}
            />
          </VStack>
        </HStack>
      </div>
    </>
  );
};

const AssignmentList = ({ selectedId }: { selectedId?: string }) => {
  const searchParamsSetter = useSearchParamsSetter();

  const [registrations, setRegistrations] = useState<RegistrationData[] | undefined>();

  const fetchData = async () => {
    // Get all assigned registrations.

    const registrations = (await execQuery(ProgressRegistrationsDocument, {}))?.registrations as
      | RegistrationData[]
      | undefined;
    setRegistrations(registrations);
  };

  useEffect(() => {
    fetchData();
  }, [selectedId]);

  const handleSelect = (selectedRegistration?: RegistrationData) => {
    if (!selectedRegistration) {
      return;
    }

    searchParamsSetter({ id: selectedRegistration.id });
  };

  return (
    <>
      <Skeleton
        grow
        deps={[registrations]}
        height="200px"
        margin="8px"
        width="100%"
      >
        <VStack gap={0}>
          {registrations?.length === 0 ? (
            <VStack
              align="center"
              justify="center"
              className="p-6 text-center text-muted-foreground"
            >
              <User className="h-10 w-10 text-muted-foreground/60 mb-2" />
              <p className="font-medium text-foreground">No assignments found</p>
              <small>There are currently no assigned registrations to display.</small>
            </VStack>
          ) : (
            registrations?.map((registration, i) => (
              <VStack
                gap={0}
                key={registration.id}
              >
                <AssignmentListItem
                  key={registration.id}
                  registration={registration}
                  handleSelect={handleSelect}
                />
                {i < registrations?.length - 1 && <Separator />}
              </VStack>
            ))
          )}
        </VStack>
      </Skeleton>
    </>
  );
};

const ProgressAttachmentList = ({ registrationId }: { registrationId: string }) => {
  const [deleteTargetId, setDeleteTargetId] = useState<string | undefined>();
  const [files, setFiles] = useState<FileData[] | undefined>(undefined);
  const [uploaderModalOpen, setUploaderModalOpen] = useState(false);

  const fetchFiles = async () => {
    setFiles(undefined);
    const data = await getRegistrationFiles(registrationId);
    if (data) {
      setFiles(data);
    }
  };

  useEffect(() => {
    fetchFiles();
  }, [registrationId]);

  const handleDelete = async (fileId: string) => {
    await deleteRegistrationFile(fileId);

    setDeleteTargetId(undefined);
    await fetchFiles();
  };

  const getFilename = (uri: string) => {
    const parts = uri.split("/");
    const last = parts[parts.length - 1];
    // The backend adds uid- (which is 16 chars + 1).
    if (last.length > 17) {
      return last.substring(17);
    }
    return last;
  };

  return (
    <>
      <ConfirmDialog
        open={deleteTargetId !== undefined}
        title="Delete this file?"
        message="The file will be permanently removed. This is irreversible."
        confirmLabel="Delete"
        destructive
        onConfirm={() => deleteTargetId && handleDelete(deleteTargetId)}
        onCancel={() => setDeleteTargetId(undefined)}
      />
      <Modal
        open={uploaderModalOpen}
        onClose={() => setUploaderModalOpen(false)}
      >
        <RegistrationUploader
          registrationId={registrationId}
          onComplete={() => {
            setUploaderModalOpen(false);
            fetchFiles();
          }}
        />
      </Modal>
      <CardContent className="h-full pt-6 overflow-y-auto">
        <VStack gap={16}>
          <Skeleton
            deps={[files]}
            height={100}
            width="100%"
          >
            {files?.length === 0 ? (
              <VStack>
                <small className="text-center">No files attached.</small>
              </VStack>
            ) : (
              <VStack
                justify="start"
                scrollY
              >
                {files?.map((file) => (
                  <HStack
                    key={file.id}
                    gap={16}
                    justify="space-between"
                  >
                    <HStack grow>
                      <Button
                        asChild
                        variant="outline"
                        size="fill"
                      >
                        <Link
                          href={file.uri}
                          target="_blank"
                        >
                          <HStack grow>
                            <File width={20} />
                            <VStack gap={2}>
                              <span className="text-sm truncate max-w-28">{getFilename(file.uri)}</span>
                              <span className="text-xs text-gray">
                                {new Date(file.upload_date).toLocaleDateString()}
                              </span>
                            </VStack>
                          </HStack>
                        </Link>
                      </Button>
                    </HStack>
                    <HStack align="center">
                      <Button
                        variant="invisible"
                        onClick={() => setDeleteTargetId(file.id)}
                      >
                        <Trash
                          width={20}
                          height={20}
                          className="text-destructive"
                        />
                      </Button>
                    </HStack>
                  </HStack>
                ))}
              </VStack>
            )}
          </Skeleton>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setUploaderModalOpen(true)}
          >
            Upload Attachment
          </Button>
        </VStack>
      </CardContent>
    </>
  );
};

const ProgressCommentList = ({ registration, onUpdate }: { registration: RegistrationData; onUpdate: () => void }) => {
  const [deleteCommentId, setDeleteCommentId] = useState<string | undefined>();
  const self = useContext(UserContext).self;
  const params = useSearchParams();

  const boxRef = useRef<HTMLTextAreaElement>(null);

  // Focus on comment textarea when tab is changed.
  useEffect(() => {
    // Use timeout to handle conflict with tab switching. There's probably a better way.
    setTimeout(() => {
      boxRef.current?.focus();
    }, 100);
  }, [params, boxRef.current]);

  const handleComment = async (event: InputSubmitProps) => {
    await execMutation(CreateProgressCommentDocument, { registrationId: registration.id, content: event.target.value });
    onUpdate();
  };

  const handleDeleteComment = async (commentId?: string) => {
    if (!commentId) {
      return;
    }

    await execMutation(DeleteProgressCommentDocument, { id: commentId });

    setDeleteCommentId(undefined);
    onUpdate();
  };

  const handleToggleSubscription = async () => {
    const isSubscribed = registration.isCommentSubscribed;
    const mutation = isSubscribed ? UnsubscribeProgressCommentDocument : SubscribeProgressCommentDocument;

    await execMutation(mutation, { id: registration.id });
    onUpdate();
  };

  return (
    <>
      <ConfirmDialog
        open={deleteCommentId !== undefined}
        title="Delete this comment?"
        message="The comment will be permanently removed for everyone."
        confirmLabel="Delete"
        destructive
        onConfirm={() => handleDeleteComment(deleteCommentId)}
        onCancel={() => setDeleteCommentId(undefined)}
      />
      <CardContent className="h-full pt-6 overflow-y-auto">
        <VStack>
          <VStack>
            <HStack align="center">
              <InputPlus
                ref={boxRef}
                placeholder="Type comment here..."
                actionLabel="Add"
                onSubmit={handleComment}
                multiline
              />
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleToggleSubscription}
                  >
                    <span className={registration.isCommentSubscribed ? "text-accent" : "text-gray"}>
                      {registration.isCommentSubscribed ? <Bell width={20} /> : <BellOff width={20} />}
                    </span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  {registration.isCommentSubscribed
                    ? "Click to unsubscribe from comments"
                    : "Click to subscribe to new comments"}
                </TooltipContent>
              </Tooltip>
            </HStack>
            <HStack
              align="center"
              justify="center"
              gap={4}
            >
              <Info size={14} />
              <small>Commenting will not notify this registrant</small>
            </HStack>
          </VStack>

          {registration.comments?.map((comment: CommentData) => {
            const dateString = comment.date ? new Date(comment.date).toLocaleString() : null;

            return (
              <HStack
                key={comment.id}
                gap={0}
              >
                <div className="text-left mt-5">
                  <div>
                    <small>
                      <b>
                        {comment.commenter?.firstName || "Unknown Commenter"} {comment.commenter?.lastName || ""}
                      </b>
                    </small>
                  </div>
                  <div>
                    <small>{dateString}</small>
                  </div>
                  <p className="mt-2 wrap-anywhere whitespace-pre-wrap">{comment.content}</p>
                </div>
                {comment.commenter.id == self?.id && (
                  <div className="my-auto ms-auto">
                    <Button
                      variant="invisible"
                      onClick={() => setDeleteCommentId(comment.id)}
                    >
                      <Trash
                        width={20}
                        height={20}
                        className="text-destructive"
                      />
                    </Button>
                  </div>
                )}
              </HStack>
            );
          })}
        </VStack>
      </CardContent>
    </>
  );
};

const ProgressActivityAccordion = ({
  activity,
  title,
  onUpdate
}: {
  activity: ActivityData;
  title?: string;
  onUpdate: () => void;
}) => {
  const task = activity.type;
  const hasCompletedAll = activity && Object.keys(activity.data || {}).length === (task.fields?.fields?.length || 0);

  const [notes, setNotes] = useState(activity?.notes || "");

  useEffect(() => {
    setNotes(activity?.notes || "");
  }, [activity?.notes]);

  const handleSave = async (event?: InputSubmitProps) => {
    const finalNotes = event ? event.target.value : notes;
    const currentDate = new Date().toISOString();
    const activityData = activity?.data || {};

    await execMutation(WriteActivityWithDetailsDocument, {
      activityId: activity.id,
      data: activityData,
      notes: finalNotes,
      date: currentDate
    });

    onUpdate();
  };

  return (
    <AccordionItem value={activity.id}>
      <AccordionTrigger className="mx-4">
        <HStack className="font-bold text-accent-dark">
          {title || task.name}
          {hasCompletedAll && (
            <Check
              size={16}
              className="text-green-600"
            />
          )}
        </HStack>
      </AccordionTrigger>
      <AccordionContent className="px-4 pb-4">
        <VStack gap={16}>
          {task.description && (
            <VStack>
              <span className="text-sm font-semibold">Description</span>
              <div className="markdown-container bg-muted p-2 rounded-sm">
                <Markdown
                  components={{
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
            </VStack>
          )}

          {(task.fields.fields?.length || 0) > 0 && (
            <VStack>
              <span className="text-sm font-semibold">Responses</span>
              <VStack className=" bg-muted p-2 rounded-sm">
                {task.fields.fields?.map((field: string) => {
                  const isComplete = Object.keys(activity.data || {}).includes(field);
                  return (
                    <VStack
                      key={field}
                      gap={2}
                    >
                      <HStack
                        gap={8}
                        align="center"
                      >
                        <span className="text-sm font-medium">{field}</span>
                        {isComplete && (
                          <Check
                            size={16}
                            className="text-green-600"
                          />
                        )}
                      </HStack>
                      {isComplete && <span className="text-muted-foreground">{activity.data?.[field]}</span>}
                    </VStack>
                  );
                })}
              </VStack>
            </VStack>
          )}

          <VStack gap={4}>
            <span className="text-sm font-semibold">Notes</span>
            <InputPlus
              placeholder="Add your notes here..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              actionLabel="Save Notes"
              onSubmit={handleSave}
              multiline
            />
          </VStack>
        </VStack>
      </AccordionContent>
    </AccordionItem>
  );
};

const ProgressActivitiesTab = ({
  registration,
  onUpdate
}: {
  registration: RegistrationData;
  onUpdate: () => void;
}) => {
  const activities = registration.activities || [];

  return (
    <CardContent className="overflow-y-auto">
      {activities.length ? (
        <>
          <Accordion
            type="multiple"
            className="w-full border border-b-0 rounded"
          >
            {(() => {
              // Keep track of which activity types we've seen, so we can add parentheses for the index.
              const visitedActivityTypes: string[] = [];

              return activities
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

                  return (
                    <ProgressActivityAccordion
                      key={activity.id}
                      activity={activity}
                      title={title}
                      onUpdate={onUpdate}
                    />
                  );
                });
            })()}
          </Accordion>
        </>
      ) : (
        <small className="text-center">No activities have been assigned yet.</small>
      )}
    </CardContent>
  );
};

const ProgressPanel = ({ registrationId }: { registrationId: string }) => {
  const isMobile = useDevice().mobile;
  const searchParamsSetter = useSearchParamsSetter();
  const searchParams = useSearchParams();

  const [nextSteps, setNextSteps] = useState<string | undefined>();
  const [tab, setTab] = useState<string | undefined>();
  const [registration, setRegistration] = useState<RegistrationData | undefined>();
  const [assignActivityPanelOpen, setAssignActivityPanelOpen] = useState(false);

  const fetchData = async () => {
    const registration = (
      await execQuery(RegistrationProgressDetailQueryDocument, { id: registrationId }, "network-only")
    )?.registration as RegistrationData | undefined;
    setRegistration(registration);

    // Regenerate summary.
    setNextSteps(undefined);
    const steps = await getNextSteps(registrationId);
    setNextSteps(steps);
  };

  useEffect(() => {
    const tab = searchParams.get("tab") || "overview";
    setTab(tab);
  }, [searchParams]);

  // Add tab to search params on change.
  useEffect(() => {
    if (!tab) {
      return;
    }

    searchParamsSetter({ tab: tab });
  }, [tab]);

  useEffect(() => {
    fetchData();
  }, [registrationId]);

  return (
    <>
      <Modal
        open={assignActivityPanelOpen}
        onClose={() => setAssignActivityPanelOpen(false)}
      >
        {registration && (
          <AssignActivityPanel
            registration={registration}
            onComplete={() => {
              setAssignActivityPanelOpen(false);
              fetchData();
            }}
          />
        )}
      </Modal>
      <Skeleton
        grow
        deps={[registration]}
        height="100%"
      >
        <Card
          align="left"
          className="overflow-y-auto"
        >
          <CardHeader>
            {isMobile ? (
              <VStack gap={16}>
                <HStack
                  align="center"
                  gap={16}
                >
                  {getProfilePhoto(registration) ? (
                    <img
                      src={registration?.data["__ProfilePhoto"]}
                      className="rounded-md h-12 w-12 object-cover"
                      alt="Profile Picture"
                    />
                  ) : (
                    <User className="text-accent-dark h-12 w-12" />
                  )}
                  <VStack
                    grow
                    align="start"
                  >
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="ghostDark"
                          className="px-1 py-0 h-auto"
                        >
                          <HStack align="center">
                            <h2>{getFullName(registration)}</h2>
                            <ChevronDown size={20} />
                          </HStack>
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent
                        className="p-2"
                        align="start"
                      >
                        <VStack
                          scrollY
                          className="max-h-150"
                        >
                          <AssignmentList selectedId={registrationId} />
                        </VStack>
                      </PopoverContent>
                    </Popover>
                    <Badge variant={registration?.status == "active" ? "success" : "default"}>
                      {registration?.status
                        ? `${registration.status[0].toUpperCase()}${registration.status.slice(1)}`
                        : ""}
                    </Badge>
                  </VStack>
                </HStack>
                <HStack
                  gap={8}
                  align="center"
                  wrap
                >
                  <Button
                    size="sm"
                    onClick={() => setAssignActivityPanelOpen(true)}
                  >
                    Assign Activity
                    <Pencil size={16} />
                  </Button>

                  <Tooltip delayDuration={400}>
                    <TooltipTrigger asChild>
                      <Button
                        asChild
                        size="sm"
                        variant="ghostDark"
                      >
                        <Link href={`/progress/${registrationId}`}>
                          <Eye size={16} />
                        </Link>
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>View as assignee</TooltipContent>
                  </Tooltip>

                  <ShowByFeature feature="managepanel">
                    <Tooltip delayDuration={400}>
                      <TooltipTrigger asChild>
                        <Button
                          asChild
                          size="sm"
                          variant="ghostDark"
                        >
                          <Link href={`/manage/registrations/view/${registrationId}`}>
                            <Wrench size={14} />
                          </Link>
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Manage full registration</TooltipContent>
                    </Tooltip>
                  </ShowByFeature>
                </HStack>
              </VStack>
            ) : (
              <HStack
                align="center"
                gap={16}
              >
                {getProfilePhoto(registration) ? (
                  <img
                    src={registration?.data["__ProfilePhoto"]}
                    className="rounded-md h-16 w-16 object-cover"
                    alt="Profile Picture"
                  />
                ) : (
                  <User className="text-accent-dark h-16 w-16" />
                )}
                <VStack
                  grow
                  align="start"
                >
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="ghostDark"
                        className="px-1 py-0 h-auto"
                      >
                        <HStack align="center">
                          <h2>{getFullName(registration)}</h2>
                          <ChevronDown size={20} />
                        </HStack>
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent
                      className="w-120 p-2"
                      align="start"
                    >
                      <VStack
                        scrollY
                        className="max-h-150"
                      >
                        <AssignmentList selectedId={registrationId} />
                      </VStack>
                    </PopoverContent>
                  </Popover>
                  <Badge variant={registration?.status == "active" ? "success" : "default"}>
                    {registration?.status
                      ? `${registration.status[0].toUpperCase()}${registration.status.slice(1)}`
                      : ""}
                  </Badge>
                </VStack>
                <HStack
                  gap={8}
                  align="center"
                  className="ml-auto"
                >
                  <Button
                    size="sm"
                    onClick={() => setAssignActivityPanelOpen(true)}
                  >
                    Assign Activity
                    <Pencil size={16} />
                  </Button>

                  <Tooltip delayDuration={400}>
                    <TooltipTrigger asChild>
                      <Button
                        asChild
                        size="sm"
                        variant="ghostDark"
                      >
                        <Link href={`/progress/${registrationId}`}>
                          <Eye size={16} />
                        </Link>
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>View as assignee</TooltipContent>
                  </Tooltip>

                  <ShowByFeature feature="managepanel">
                    <Tooltip delayDuration={400}>
                      <TooltipTrigger asChild>
                        <Button
                          asChild
                          size="sm"
                          variant="ghostDark"
                        >
                          <Link href={`/manage/registrations/view/${registrationId}`}>
                            <Wrench size={14} />
                          </Link>
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Manage full registration</TooltipContent>
                    </Tooltip>
                  </ShowByFeature>
                </HStack>
              </HStack>
            )}
          </CardHeader>

          <Tabs
            value={tab}
            onValueChange={setTab}
            className="bg-accent-dark p-2"
          >
            <TabsList className="bg-transparent h-fit">
              <HStack
                wrap
                scrollX={isMobile}
              >
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="registration">Registration</TabsTrigger>
                <TabsTrigger value="activities">Activities</TabsTrigger>
                <TabsTrigger value="files">Files</TabsTrigger>
                <TabsTrigger value="comments">Comments</TabsTrigger>
              </HStack>
            </TabsList>
          </Tabs>

          {tab == "overview" && (
            <CardContent className="overflow-y-auto">
              <Skeleton
                deps={[nextSteps]}
                width="100%"
                height={400}
                margin={8}
              >
                <div className="markdown-container">
                  <Markdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      // Open links in new tab.
                      a: ({ children, ...props }) => {
                        props.target = "_blank";
                        props.rel = "noopener noreferrer";
                        return <a {...props}>{children}</a>;
                      }
                    }}
                  >
                    {nextSteps}
                  </Markdown>
                </div>
              </Skeleton>
            </CardContent>
          )}
          {tab == "registration" && (
            <VStack
              grow
              scrollY
            >
              <KVTableList
                hideHeader
                editable={false}
                data={registration?.data}
              />
            </VStack>
          )}
          {tab == "activities" && registration && (
            <ProgressActivitiesTab
              registration={registration}
              onUpdate={() => fetchData()}
            />
          )}
          {tab == "files" && registration && <ProgressAttachmentList registrationId={registration.id} />}
          {tab == "comments" && registration && (
            <ProgressCommentList
              registration={registration}
              onUpdate={() => fetchData()}
            />
          )}
        </Card>
      </Skeleton>
    </>
  );
};

const ProgressDashboard = () => {
  const isMobile = useDevice().mobile;
  const topbar = useContext(TopbarContext);

  const params = useSearchParams();
  const registrationId = params.get("id");

  useEffect(() => {
    topbar.setPaths([{ name: "Progress" }]);
  }, []);

  return (
    <>
      <div className="main-content">
        <VStack
          grow
          scrollY
        >
          {registrationId ? (
            <ProgressPanel registrationId={registrationId} />
          ) : (
            <VStack
              align="center"
              justify="center"
              grow
            >
              <p>Select an assignment to view details.</p>
              <Card>
                <CardHeader
                  className={isMobile ? "w-full max-h-150 overflow-y-auto" : "w-120 max-h-150 overflow-y-auto"}
                >
                  <AssignmentList />
                </CardHeader>
              </Card>
            </VStack>
          )}
        </VStack>
      </div>
    </>
  );
};

export { ProgressDashboard };
