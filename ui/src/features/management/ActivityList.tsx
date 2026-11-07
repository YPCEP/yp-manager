import { HStack } from "@/components/ui-custom/Flex";
import { ConfirmDialog } from "@/components/ui-custom/modal/ConfirmDialog";
import { TableListFilterable } from "@/components/ui-custom/table/TableList";
import { Button } from "@/components/ui/button";
import { BuiltTable } from "@/components/utils/UserTableList";
import { ActivityListDeleteActivityDocument, ActivityListQueryDocument } from "@/graphql";
import { execMutation, execQuery } from "@/lib/graphql/client";
import { ActivityData } from "@/lib/graphql/schema";
import { getFullName } from "@/lib/registrations";
import { ColumnDef } from "@tanstack/table-core";
import { Trash } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";

const ActivityListTable = ({ onSelect }: { onSelect?: (activity: ActivityData) => void }) => {
  const [tableData, setTableData] = useState<BuiltTable<ActivityRow> | undefined>();
  const [deleteTargetId, setDeleteTargetId] = useState<string | undefined>();

  const handleDelete = async (activityId: string) => {
    const success = (await execMutation(ActivityListDeleteActivityDocument, { id: activityId }))?.activity as
      | boolean
      | undefined;
    if (!success) {
      toast.error("Could not delete activity. Do you have permission to do so?");
      return;
    }

    setDeleteTargetId(undefined);
    await populateTable();
  };

  interface ActivityRow {
    "Assigned To": string;
    "Assigned By": string;
    Date: string;
    activity: ActivityData;
  }

  const populateTable = async () => {
    const activities = (await execQuery(ActivityListQueryDocument, {}, "no-cache"))?.activities as
      | ActivityData[]
      | undefined;
    if (!activities) {
      return;
    }

    const rows = activities.map((activity: ActivityData) => ({
      "Assigned To": getFullName(activity.assignedTo),
      "Assigned By":
        "name" in activity?.assignedBy ? activity?.assignedBy.name : getFullName(activity?.assignedBy) || "Unassigned",
      Date: activity?.date
        ? new Date(activity.date).toLocaleDateString("en-US", {
            year: "numeric",
            month: "numeric",
            day: "numeric"
          })
        : "",
      activity: activity
    }));

    const columns: ColumnDef<ActivityRow>[] = [
      { accessorKey: "Assigned To", header: "Assigned To" },
      { accessorKey: "Assigned By", header: "Assigned By" },
      {
        accessorKey: "Activity Type",
        header: "Activity Type",

        // Use markup (div) to trick into full size cell width.
        cell: ({ row }) => <div>{row.original.activity?.type?.name || ""}</div>
      },
      { accessorKey: "Date", header: "Date" },
      { accessorKey: "Notes", header: "Notes" },
      {
        accessorKey: "Action",
        header: "Action",
        cell: ({ row }) => {
          const activity = row.original.activity;

          return onSelect ? (
            <Button
              onClick={() => onSelect && onSelect(activity)}
              size="fill"
            >
              Select
            </Button>
          ) : (
            <HStack
              justify="center"
              gap={4}
            >
              <Button
                asChild
                size="fill"
                className="w-fit"
              >
                <Link href={`/manage/activities/${activity.id}`}>View</Link>
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => activity.id && setDeleteTargetId(activity.id)}
              >
                <Trash
                  size={18}
                  className="text-destructive"
                />
              </Button>
            </HStack>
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
      <ConfirmDialog
        open={deleteTargetId !== undefined}
        title="Delete this activity?"
        message="This activity, including its notes and attachments, will be permanently removed."
        confirmLabel="Delete"
        destructive
        onConfirm={() => deleteTargetId && handleDelete(deleteTargetId)}
        onCancel={() => setDeleteTargetId(undefined)}
      />
      <TableListFilterable
        id="activity"
        columns={tableData?.columns}
        data={tableData?.data}
        defaultCols={["Assigned To", "Assigned By", "Activity Type", "Date", "Notes", "Action"]}
        placeholder="Search activities..."
      />
    </>
  );
};

export { ActivityListTable };
