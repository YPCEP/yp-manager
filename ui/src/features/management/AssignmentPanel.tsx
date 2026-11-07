import { UserTableList } from "@/components/utils/UserTableList";
import { AssignableRolesQueryDocument, CreateAssignmentDocument } from "@/graphql";
import { execMutation, execQuery } from "@/lib/graphql/client";
import { RegistrationData, RoleData } from "@/lib/graphql/schema";
import { useEffect, useState } from "react";

const AssignmentPanel = ({ registration, onComplete }: { registration: RegistrationData; onComplete: () => void }) => {
  const [targetRoles, setTargetRoles] = useState<string[] | undefined>();

  const isChild = registration.role?.flags.includes("assignment_child");
  const isTarget = registration.role?.flags.includes("assignment_target");

  // Get the roles that we can create assignments with
  const syncData = async () => {
    const roles = (await execQuery(AssignableRolesQueryDocument))?.roles as RoleData[];

    let roleFlagsToSearch = "";
    if (isChild) {
      roleFlagsToSearch = "assignment_target";
    } else if (isTarget) {
      roleFlagsToSearch = "assignment_child";
    }

    const newTargetRoles = roles?.filter((r) => r.flags.includes(roleFlagsToSearch)).map((r) => r.id) ?? [];

    if (newTargetRoles.length == 0) {
      return;
    }

    setTargetRoles(newTargetRoles);
  };

  useEffect(() => {
    syncData();
  }, [registration]);

  const handleSelect = async (selectedRegistration: RegistrationData) => {
    if (!selectedRegistration) {
      return;
    }

    const parentId = isChild ? selectedRegistration.id : registration.id;
    const childId = isChild ? registration.id : selectedRegistration.id;

    await execMutation(CreateAssignmentDocument, { parentId, childId });

    onComplete();
  };

  return (
    <>
      <h2
        className="text-lg text-center"
        data-testid="assign-modal-title"
      >
        Assign to...
      </h2>
      {targetRoles && (
        <UserTableList
          roles={targetRoles}
          onSelect={handleSelect}
        />
      )}
    </>
  );
};

export { AssignmentPanel };
