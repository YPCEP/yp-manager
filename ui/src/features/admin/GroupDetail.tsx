import { HStack, VStack } from "@/components/ui-custom/Flex";
import { InputPlus, InputSubmitProps } from "@/components/ui-custom/InputPlus";
import { ConfirmDialog } from "@/components/ui-custom/modal/ConfirmDialog";
import { Modal } from "@/components/ui-custom/modal/Modal";
import { Skeleton } from "@/components/ui-custom/skeleton/Skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { UserTableList } from "@/components/utils/UserTableList";
import { TopbarContext } from "@/features/navbar/Topbar";
import {
  AddGroupLeaderDocument,
  GroupDetailQueryDocument,
  RemoveGroupLeaderDocument,
  SetGroupRegistrationsOpenDocument,
  UpdateGroupNameDocument
} from "@/graphql";
import { execMutation, execQuery } from "@/lib/graphql/client";
import { GroupData, RegistrationData } from "@/lib/graphql/schema";
import { getFullName } from "@/lib/registrations";
import { X } from "lucide-react";
import Link from "next/link";
import { useContext, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";

const GroupDetail = ({ id }: { id: string }) => {
  const topbar = useContext(TopbarContext);

  const [group, setGroup] = useState<GroupData | null>();
  const [assignLeaderModalOpen, setAssignLeaderModalOpen] = useState<boolean>(false);
  const [registrationsOpen, setRegistrationsOpen] = useState<boolean>(false);

  // The leader removal pending confirmation, if any.
  const [removeLeaderTarget, setRemoveLeaderTarget] = useState<RegistrationData | undefined>();

  // Whether the registrations toggle is waiting for confirmation, and which way it will go.
  const [confirmOpen, setConfirmOpen] = useState<boolean>(false);
  const pendingToggleRef = useRef<boolean>(false);

  const syncData = async () => {
    const group = (await execQuery(GroupDetailQueryDocument, { id }, "no-cache"))?.group as GroupData;
    setGroup(group);
    setRegistrationsOpen(group.registrationsOpen);
  };

  // Initial data pull
  useEffect(() => {
    syncData();
  }, []);

  const handleRename = async (event: InputSubmitProps) => {
    if (!group) {
      return;
    }

    if (event.target.value == "") {
      return;
    }

    await execMutation(UpdateGroupNameDocument, { id, name: event.target.value });

    await syncData();
  };

  const handleAddLeader = async (selectedRegistration: RegistrationData) => {
    setAssignLeaderModalOpen(false);

    if (!group) {
      return;
    }

    await execMutation(AddGroupLeaderDocument, {
      id,
      leaders: [...group.leaders, selectedRegistration].map((l) => l.id)
    });

    await syncData();
  };

  const handleRemoveLeader = async (selectedPerson: RegistrationData) => {
    if (!group) {
      return;
    }

    const newLeaders = group.leaders.filter((leader: RegistrationData) => leader.id != selectedPerson.id);

    await execMutation(RemoveGroupLeaderDocument, { id, leaders: newLeaders.map((l) => l.id) });

    setRemoveLeaderTarget(undefined);
    await syncData();
  };

  const handleToggleRegistrationsOpen = async (show: boolean) => {
    if (!group) {
      return;
    }

    await execMutation(SetGroupRegistrationsOpenDocument, { id, registrationsOpen: show });

    toast.success(`Registrations ${show ? "opened" : "closed"} for ${group.name}`);

    setConfirmOpen(false);
    await syncData();
  };

  useEffect(() => {
    if (!group) {
      return;
    }
    topbar.setPaths([{ name: "Admin", url: "/admin" }, { name: "Groups", url: "/admin/groups" }, { name: group.name }]);
  }, [group]);

  return (
    <>
      <ConfirmDialog
        open={removeLeaderTarget !== undefined}
        title={`Remove ${getFullName(removeLeaderTarget)} from this group?`}
        message="They will lose all access to this group."
        confirmLabel="Remove"
        destructive
        onConfirm={() => removeLeaderTarget && handleRemoveLeader(removeLeaderTarget)}
        onCancel={() => setRemoveLeaderTarget(undefined)}
      />
      <ConfirmDialog
        open={confirmOpen}
        title={`Are you sure you want to ${pendingToggleRef.current ? "open" : "close"} registrations?`}
        message={`Registrations will be ${pendingToggleRef.current ? "opened" : "closed"} for ${group?.name}.`}
        onConfirm={() => handleToggleRegistrationsOpen(pendingToggleRef.current)}
        onCancel={() => {
          // Revert toggle.
          setRegistrationsOpen(!pendingToggleRef.current);
          setConfirmOpen(false);
        }}
      />
      <Modal
        open={assignLeaderModalOpen}
        onClose={() => setAssignLeaderModalOpen(false)}
      >
        <h1
          className="text-center"
          data-testid="assign-modal-title"
        >
          Assign to...
        </h1>
        <UserTableList
          roles={["regionspecialist", "regionfacilitator", "admin"]}
          onSelect={handleAddLeader}
        />
      </Modal>

      <Skeleton
        margin={30}
        width="100%"
        height="50vh"
        deps={[group]}
      >
        <HStack
          wrap
          gap={32}
          justify="center"
          className="m-8"
        >
          <Card
            className="h-fit"
            data-testid="quick-actions"
          >
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>

            <CardContent>
              <div>
                <span>
                  Rename <b>{group?.name}</b> to...
                </span>
                <InputPlus
                  onSubmit={handleRename}
                  placeholder={group?.name}
                  actionLabel="Update"
                  testId="group-rename-input"
                  actionTestId="group-rename-button"
                />
              </div>
              <div>
                <HStack justify="center">
                  <small>Show on registration form</small>
                  <Switch
                    className="my-auto"
                    data-testid="group-registrations-open-switch"
                    checked={registrationsOpen}
                    onCheckedChange={(checked) => {
                      pendingToggleRef.current = checked;
                      setConfirmOpen(true);
                    }}
                  />
                </HStack>
              </div>
            </CardContent>
          </Card>

          <Card data-testid="leadership">
            <CardHeader>
              <CardTitle>Leadership</CardTitle>
            </CardHeader>
            <CardContent>
              {group?.leaders.map((leader: RegistrationData) => (
                <HStack
                  key={leader.id}
                  justify="space-between"
                  data-testid="leader-item"
                >
                  <Button
                    variant="outline"
                    size="fill"
                  >
                    <Link href={`/manage/registrations/view/${leader.id}`}>
                      <VStack gap={0}>
                        <h2 data-testid="leader-name">{getFullName(leader)}</h2>
                        <small>{leader.role?.name}</small>
                      </VStack>
                    </Link>
                  </Button>
                  <Button
                    variant="invisible"
                    size="icon"
                    data-testid="leader-remove-button"
                    aria-label={`Remove ${getFullName(leader)}`}
                    onClick={() => setRemoveLeaderTarget(leader)}
                  >
                    <X
                      className="text-red"
                      width={24}
                    />
                  </Button>
                </HStack>
              ))}
            </CardContent>
            <CardFooter>
              <Button
                onClick={() => setAssignLeaderModalOpen(true)}
                size="fill"
                data-testid="add-leader-button"
              >
                <span>Add Leader</span>
              </Button>
            </CardFooter>
          </Card>
        </HStack>
      </Skeleton>
    </>
  );
};

export { GroupDetail };
