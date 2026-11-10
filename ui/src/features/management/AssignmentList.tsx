import { HStack, VStack } from "@/components/ui-custom/Flex";
import { ConfirmDialog } from "@/components/ui-custom/modal/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { AssignmentListDeleteAssignmentDocument, AssignmentsTableQueryDocument } from "@/graphql";
import { execMutation, execQuery } from "@/lib/graphql/client";
import { AssignmentData, GroupData, RegistrationData } from "@/lib/graphql/schema";
import { getFullName } from "@/lib/registrations";
import { FetchPolicy } from "@apollo/client";
import { Earth, Link2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";

const AssignmentListTable = () => {
  const [groups, setGroups] = useState<GroupData[] | undefined>();
  const [assignments, setAssignments] = useState<AssignmentData[] | undefined>();
  const [deleteTargetId, setDeleteTargetId] = useState<string | undefined>();

  const handleDeleteAssignment = async (assignmentId?: string) => {
    if (!assignmentId) {
      return;
    }

    const success = (await execMutation(AssignmentListDeleteAssignmentDocument, { id: assignmentId }))?.assignment as
      boolean | undefined;
    if (!success) {
      toast.error("Could not delete assignment. Do you have permission to do so?");
      return;
    }
    toast.success("Assignment deleted.");

    setDeleteTargetId(undefined);
    await populateTable("network-only");
  };

  const populateTable = async (fetchPolicy?: FetchPolicy) => {
    const result = await execQuery(AssignmentsTableQueryDocument, {}, fetchPolicy);
    setAssignments(result?.assignments as AssignmentData[] | undefined);
    setGroups(result?.groups as GroupData[] | undefined);
  };

  useEffect(() => {
    populateTable();
  }, []);

  // Assignments whose sides the current user can read.
  type ReadableAssignment = AssignmentData & {
    parent: RegistrationData;
    child: RegistrationData;
  };

  const hasReadableSides = (a: AssignmentData): a is ReadableAssignment => a.parent !== null && a.child !== null;

  const getGroupAssignments = (group: GroupData) => {
    return assignments?.filter(hasReadableSides).filter((a) => {
      const assignmentGroups = [...a.parent.groups, ...a.child.groups];
      return assignmentGroups.some((g) => g.id == group.id);
    });
  };

  return (
    <>
      <ConfirmDialog
        open={deleteTargetId !== undefined}
        title="Delete this assignment?"
        message="The young professional will no longer be matched with this coach."
        confirmLabel="Delete"
        destructive
        onConfirm={() => handleDeleteAssignment(deleteTargetId)}
        onCancel={() => setDeleteTargetId(undefined)}
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-2 overflow-y-auto">
        {groups
          ?.filter((g) => getGroupAssignments(g)?.length)
          ?.map((group: GroupData) => {
            const groupAssignments = getGroupAssignments(group);
            return (
              <Card
                key={group.id}
                align="left"
                className="max-h-120 lg:h-120"
              >
                <CardHeader className="border-b">
                  <HStack justify="space-between">
                    <HStack align="center">
                      <Earth size={18} />
                      <h2>{group.name}</h2>
                    </HStack>
                    <span className="text-muted-foreground font-medium border rounded-xl px-2">
                      {groupAssignments?.length}
                    </span>
                  </HStack>
                </CardHeader>
                <CardContent className="overflow-y-auto">
                  {groupAssignments?.map((a) => (
                    <div
                      key={a.id}
                      className="grid grid-cols-7"
                    >
                      <Button
                        variant="outline"
                        size="fill"
                        className="border-gray! col-span-3"
                        asChild
                      >
                        <Link href={`/manage/registrations/view/${a.child.id}`}>
                          <VStack
                            gap={0}
                            className="w-full overflow-hidden text-center"
                          >
                            <span className="font-medium truncate">{getFullName(a.child)}</span>
                            <small className="text-muted-foreground truncate">{a.child.role.name}</small>
                          </VStack>
                        </Link>
                      </Button>
                      <Link2
                        size={18}
                        onClick={() => setDeleteTargetId(a.id)}
                        className="text-muted-foreground m-auto hover:text-destructive hover:cursor-pointer"
                      />
                      <Button
                        variant="outline"
                        size="fill"
                        className="border-gray! col-span-3"
                        asChild
                      >
                        <Link href={`/manage/registrations/view/${a.parent.id}`}>
                          <VStack
                            gap={0}
                            className="w-full overflow-hidden text-center"
                          >
                            <span className="font-medium max-w-full truncate">{getFullName(a.parent)}</span>
                            <small className="text-muted-foreground truncate">{a.parent.role.name}</small>
                          </VStack>
                        </Link>
                      </Button>
                    </div>
                  ))}
                </CardContent>
              </Card>
            );
          })}
      </div>
    </>
  );
};

export { AssignmentListTable };
