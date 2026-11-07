import { HStack, VStack } from "@/components/ui-custom/Flex";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { UserTableList } from "@/components/utils/UserTableList";
import {
  ActivityCreatorSetupQueryDocument,
  AssignableRolesQueryDocument,
  CreateActivityForRegistrationDocument
} from "@/graphql";
import { createAssignmentInvitation } from "@/lib/api/invite";
import { execMutation, execQuery } from "@/lib/graphql/client";
import { ActivityTypeData, RegistrationData, RoleData } from "@/lib/graphql/schema";
import { UserContext } from "@/lib/providers/UserProvider";
import { getFullName } from "@/lib/registrations";
import { Activity, Calendar, Info, Pencil, RotateCcw, StickyNote, TriangleAlert, User, X } from "lucide-react";
import { useContext, useEffect, useState } from "react";
import { toast } from "react-toastify";

const AssignmentInvitationPanel = ({
  registrationId,
  onComplete
}: {
  registrationId: string;
  onComplete: () => void;
}) => {
  const self = useContext(UserContext).self;

  const [inviteRole, setInviteRole] = useState<string | undefined>();
  const [firstName, setFirstName] = useState<string | undefined>();
  const [lastName, setLastName] = useState<string | undefined>();
  const [email, setEmail] = useState<string | undefined>();
  const [roles, setRoles] = useState<RoleData[] | undefined>();

  const syncData = async () => {
    if (!self) {
      return;
    }

    const newRoles = (await execQuery(AssignableRolesQueryDocument))?.roles as RoleData[] | undefined;
    setRoles(newRoles?.filter((role) => self.role.canWriteIds.includes(role.id)));
  };

  useEffect(() => {
    syncData();
  }, [registrationId, self]);

  const handleSendInvitation = async () => {
    if (!email) {
      toast.error("You must supply an email.");
      return;
    }

    if (!inviteRole) {
      toast.error("You must select a role.");
      return;
    }

    if (!firstName || !lastName) {
      toast.error("You must enter a full name.");
      return;
    }

    const result = await createAssignmentInvitation({
      first_name: firstName,
      last_name: lastName,
      email: email,
      registration_id: registrationId,
      role: inviteRole
    });
    if (!result) {
      toast.error("Could not send invite.");
      return;
    }

    toast.success("Invitation sent!");
    onComplete();
  };

  return (
    <>
      <HStack height="100%">
        <Card className="m-auto w-2/3">
          <CardHeader className="gap-2">
            <CardTitle className="text-center text-lg">Invite a Coach/Mentor</CardTitle>
            <CardDescription>
              Enter the email of the person you'd like to invite. If they accept, and account will be created for them,
              and they will be assigned to this registration.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <VStack gap={24}>
              <VStack>
                <span className="text-md">Name of Coach/Mentor</span>
                <HStack>
                  <Input
                    placeholder="First Name"
                    data-testid="invite-first-name-input"
                    onChange={(e) => setFirstName(e.target.value)}
                  />
                  <Input
                    placeholder="Last Name"
                    data-testid="invite-last-name-input"
                    onChange={(e) => setLastName(e.target.value)}
                  />
                </HStack>
              </VStack>

              <VStack>
                <span className="text-md">Email Address</span>
                <Input
                  type="email"
                  placeholder="Email"
                  data-testid="invite-email-input"
                  onChange={(e) => setEmail(e.target.value)}
                />
              </VStack>

              <VStack>
                <span className="text-md">Invitation Role</span>
                <select
                  data-testid="invite-role-select"
                  onChange={(e) => setInviteRole(e.target.value)}
                  className="bg-background-solid border"
                  defaultValue="disabled"
                >
                  <option
                    disabled
                    value="disabled"
                  >
                    Select a role
                  </option>
                  {roles
                    ?.filter((role) => role.flags.includes("assignment_target"))
                    .map((role) => (
                      <option
                        key={role.id}
                        value={role.id}
                        className="border bg-background-solid m-2 p-1"
                      >
                        {role.name}
                      </option>
                    ))}
                </select>
              </VStack>

              <VStack>
                <span className="text-sm">
                  By sending this invitation, you confirm that the recipient has already agreed to lead the registrant.
                </span>
                <span className="text-sm">
                  You may <b>not</b> send invitations to people who aren't ready to participate.
                </span>
              </VStack>
              <Button
                size="sm"
                className="w-fit"
                data-testid="send-invitation-button"
                onClick={handleSendInvitation}
              >
                I Agree, Send Invitation
              </Button>
            </VStack>
          </CardContent>
        </Card>
      </HStack>
    </>
  );
};

const AssignActivityPanel = ({
  registration,
  onComplete
}: {
  registration: RegistrationData;
  onComplete: () => void;
}) => {
  const self = useContext(UserContext).self;

  const [showAssignerPicker, setShowAssignerPicker] = useState<boolean>(false);

  const [activityTypes, setActivityTypes] = useState<ActivityTypeData[] | undefined>();
  const [selectedActivityTypeId, setSelectedActivityTypeId] = useState<string | undefined>();
  const [parentRoles, setParentRoles] = useState<string[]>([]);
  const [availableParents, setAvailableParents] = useState<RegistrationData[]>([]);
  const [selectedParentId, setSelectedParentId] = useState<string | undefined>();
  const [selectedParentName, setSelectedParentName] = useState<string | undefined>();
  const [date, setDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [notes, setNotes] = useState<string>("");

  const syncData = async () => {
    const result = await execQuery(ActivityCreatorSetupQueryDocument);
    setActivityTypes(result?.activityTypes as ActivityTypeData[] | undefined);
    const targetRoles = ((result?.roles as RoleData[] | undefined) ?? [])
      .filter((r) => r.flags?.includes("activity_target"))
      .map((r) => r.id);
    setParentRoles(targetRoles);

    const parents = ((result?.registrations as RegistrationData[] | undefined) ?? []).filter((r) =>
      r.role?.flags?.includes("activity_target")
    );
    setAvailableParents(parents);
  };

  useEffect(() => {
    syncData();
  }, [registration.id]);

  const handleCreateActivity = async () => {
    if (!selectedActivityTypeId || selectedActivityTypeId === "disabled") {
      toast.error("You must select an activity type.");
      return;
    }
    if (!date) {
      toast.error("You must select a date.");
      return;
    }

    if (!self) {
      return;
    }

    const response = (
      await execMutation(CreateActivityForRegistrationDocument, {
        typeId: selectedActivityTypeId,
        assignedToId: registration.id,
        assignedById: selectedParentId || self.registration.id,
        date: new Date(date).toISOString(),
        notes: notes
      })
    )?.activity as { create?: boolean } | undefined;

    if (!response?.create) {
      toast.error("Could not save activity.");
      return;
    }

    toast.success("Activity saved!");
    onComplete();
  };

  return (
    <>
      <HStack
        height="100%"
        scrollY
        className="my-4"
        justify="center"
      >
        <VStack
          scrollY
          className="w-full lg:min-w-1/3 lg:max-w-1/3"
          data-testid="assign-activity-panel"
        >
          <Card className="grow">
            <CardHeader>
              <CardTitle>Assign Activity</CardTitle>
              <CardDescription>Select an activity type, date, and optionally enter notes.</CardDescription>
            </CardHeader>
            <CardContent>
              <VStack gap={32}>
                <VStack>
                  <HStack align="center">
                    <Activity size={18} />
                    <h3>Activity Type</h3>
                  </HStack>
                  <select
                    data-testid="activity-type-select"
                    onChange={(e) => setSelectedActivityTypeId(e.target.value)}
                    className="border p-2 rounded-md"
                    defaultValue="disabled"
                  >
                    <option
                      disabled
                      value="disabled"
                    >
                      Select a type
                    </option>
                    {activityTypes?.map((type) => (
                      <option
                        key={type.id}
                        value={type.id}
                      >
                        {type.name}
                      </option>
                    ))}
                  </select>
                  {selectedActivityTypeId &&
                    registration.activities?.some((a) => a.type.id === selectedActivityTypeId) && (
                      <HStack
                        align="center"
                        justify="center"
                        className="text-destructive"
                      >
                        <TriangleAlert size={14} />
                        <small>This activity type is already assigned. It will be duplicated.</small>
                      </HStack>
                    )}
                </VStack>

                <VStack>
                  <HStack align="center">
                    <HStack align="center">
                      <User size={18} />
                      <h3>Assigner</h3>
                    </HStack>
                  </HStack>

                  <HStack
                    gap={4}
                    className="hidden! lg:flex!"
                    align="center"
                  >
                    <span>
                      {selectedParentName
                        ? selectedParentName
                        : `${self?.registration?.data?.["First Name"]} ${self?.registration?.data?.["Last Name"]}`}
                    </span>

                    {/* Change button */}
                    <Tooltip delayDuration={400}>
                      <TooltipTrigger asChild>
                        <Button
                          variant="invisible"
                          size="icon"
                          onClick={() => setShowAssignerPicker(!showAssignerPicker)}
                        >
                          <Pencil size={14} />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Choose another assigner</TooltipContent>
                    </Tooltip>

                    {/* Reset button */}
                    {selectedParentId && selectedParentId !== self?.registration?.id && (
                      <Tooltip delayDuration={400}>
                        <TooltipTrigger asChild>
                          <Button
                            variant="invisible"
                            size="icon"
                            onClick={() => {
                              setSelectedParentId(undefined);
                              setSelectedParentName(undefined);
                            }}
                          >
                            <RotateCcw size={14} />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Reset back to you</TooltipContent>
                      </Tooltip>
                    )}
                  </HStack>
                  <select
                    onChange={(e) => {
                      const option = e.target.selectedOptions[0];
                      setSelectedParentId(e.target.value);
                      setSelectedParentName(option.text);
                    }}
                    className="block lg:hidden"
                    value={selectedParentId || self?.registration?.id}
                  >
                    <option value={self?.registration?.id}>
                      Me ({self?.firstName} {self?.lastName})
                    </option>
                    {availableParents.map((parent) => {
                      if (parent.id === self?.registration?.id) return null;
                      return (
                        <option
                          key={parent.id}
                          value={parent.id}
                        >
                          {getFullName(parent)} ({parent.role.name})
                        </option>
                      );
                    })}
                  </select>
                </VStack>

                <VStack>
                  <HStack align="center">
                    <Calendar size={18} />
                    <h3>Date</h3>
                  </HStack>
                  <input
                    className="w-fit"
                    type="date"
                    data-testid="activity-date-input"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </VStack>

                <VStack>
                  <HStack align="center">
                    <StickyNote size={18} />
                    <h3>Notes</h3>
                  </HStack>
                  <Textarea
                    placeholder="Optional notes..."
                    data-testid="activity-notes-input"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </VStack>
              </VStack>
            </CardContent>
            <CardFooter>
              <VStack
                gap={16}
                grow
              >
                <HStack
                  align="center"
                  justify="center"
                  className="text-warning"
                >
                  <Info size={14} />
                  <small>The registrant may receive a notification for this activity.</small>
                </HStack>
                <Button
                  onClick={handleCreateActivity}
                  data-testid="assign-activity-submit-button"
                >
                  Assign Activity
                </Button>
              </VStack>
            </CardFooter>
          </Card>
        </VStack>

        <VStack
          scrollY
          scrollX
          grow
          className="hidden lg:flex transition-all duration-500"
          style={{
            maxWidth: showAssignerPicker ? "50%" : "0%",
            opacity: showAssignerPicker ? 1 : 0
          }}
        >
          <HStack
            align="center"
            className="ms-2"
          >
            <h2 className="text-xl font-medium">Select Assigner</h2>
            <Button
              size="icon"
              variant="invisible"
              onClick={() => setShowAssignerPicker(false)}
            >
              <X size={18} />
            </Button>
          </HStack>
          {showAssignerPicker && (
            <UserTableList
              roles={parentRoles}
              onSelect={(reg) => {
                setSelectedParentId(reg.id);
                setSelectedParentName(getFullName(reg));
              }}
              limitColumns={["Role", "Name", "Email", "Status", "Action"]}
            />
          )}
        </VStack>
      </HStack>
    </>
  );
};

export { AssignActivityPanel, AssignmentInvitationPanel };
