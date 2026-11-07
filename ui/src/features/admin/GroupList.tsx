import { VStack } from "@/components/ui-custom/Flex";
import { InputPlus, InputSubmitProps } from "@/components/ui-custom/InputPlus";
import { TableListFilterable } from "@/components/ui-custom/table/TableList";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BuiltTable } from "@/components/utils/UserTableList";
import { CreateGroupDocument, GroupListQueryDocument } from "@/graphql";
import { execMutation, execQuery } from "@/lib/graphql/client";
import { GroupData, RegistrationData } from "@/lib/graphql/schema";
import { getFullName } from "@/lib/registrations";
import { ColumnDef } from "@tanstack/table-core";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const GroupCreator = () => {
  const router = useRouter();
  const handleSubmit = async (event: InputSubmitProps) => {
    if (event.target.value == "") {
      return;
    }

    const result = (await execMutation(CreateGroupDocument, { name: event.target.value }))?.group as
      | Record<string, string>
      | undefined;
    if (!result) {
      return;
    }
    const { create } = result;
    router.push(`/admin/groups/${create}`);
  };

  return (
    <Card
      align="left"
      data-testid="group-creator"
    >
      <CardHeader>
        <CardTitle>Create New Group</CardTitle>
      </CardHeader>
      <CardContent>
        <InputPlus
          onSubmit={handleSubmit}
          actionLabel="Create"
          placeholder="New Group Name"
          testId="group-name-input"
          actionTestId="group-create-button"
        />
      </CardContent>
    </Card>
  );
};

const GroupListTable = ({ onSelect }: { onSelect?: (group: GroupData) => void } = {}) => {
  interface GroupRow {
    Name: string;
    group: GroupData;
  }

  const [tableData, setTableData] = useState<BuiltTable<GroupRow> | undefined>();

  const populateTable = async () => {
    const groups = (await execQuery(GroupListQueryDocument))?.groups as GroupData[];

    const rows = groups.map((group: GroupData) => ({
      Name: group?.name,
      group: group
    }));

    const columns: ColumnDef<GroupRow>[] = [
      { accessorKey: "Name", header: "Name" },
      {
        accessorKey: "Leaders",
        header: "Leaders",
        cell: ({ row }) =>
          row.original.group.leaders.map((leader: RegistrationData) => (
            <Button
              asChild
              key={leader.id}
              variant="outline"
              size="fill"
              className="p-2 max-w-48 overflow-hidden text-center"
            >
              <Link href={`/manage/registrations/view/${leader.id}`}>
                <VStack
                  height="fit-content"
                  gap={0}
                >
                  <span className="text-xs">{leader.role.name}</span>
                  <span className="text-sm font-medium">{getFullName(leader)}</span>
                </VStack>
              </Link>
            </Button>
          ))
      },
      {
        accessorKey: "Action",
        header: "Action",
        cell: ({ row }) => {
          const group = row.original.group;

          return onSelect ? (
            <Button
              onClick={() => onSelect && onSelect(group)}
              size="fill"
            >
              Select
            </Button>
          ) : (
            <Button
              asChild
              size="fill"
            >
              <Link href={`/admin/groups/${group.id}`}>Manage</Link>
            </Button>
          );
        }
      }
    ];

    setTableData({ columns, data: rows });
  };

  useEffect(() => {
    populateTable();
  }, []);

  return (
    <>
      <TableListFilterable
        id="group"
        columns={tableData?.columns}
        data={tableData?.data}
        defaultCols={["Name", "Leaders", "Action"]}
      />
    </>
  );
};

export { GroupCreator, GroupListTable };
