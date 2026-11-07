import { HStack, VStack } from "@/components/ui-custom/Flex";
import { ConfirmDialog } from "@/components/ui-custom/modal/ConfirmDialog";
import { SidePanel } from "@/components/ui-custom/panel/Panel";
import { Skeleton } from "@/components/ui-custom/skeleton/Skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardFooter, CardHeader } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import ShowByFeature from "@/components/utils/ShowByFeature";
import { RegistrationComments } from "@/features/management/RegistrationComments";
import { RegistrationDetailData } from "@/features/management/registration-detail/RegistrationDetailData";
import { TopbarContext } from "@/features/navbar/Topbar";
import {
  RegistrationReviewDetailQueryDocument,
  ReviewDetailAddSupervisorDocument,
  ReviewDetailApproveDocument,
  ReviewDetailDeleteAssignmentDocument,
  ReviewDetailRejectDocument,
  ReviewDetailWriteDataDocument,
  ReviewDetailWriteGroupDocument,
  ReviewGroupsQueryDocument
} from "@/graphql";
import { execMutation, execQuery } from "@/lib/graphql/client";
import { AssignmentData, GroupData, RegistrationData } from "@/lib/graphql/schema";
import { UserContext } from "@/lib/providers/UserProvider";
import { STAGE_KEY, getFullName } from "@/lib/registrations";
import { FetchPolicy } from "@apollo/client";
import { useRouter } from "next/navigation";
import { useContext, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";

const RegistrationReviewDetail = ({ id }: { id: string }) => {
  const router = useRouter();

  const self = useContext(UserContext).self;
  const topbar = useContext(TopbarContext);

  const [registration, setRegistration] = useState<RegistrationData | undefined>();

  // Which guarded action is pending confirmation, if any.
  const [confirmAction, setConfirmAction] = useState<"approve" | "reject" | "changeGroup" | undefined>();

  // The group id the pending change will apply, if any.
  const pendingGroupRef = useRef<string | undefined>(undefined);
  const [groups, setGroups] = useState<GroupData[] | undefined>();

  const handleEdit = async (key: string, value?: string) => {
    if (!registration) {
      return;
    }

    // Special protections for critical fields
    if (["First Name", "Last Name", "Email", "Region"].includes(key) && value === undefined) {
      toast.error(`You may not delete the ${key} field.`);
      return;
    }

    const newData = { ...registration?.data, [key]: value };

    await execMutation(ReviewDetailWriteDataDocument, { id, data: newData });

    await syncData("network-only");
  };

  const syncData = async (fetchPolicy?: FetchPolicy) => {
    const registration = (await execQuery(RegistrationReviewDetailQueryDocument, { id }, fetchPolicy))?.registration as
      | RegistrationData
      | undefined;
    if (!registration) {
      toast.error("Registration was not found, or you do not have permission to view it.");
      return;
    }

    // Set the registration data, while adding the Group field.
    setRegistration({
      ...registration,
      data: {
        ...registration.data,
        Group: registration.groups.at(0)?.name
      }
    });

    if (self?.role.features.includes("allgroups")) {
      const newGroups = (await execQuery(ReviewGroupsQueryDocument))?.groups as GroupData[] | undefined;
      setGroups(newGroups);
    }
  };

  useEffect(() => {
    syncData();
  }, [id]);

  const supervisors = registration?.assignments?.filter((a: AssignmentData) => a.type == "supervisor") || [];
  const isSupervised = supervisors.find((a: AssignmentData) => a.parent?.id == self?.registration?.id);

  const handleToggleSupervision = async () => {
    if (!self || !registration) {
      return;
    }

    // Remove self as supervisor.
    if (isSupervised) {
      const ownSupervisionAssignments = supervisors.filter(
        (a: AssignmentData) => a.parent?.id == self?.registration?.id
      );
      for (const assignment of ownSupervisionAssignments) {
        const response = (await execMutation(ReviewDetailDeleteAssignmentDocument, { id: assignment.id }))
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
        await execMutation(ReviewDetailAddSupervisorDocument, {
          parentId: self.registration.id,
          childId: registration.id
        })
      )?.assignment as string | undefined;
      if (response) {
        toast.success("You are now a supervisor.");
      } else {
        toast.error("Failed to add you as supervisor.");
      }
    }

    await syncData("network-only");
  };

  const handleChangeGroup = async (value: string) => {
    if (!registration) {
      return;
    }

    await execMutation(ReviewDetailWriteGroupDocument, { id: registration.id, group: value });

    setConfirmAction(undefined);
    await syncData("network-only");
  };

  const handleApprove = async () => {
    await execMutation(ReviewDetailApproveDocument, { id });

    setConfirmAction(undefined);
    router.push("/manage/review");
  };

  const handleReject = async () => {
    await execMutation(ReviewDetailRejectDocument, { id });

    setConfirmAction(undefined);
    router.push("/manage/review");
  };

  useEffect(() => {
    if (!registration) {
      return;
    }

    topbar.setPaths([
      {
        name: "Management",
        url: "/manage"
      },
      {
        name: "Review",
        url: "/manage/review"
      },
      {
        name: getFullName(registration)
      }
    ]);
  }, [registration]);

  return (
    <>
      <ConfirmDialog
        open={confirmAction !== undefined}
        title={
          confirmAction === "approve"
            ? `Approve the registration for ${getFullName(registration)}?`
            : confirmAction === "reject"
              ? `Reject the registration for ${getFullName(registration)}?`
              : "Change the group?"
        }
        message={
          confirmAction === "approve"
            ? "They will have immediate access to the platform."
            : confirmAction === "reject"
              ? "Only an administrator can undo this change."
              : "This may change which group leaders can access this registration."
        }
        confirmLabel={confirmAction === "approve" ? "Approve" : confirmAction === "reject" ? "Reject" : "Confirm"}
        destructive={confirmAction === "reject"}
        onConfirm={() => {
          if (confirmAction === "approve") {
            handleApprove();
          } else if (confirmAction === "reject") {
            handleReject();
          } else if (confirmAction === "changeGroup") {
            handleChangeGroup(pendingGroupRef.current ?? "");
          }
        }}
        onCancel={() => setConfirmAction(undefined)}
      />
      <HStack scrollY>
        <div className="main-content">
          <Skeleton
            margin={16}
            height="90%"
            deps={[self, registration?.data]}
          >
            <VStack gap={16}>
              <RegistrationDetailData
                registration={registration}
                onEdit={handleEdit}
              />
              <Card align="left">
                <CardHeader>
                  <h3>
                    By approving, you confirm you have <b>carefully</b> reviewed the information and have validated that
                    the registrant's information is correct.
                  </h3>
                  <h3>If this registration is for a coach, they will have immediate access to the platform.</h3>
                </CardHeader>
                <CardFooter>
                  <Button
                    onClick={() => setConfirmAction("approve")}
                    data-testid="approve-registration-button"
                  >
                    Approve
                  </Button>
                  <Button
                    onClick={() => setConfirmAction("reject")}
                    variant="destructive"
                    data-testid="reject-registration-button"
                  >
                    Reject
                  </Button>
                </CardFooter>
              </Card>
            </VStack>
          </Skeleton>
        </div>

        <div>
          <SidePanel width={440}>
            <VStack
              gap={24}
              grow
              height="fit-content"
              className="my-8 mx-4"
            >
              <VStack gap={24}>
                <h2 className="ms-2">Quick Actions</h2>
                <Card align="left">
                  <CardHeader>
                    <VStack gap={16}>
                      <HStack
                        align="center"
                        justify="space-between"
                      >
                        <h3>Has been contacted</h3>
                        <Switch
                          data-testid="registration-contacted-switch"
                          checked={registration?.data[STAGE_KEY] != "uncontacted"}
                          onCheckedChange={(checked) => handleEdit(STAGE_KEY, checked ? "awaiting" : "uncontacted")}
                        />
                      </HStack>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            size="fill"
                            variant={isSupervised ? "outline" : "default"}
                            onClick={() => handleToggleSupervision()}
                          >
                            <span className="my-auto">{isSupervised ? "Unsupervise" : "Supervise"}</span>
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>Indicate that you oversee this person's onboarding</TooltipContent>
                      </Tooltip>
                    </VStack>
                  </CardHeader>
                </Card>
              </VStack>

              <ShowByFeature feature="allgroups">
                <VStack gap={24}>
                  <h2 className="ms-2">Admin Actions</h2>
                  <Card>
                    <CardHeader>
                      {/* Group changer. */}
                      <HStack
                        grow
                        align="center"
                        justify="space-between"
                      >
                        <h3>Group</h3>
                        <VStack
                          justify="center"
                          className="text-sm px-4 rounded-lg h-full border"
                        >
                          <select
                            onChange={(e) => {
                              pendingGroupRef.current = e.target.value;
                              setConfirmAction("changeGroup");
                            }}
                            value={registration?.groups?.at(0)?.id}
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
                        </VStack>
                      </HStack>
                    </CardHeader>
                  </Card>
                </VStack>
              </ShowByFeature>

              {registration && (
                <RegistrationComments
                  registration={registration}
                  onAction={() => syncData("network-only")}
                />
              )}
            </VStack>
          </SidePanel>
        </div>
      </HStack>
    </>
  );
};

export { RegistrationReviewDetail };
