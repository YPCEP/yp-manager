import { HStack, VStack } from "@/components/ui-custom/Flex";
import { ConfirmDialog } from "@/components/ui-custom/modal/ConfirmDialog";
import { Modal } from "@/components/ui-custom/modal/Modal";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import ShowByFeature from "@/components/utils/ShowByFeature";
import { AssignmentPanel } from "@/features/management/AssignmentPanel";
import { RegistrationEmails } from "@/features/management/registration-detail/RegistrationEmails";
import { RegistrationComments } from "@/features/management/RegistrationComments";
import { RegistrationFileBrowser } from "@/features/management/RegistrationFileBrowser";
import { AssignActivityPanel, AssignmentInvitationPanel } from "@/features/management/RegistrationPanels";
import { RegistrationUploader } from "@/features/management/RegistrationUploader";
import {
  ActivityListDeleteActivityDocument,
  AddSupervisorAssignmentDocument,
  DeleteInvitationDocument,
  RegistrationDetailRemoveSupervisorDocument,
  RegistrationDetailWriteRoleDocument,
  RegistrationDetailWriteStatusDocument,
  ReviewDetailDeleteAssignmentDocument,
  ReviewDetailWriteGroupDocument,
  ReviewGroupsQueryDocument,
  RoleListQueryDocument
} from "@/graphql";
import { createAssignmentInvitation } from "@/lib/api/invite";
import { execMutation, execQuery } from "@/lib/graphql/client";
import {
  ActivityData,
  AssignmentData,
  GroupData,
  PendingInvitationData,
  RegistrationData,
  RoleData
} from "@/lib/graphql/schema";
import { UserContext } from "@/lib/providers/UserProvider";
import { getFirstName, getFullName } from "@/lib/registrations";
import {
  Activity,
  Clock,
  Earth,
  Handshake,
  IdCardLanyard,
  Link2,
  Pencil,
  Play,
  ScrollText,
  Send,
  Stars,
  Upload,
  UserRoundX,
  X
} from "lucide-react";
import Link from "next/link";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";

const RegistrationActions = ({
  registrationData,
  onAction
}: {
  registrationData: RegistrationData;
  onAction: () => void;
}) => {
  const self = useContext(UserContext).self;

  // Radix reads a virtual anchor ref only when the anchor mounts, so changing a ref
  // alone does not update descendants. Store the element in state so the popover
  // re-renders with the sidebar anchor once it attaches.
  const [panelElement, setPanelElement] = useState<HTMLDivElement | null>(null);
  const panelRef = useMemo(() => ({ current: panelElement }), [panelElement]);

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignActivityModalOpen, setAssignActivityModalOpen] = useState(false);
  const [uploaderModalOpen, setUploaderModalOpen] = useState(false);
  const [assignInviteModalOpen, setAssignInviteModalOpen] = useState(false);

  // Which guarded action is pending confirmation, if any.
  const [confirmAction, setConfirmAction] = useState<
    "deleteAssignment" | "deleteActivity" | "changeGroup" | "changeRole" | "resendInvite" | "deleteInvite" | undefined
  >();

  // The id or invite payload the pending action will run against.
  const pendingIdRef = useRef<string | undefined>(undefined);
  const pendingInviteRef = useRef<PendingInvitationData | undefined>(undefined);

  const [groups, setGroups] = useState<GroupData[] | undefined>();
  const [roles, setRoles] = useState<RoleData[] | undefined>();

  const flags = registrationData.role?.flags;

  const supervisors = registrationData.assignments.filter((a) => a.type == "supervisor");
  const isSupervised = supervisors.find((a) => a.parent?.id == self?.registration.id);

  const syncData = async () => {
    if (self?.role.features.includes("allgroups")) {
      const newGroups = (await execQuery(ReviewGroupsQueryDocument))?.groups as GroupData[] | undefined;
      setGroups(newGroups);
    }

    if (self?.role.canWriteIds && self.role.canWriteIds.length > 0) {
      const newRoles = (await execQuery(RoleListQueryDocument))?.roles as RoleData[] | undefined;
      setRoles(newRoles?.filter((role) => self?.role.canWriteIds.includes(role.id)));
    }
  };

  useEffect(() => {
    syncData();
  }, [registrationData]);

  const handleToggleSupervision = async () => {
    if (!self) {
      return;
    }

    // Remove self as supervisor.
    // Loop just in case of duplicates.
    if (isSupervised) {
      const ownSupervisionAssignments = supervisors.filter((a) => a.parent?.id == self?.registration.id);
      for (const assignment of ownSupervisionAssignments) {
        const response = (await execMutation(RegistrationDetailRemoveSupervisorDocument, { id: assignment.id }))
          ?.assignment as boolean | undefined;
        if (response) {
          toast.success("You are no longer a supervisor.");
        } else {
          toast.error("Failed to remove you as supervisor.");
        }
      }
    }

    // Add self as supervisor.
    else {
      const response = (
        await execMutation(AddSupervisorAssignmentDocument, {
          parentId: self.registration.id,
          childId: registrationData.id
        })
      )?.assignment as string | undefined;
      if (response) {
        toast.success("You are now a supervisor.");
      } else {
        toast.error("Failed to add you as supervisor.");
      }
    }

    onAction();
  };

  const handleDeleteAssignment = async (assignmentId?: string) => {
    if (!assignmentId) {
      return;
    }

    await execMutation(ReviewDetailDeleteAssignmentDocument, { id: assignmentId });

    setConfirmAction(undefined);
    onAction();
  };

  const handleDeleteActivity = async (activityId?: string) => {
    if (!activityId) {
      return;
    }

    await execMutation(ActivityListDeleteActivityDocument, { id: activityId });

    setConfirmAction(undefined);
    onAction();
  };

  const handleChangeStatus = async (value: string) => {
    if (!registrationData) {
      return;
    }

    await execMutation(RegistrationDetailWriteStatusDocument, { id: registrationData.id, status: value });

    onAction();
  };

  const handleChangeGroup = async (value?: string) => {
    if (!registrationData || !value) {
      return;
    }

    await execMutation(ReviewDetailWriteGroupDocument, { id: registrationData.id, group: value });

    setConfirmAction(undefined);
    onAction();
  };

  const handleChangeRole = async (value?: string) => {
    if (!registrationData || !value) {
      return;
    }

    await execMutation(RegistrationDetailWriteRoleDocument, { id: registrationData.id, role: value });

    setConfirmAction(undefined);
    onAction();
  };

  const handleResendInvite = async (invite: PendingInvitationData) => {
    const result = await createAssignmentInvitation({
      first_name: invite.firstName,
      last_name: invite.lastName,
      email: invite.email,
      registration_id: registrationData.id,
      role: invite.role
    });

    if (!result) {
      toast.error("Could not resend invite.");
      return;
    }

    toast.success("Invitation resent!");
    setConfirmAction(undefined);
    onAction();
  };

  const handleDeleteInvite = async (inviteId?: string) => {
    if (!inviteId) {
      return;
    }
    await execMutation(DeleteInvitationDocument, { id: inviteId });

    setConfirmAction(undefined);
    onAction();
  };

  return (
    <>
      <ConfirmDialog
        open={confirmAction !== undefined}
        title={
          confirmAction === "deleteAssignment"
            ? "Delete this assignment?"
            : confirmAction === "deleteActivity"
              ? "Delete this activity?"
              : confirmAction === "changeGroup"
                ? "Change the group?"
                : confirmAction === "changeRole"
                  ? "Change the role?"
                  : confirmAction === "resendInvite"
                    ? "Resend this invite?"
                    : "Delete this invite?"
        }
        message={
          confirmAction === "deleteAssignment"
            ? "The young professional will no longer be matched with this coach."
            : confirmAction === "deleteActivity"
              ? "This activity, including its notes and attachments, will be permanently removed."
              : confirmAction === "changeGroup"
                ? "This may change which group leaders can access this registration."
                : confirmAction === "changeRole"
                  ? "The registration will move to the new role, changing what it can see and do."
                  : confirmAction === "resendInvite"
                    ? "A new invitation email will be sent to this address."
                    : "This pending invitation will be permanently removed."
        }
        confirmLabel={confirmAction === "resendInvite" ? "Resend" : "Confirm"}
        destructive={
          confirmAction === "deleteAssignment" || confirmAction === "deleteActivity" || confirmAction === "deleteInvite"
        }
        onConfirm={() => {
          if (confirmAction === "deleteAssignment") {
            handleDeleteAssignment(pendingIdRef.current);
          } else if (confirmAction === "deleteActivity") {
            handleDeleteActivity(pendingIdRef.current);
          } else if (confirmAction === "changeGroup") {
            handleChangeGroup(pendingIdRef.current);
          } else if (confirmAction === "changeRole") {
            handleChangeRole(pendingIdRef.current);
          } else if (confirmAction === "resendInvite") {
            handleResendInvite(pendingInviteRef.current!);
          } else if (confirmAction === "deleteInvite") {
            handleDeleteInvite(pendingIdRef.current);
          }
        }}
        onCancel={() => setConfirmAction(undefined)}
      />
      <Modal
        open={assignActivityModalOpen}
        onClose={() => setAssignActivityModalOpen(false)}
      >
        <AssignActivityPanel
          registration={registrationData}
          onComplete={() => {
            setAssignActivityModalOpen(false);
            onAction();
          }}
        />
      </Modal>
      <Modal
        open={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
      >
        <AssignmentPanel
          registration={registrationData}
          onComplete={() => {
            setAssignModalOpen(false);
            onAction();
          }}
        />
      </Modal>
      <Modal
        open={uploaderModalOpen}
        onClose={() => setUploaderModalOpen(false)}
      >
        <RegistrationUploader
          registrationId={registrationData.id}
          onComplete={() => {
            setUploaderModalOpen(false);
          }}
        />
      </Modal>
      <Modal
        open={assignInviteModalOpen}
        onClose={() => setAssignInviteModalOpen(false)}
      >
        <AssignmentInvitationPanel
          registrationId={registrationData.id}
          onComplete={() => setAssignInviteModalOpen(false)}
        />
      </Modal>

      <VStack
        ref={setPanelElement}
        gap={32}
        grow
        height="fit-content"
      >
        <VStack>
          <HStack
            align="center"
            className="ms-2"
          >
            <Play size={18} />
            <h2>Quick Actions</h2>
          </HStack>
          <Card>
            <CardHeader>
              <VStack>
                <HStack
                  gap={0}
                  wrap
                >
                  <div
                    className="w-1/2 h-16 p-2"
                    hidden={!flags.includes("activity_child")}
                  >
                    <Button
                      size="fill"
                      data-testid="log-activity-button"
                      onClick={() => setAssignActivityModalOpen(true)}
                    >
                      <HStack
                        grow
                        justify="center"
                        align="center"
                      >
                        <Pencil size={18} />
                        <span className="my-auto">Log Activity</span>
                      </HStack>
                    </Button>
                  </div>
                  <div className="w-1/2 h-16 p-2">
                    <Button
                      asChild
                      size="fill"
                      variant="outline"
                      className="border-accent-dark border-2 text-accent-dark font-bold"
                    >
                      <Link href={`/assistant/?matchRegId=${registrationData.id}`}>
                        <HStack
                          grow
                          justify="center"
                          align="center"
                        >
                          <Stars size={18} />
                          <span className="my-auto">Find Matches</span>
                        </HStack>
                      </Link>
                    </Button>
                  </div>
                  <div
                    className="w-1/2 h-16 p-2"
                    hidden={!flags?.includes("assignment_child") && !flags?.includes("assignment_target")}
                  >
                    <Button
                      size="fill"
                      variant="secondary"
                      data-testid="assign-person-button"
                      onClick={() => setAssignModalOpen(true)}
                    >
                      <HStack
                        grow
                        justify="center"
                        align="center"
                      >
                        <Link2 size={18} />
                        <span className="my-auto"> Assign Person</span>
                      </HStack>
                    </Button>
                  </div>
                  {/* Supervising is limited to leaders who handle pending registrations. */}
                  <ShowByFeature feature="pending_review">
                    <div className="w-1/2 h-16 p-2">
                      <Tooltip delayDuration={200}>
                        <TooltipTrigger asChild>
                          <Button
                            size="fill"
                            variant="outline"
                            data-testid="toggle-supervision-button"
                            onClick={() => handleToggleSupervision()}
                          >
                            <HStack
                              grow
                              justify="center"
                              align="center"
                              className={`${isSupervised ? "text-destructive" : ""}`}
                            >
                              {isSupervised ? <UserRoundX size={18} /> : <Handshake size={18} />}
                              <span className="my-auto">{isSupervised ? "Unsupervise" : "Supervise"}</span>
                            </HStack>
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Indicate that you oversee this person's onboarding</TooltipContent>
                      </Tooltip>
                    </div>
                  </ShowByFeature>
                  <div className="w-1/2 h-16 p-2">
                    <Tooltip delayDuration={200}>
                      <TooltipTrigger asChild>
                        <HStack
                          gap={0}
                          justify="center"
                          align="center"
                          className="text-sm px-4 rounded-lg h-full border"
                        >
                          <Activity size={18} />
                          <select
                            data-testid="registration-status-select"
                            onChange={(e) => handleChangeStatus(e.target.value)}
                            value={registrationData.status}
                          >
                            <option value="active">Active</option>
                            <option value="alumni">Alumni</option>
                            <option value="underway">Underway</option>
                            <option value="passive">Passive</option>
                          </select>
                        </HStack>
                      </TooltipTrigger>
                      <TooltipContent>Change Status</TooltipContent>
                    </Tooltip>
                  </div>
                  <div className="w-1/2 h-16 p-2">
                    <Button
                      size="fill"
                      variant="outline"
                      data-testid="upload-file-button"
                      onClick={() => setUploaderModalOpen(true)}
                    >
                      <HStack
                        grow
                        justify="center"
                        align="center"
                      >
                        <Upload size={18} />
                        <span className="my-auto">Upload File</span>
                      </HStack>
                    </Button>
                  </div>
                </HStack>
                {(self?.role.features.includes("allgroups") || (self?.role.canWriteIds?.length ?? 0) > 0) && (
                  <>
                    <Separator />
                    <HStack
                      wrap
                      gap={0}
                    >
                      {/* Assignment invite creator. */}
                      <ShowByFeature feature="allgroups">
                        <div className="w-1/2 h-16 p-1">
                          <Tooltip delayDuration={200}>
                            <TooltipTrigger asChild>
                              <Button
                                size="fill"
                                variant="outline"
                                data-testid="invite-coach-button"
                                onClick={() => setAssignInviteModalOpen(true)}
                              >
                                <HStack
                                  grow
                                  justify="center"
                                  align="center"
                                >
                                  <Send size={18} />
                                  <span className="my-auto">Invite Coach</span>
                                </HStack>
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Invite a Coach to lead this registration</TooltipContent>
                          </Tooltip>
                        </div>
                      </ShowByFeature>

                      {/* Group changer. */}
                      <ShowByFeature feature="allgroups">
                        <div className="w-1/2 h-16 p-1">
                          <Tooltip delayDuration={200}>
                            <TooltipTrigger asChild>
                              <HStack
                                gap={0}
                                justify="center"
                                align="center"
                                className="text-sm px-4 rounded-lg h-full border"
                              >
                                <Earth />
                                <select
                                  data-testid="registration-group-select"
                                  onChange={(e) => {
                                    pendingIdRef.current = e.target.value;
                                    setConfirmAction("changeGroup");
                                  }}
                                  value={registrationData.groups.at(0)?.id}
                                  className="text-ellipsis"
                                >
                                  {groups?.map((group) => (
                                    <option
                                      key={group.id}
                                      value={group.id}
                                    >
                                      {group.name}
                                    </option>
                                  ))}
                                </select>
                              </HStack>
                            </TooltipTrigger>
                            <TooltipContent>Change Group</TooltipContent>
                          </Tooltip>
                        </div>
                      </ShowByFeature>

                      {/* Role changer. */}
                      {(self?.role.canWriteIds?.length ?? 0) > 0 && (
                        <div className="w-1/2 h-16 p-1">
                          <Tooltip delayDuration={200}>
                            <TooltipTrigger asChild>
                              <HStack
                                gap={0}
                                justify="center"
                                align="center"
                                className="text-sm px-4 rounded-lg h-full border"
                              >
                                <IdCardLanyard />
                                <select
                                  data-testid="registration-role-select"
                                  onChange={(e) => {
                                    pendingIdRef.current = e.target.value;
                                    setConfirmAction("changeRole");
                                  }}
                                  value={registrationData.role?.id}
                                  className="text-ellipsis"
                                >
                                  {roles?.map((role) => (
                                    <option
                                      key={role.id}
                                      value={role.id}
                                    >
                                      {role.name}
                                    </option>
                                  ))}
                                </select>
                              </HStack>
                            </TooltipTrigger>
                            <TooltipContent>Change Role</TooltipContent>
                          </Tooltip>
                        </div>
                      )}
                    </HStack>
                  </>
                )}
              </VStack>
            </CardHeader>
          </Card>
        </VStack>

        {(registrationData.invitations?.length ?? 0) > 0 && (
          <>
            <h2 className="ms-2">Invited Mentor/Coaches</h2>
            <div data-testid="invitations-container">
              <Card align="left">
                <CardHeader>
                  <VStack
                    justify="space-evenly"
                    height="100%"
                    scrollY
                  >
                    {registrationData.invitations?.map((invite: PendingInvitationData) => {
                      const isExpired = new Date(invite.expiration).getTime() < Date.now();
                      return (
                        <HStack
                          key={invite.id}
                          gap={16}
                          justify="space-between"
                          data-testid="invitation-item"
                        >
                          <HStack>
                            <VStack gap={4}>
                              <span className="text-sm">
                                {invite.firstName} {invite.lastName}
                              </span>
                              <span className="text-xs text-gray">{invite.email}</span>
                              {isExpired ? (
                                <span className="text-xs text-destructive">Expired</span>
                              ) : (
                                <span className="text-xs text-warning">Pending</span>
                              )}
                            </VStack>
                          </HStack>
                          <div className="my-auto">
                            <HStack
                              gap={4}
                              align="center"
                            >
                              {isExpired && (
                                <>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    data-testid="resend-invitation-button"
                                    onClick={() => {
                                      pendingInviteRef.current = invite;
                                      setConfirmAction("resendInvite");
                                    }}
                                  >
                                    Resend
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="invisible"
                                    data-testid="delete-invitation-button"
                                    onClick={() => {
                                      pendingIdRef.current = invite.id;
                                      setConfirmAction("deleteInvite");
                                    }}
                                  >
                                    <X
                                      size={20}
                                      className="text-red"
                                    />
                                  </Button>
                                </>
                              )}
                            </HStack>
                          </div>
                        </HStack>
                      );
                    })}
                  </VStack>
                </CardHeader>
              </Card>
            </div>
          </>
        )}

        <VStack data-testid="assignments-container">
          <HStack
            align="center"
            className="ms-2"
          >
            <Link2 size={18} />
            <h2>Assignments</h2>
          </HStack>
          <Card>
            <CardHeader>
              <VStack
                justify="evenly"
                height="100%"
                scrollY
              >
                {registrationData.assignments.map((assignment: AssignmentData) => {
                  const isSupervisor = assignment.type == "supervisor";

                  // If registrant is the parent, get their children (and vice versa)
                  const isSelfParent = assignment.parent?.id == registrationData.id;
                  const assignedPerson = isSelfParent ? assignment.child : assignment.parent;
                  if (!assignedPerson) {
                    return null;
                  }
                  return (
                    <HStack
                      key={assignment.id}
                      gap={16}
                      justify="space-between"
                      data-testid="assignment-row"
                    >
                      <HStack grow>
                        <Button
                          asChild
                          variant={isSupervisor ? "secondary" : "outline"}
                          size="fill"
                        >
                          <Link href={`/manage/registrations/view/${assignedPerson.id}`}>
                            <VStack
                              gap={4}
                              className="text-center"
                            >
                              <span className="text-xs">
                                {isSupervisor
                                  ? isSelfParent
                                    ? "Supervising Onboarding"
                                    : "Onboarding Supervisor"
                                  : assignedPerson.role?.name}
                              </span>
                              <span className="text-lg text-wrap text-center">{getFullName(assignedPerson)}</span>
                            </VStack>
                          </Link>
                        </Button>
                      </HStack>
                      <div className="my-auto">
                        <Button
                          variant="invisible"
                          data-testid="assignment-remove-button"
                          aria-label="Remove assignment"
                          onClick={() => {
                            pendingIdRef.current = assignment.id;
                            setConfirmAction("deleteAssignment");
                          }}
                        >
                          <X
                            size={20}
                            height={20}
                            className="text-red"
                          />
                        </Button>
                      </div>
                    </HStack>
                  );
                })}
                {registrationData.assignments?.length == 0 && (
                  <span className="text-center text-sm">
                    {getFirstName(registrationData)} isn't assigned to anybody.
                  </span>
                )}
              </VStack>
            </CardHeader>
          </Card>
        </VStack>

        <VStack>
          <HStack
            align="center"
            className="ms-2"
          >
            <ScrollText size={18} />
            <h2>Activities</h2>
          </HStack>
          <Card>
            <CardHeader>
              <VStack
                justify="space-evenly"
                className="max-h-120"
                scrollY
              >
                {registrationData.activities?.map((activity: ActivityData) => {
                  return (
                    <HStack
                      key={activity.id}
                      gap={16}
                      justify="space-between"
                      align="center"
                      grow
                      data-testid="registration-activity-row"
                    >
                      <Button
                        asChild
                        variant="outline"
                        size="fill"
                      >
                        <Link href={`/manage/activities/${activity.id}`}>
                          <VStack
                            gap={4}
                            className="text-center"
                          >
                            <HStack
                              gap={4}
                              align="center"
                              justify="center"
                              className="text-muted-foreground"
                            >
                              <Clock size={12} />
                              <small>{new Date(activity.date).toLocaleDateString("en-US")}</small>
                            </HStack>
                            <span className="text-lg text-center">
                              {"name" in activity.assignedBy
                                ? activity.assignedBy.name
                                : getFullName(activity.assignedBy)}
                            </span>
                            <span className="text-xs text-wrap max-h-8 truncate">{activity.type.name}</span>
                          </VStack>
                        </Link>
                      </Button>
                      <Button
                        variant="invisible"
                        data-testid="registration-activity-remove-button"
                        aria-label="Remove activity"
                        onClick={() => {
                          pendingIdRef.current = activity.id;
                          setConfirmAction("deleteActivity");
                        }}
                      >
                        <X
                          size={20}
                          height={20}
                          className="text-red"
                        />
                      </Button>
                    </HStack>
                  );
                })}
                {registrationData.activities?.length == 0 && (
                  <span className="text-center text-sm">{getFirstName(registrationData)} has no activities.</span>
                )}
              </VStack>
              <Link
                href={`/progress/${registrationData.id}`}
                className="text-center text-sm hover:underline"
                data-testid="view-all-activities-link"
              >
                View all
              </Link>
            </CardHeader>
          </Card>
        </VStack>

        <RegistrationEmails
          emails={registrationData.emails}
          anchor={panelRef}
        />

        <RegistrationComments
          registration={registrationData}
          onAction={onAction}
        />

        <RegistrationFileBrowser
          registrationId={registrationData.id}
          refreshTrigger={uploaderModalOpen ? 1 : 0}
        />
      </VStack>
    </>
  );
};

export { RegistrationActions };
