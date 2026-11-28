import { HStack, VStack } from "@/components/ui-custom/Flex";
import { InputPlus, InputSubmitProps } from "@/components/ui-custom/InputPlus";
import { TableList } from "@/components/ui-custom/table/TableList";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BuiltTable } from "@/components/utils/UserTableList";
import { AdminRoleListQueryDocument, CreateRoleDocument } from "@/graphql";
import { execMutation, execQuery } from "@/lib/graphql/client";
import { RoleData } from "@/lib/graphql/schema";
import { ColumnDef } from "@tanstack/table-core";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const RoleCreator = () => {
  const router = useRouter();

  const handleSubmit = async (event: InputSubmitProps) => {
    if (event.target.value == "") {
      return;
    }

    const result = (await execMutation(CreateRoleDocument, { name: event.target.value }))?.role as
      Record<string, string> | undefined;
    if (!result?.create) {
      return;
    }

    router.push(`/admin/roles/${result.create}`);
  };

  return (
    <Card
      align="left"
      data-testid="role-creator"
    >
      <CardHeader>
        <CardTitle>Create New Role</CardTitle>
      </CardHeader>
      <CardContent>
        <InputPlus
          onSubmit={handleSubmit}
          actionLabel="Create"
          placeholder="New Role Name"
          testId="role-name-input"
          actionTestId="role-create-button"
        />
      </CardContent>
    </Card>
  );
};

const RoleListTable = () => {
  interface RoleRow {
    Name: string;
    Members: number;
    Status: string;
    role: RoleData;
  }

  const [tableData, setTableData] = useState<BuiltTable<RoleRow> | undefined>();

  const populateTable = async () => {
    const roles = ((await execQuery(AdminRoleListQueryDocument, {}, "no-cache"))?.roles ?? []) as RoleData[];

    const rows = roles
      .toSorted((a, b) => a.name.localeCompare(b.name))
      .map((role) => ({
        Name: role.name,
        Members: role.count,
        Status: role.locked ? "Locked" : role.protected ? "Protected" : "Custom",
        role: role
      }));

    const columns: ColumnDef<RoleRow>[] = [
      { accessorKey: "Name", header: "Name" },
      { accessorKey: "Members", header: "Members" },
      {
        accessorKey: "Features",
        header: "Features",
        cell: ({ row }) => (
          <HStack
            wrap
            className="max-w-100"
          >
            {[...new Set(row.original.role.features)].map((feat: string) => (
              <Badge
                variant="secondary"
                key={feat}
              >
                {feat}
              </Badge>
            ))}
          </HStack>
        )
      },
      {
        accessorKey: "Read",
        header: "Read Roles",
        cell: ({ row }) => (
          <VStack>
            {[...new Set(row.original.role.canReadIds)].map((id: string) => (
              <Badge
                variant="outline"
                key={id}
              >
                {id}
              </Badge>
            ))}
          </VStack>
        )
      },
      {
        accessorKey: "Write",
        header: "Write Roles",
        cell: ({ row }) => (
          <VStack>
            {[...new Set(row.original.role.canWriteIds)].map((id: string) => (
              <Badge
                variant="outline"
                key={id}
              >
                {id}
              </Badge>
            ))}
          </VStack>
        )
      },
      {
        accessorKey: "Action",
        header: "Action",
        cell: ({ row }) => (
          <Button
            asChild
            size="fill"
          >
            <Link href={`/admin/roles/${row.original.role.id}`}>Manage</Link>
          </Button>
        )
      }
    ];

    setTableData({ columns, data: rows });
  };

  useEffect(() => {
    populateTable();
  }, []);

  return (
    <TableList
      id="role"
      columns={tableData?.columns}
      data={tableData?.data}
      defaultCols={["Name", "Members", "Features", "Read", "Write", "Action"]}
    />
  );
};

const RoleList = () => {
  return (
    <>
      <RoleCreator />
      <RoleListTable />
    </>
  );
};

export { RoleList, RoleListTable };
