import { HStack, VStack } from "@/components/ui-custom/Flex";
import { InputPlus } from "@/components/ui-custom/InputPlus";
import { TableList } from "@/components/ui-custom/table/TableList";
import "@/components/ui-custom/table/TableList.css";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { RegistrationGlobalSearchDocument, RoleCountsQueryDocument, RoleRegistrationsTableDocument } from "@/graphql";
import { execQuery } from "@/lib/graphql/client";
import { AssignmentData, RegistrationData, RoleData } from "@/lib/graphql/schema";
import { useSearchParamsSetter } from "@/lib/hooks";
import { getFullName } from "@/lib/registrations";
import { storageGet, storageRemove, storageSet, tableStateKey } from "@/lib/storage";
import { ColumnDef, TableState } from "@tanstack/table-core";
import { Link2, Link2Off, Mail, MessageSquare, Search, Users } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

export interface UserTableRow {
  [key: string]: unknown;
  registration: RegistrationData;
}

// Table state key used when filter and column settings are shared across roles.
export const SHARED_TABLE_ID = "registrationTableShared";
export const SYNC_TABLE_KEY = "syncTableAcrossRoles";

export interface BuiltTable<TRow = UserTableRow> {
  columns: ColumnDef<TRow>[];
  data: TRow[];
}

/**
Renders the assignment links for one registration row. Assignments where the row's
registration is the parent link to the children, and the others link to the parents.
Supervisor assignments are labeled as oversight instead of a coaching match.
 */
const AssignmentsCell = ({
  registrationId,
  assignments
}: {
  registrationId: string;
  assignments: AssignmentData[];
}) => (
  <>
    {assignments.map((assignment: AssignmentData) => {
      const isParent = assignment.parent?.id == registrationId;
      const person = isParent ? assignment.child : assignment.parent;

      // Skip assignments whose other side the current user cannot read.
      if (!person) {
        return null;
      }

      // Supervisor assignments indicate oversight, not a coaching match, so label them differently.
      if (assignment.type == "supervisor" && assignment.parent) {
        const supervisor = assignment.parent;

        return (
          <Button
            asChild
            key={assignment.id}
            variant="secondary"
            size="fill"
            className="p-2 max-w-48 overflow-hidden text-center"
            data-testid="supervisor-assignment"
          >
            <Link href={`/manage/registrations/view/${person.id}`}>
              <VStack
                height="fit-content"
                gap={0}
              >
                <span className="text-xs">{isParent ? "Supervising Onboarding" : "Onboarding Supervisor"}</span>
                <span className="text-sm font-medium">{getFullName(isParent ? person : supervisor)}</span>
              </VStack>
            </Link>
          </Button>
        );
      }

      return (
        <Button
          asChild
          key={assignment.id}
          variant="outline"
          size="fill"
          className="p-2 max-w-48 overflow-hidden text-center"
        >
          <Link href={`/manage/registrations/view/${person.id}`}>
            <VStack
              height="fit-content"
              gap={0}
            >
              <span className="text-xs">{person.role?.name}</span>
              <span className="text-sm font-medium">{getFullName(person)}</span>
            </VStack>
          </Link>
        </Button>
      );
    })}
  </>
);

/**
Renders the communication counts for one registration row, using an icon and
count for each of comments and emails.
 */
const CommunicationCell = ({ commentCount, emailCount }: { commentCount: number; emailCount: number }) => {
  return (
    <HStack
      gap={12}
      align="center"
    >
      {emailCount > 0 && (
        <HStack
          gap={4}
          align="center"
          title="Emails"
          className="text-green-600"
        >
          <Mail size={20} />
          <span className="text-sm">{emailCount}</span>
        </HStack>
      )}
      {commentCount > 0 && (
        <HStack
          gap={4}
          align="center"
          title="Comments"
          className="text-yellow"
        >
          <MessageSquare size={20} />
          <span className="text-sm">{commentCount}</span>
        </HStack>
      )}
    </HStack>
  );
};

/**
 * Build the table data for a registration list. This includes group, assignment, action, etc. data.
 * The row values stay primitive, and the assignment and action cells render through the
 * column definitions, so exports and sorting never depend on rendered markup.
 */
const buildData = (
  actionLabel: string,
  registrations: RegistrationData[],
  onSelect: (registration: RegistrationData) => void,
  limitColumns?: string[]
): BuiltTable => {
  const dataKeys = new Set<string>();

  const rows = registrations.map((registration: RegistrationData) => {
    const row: UserTableRow = {
      ...registration.data,
      Name: getFullName(registration),
      Role: registration.role?.name || "Unknown",
      Group: registration?.groups.at(0)?.name || "Unknown",
      Date: new Date(registration.date).toLocaleDateString("en-US"),
      registration: registration
    };

    Object.keys(row).forEach((key) => {
      if (key !== "assignments" && key !== "registration") {
        dataKeys.add(key);
      }
    });

    return row;
  });

  const capitalizeFirstLetter = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

  const columns: ColumnDef<UserTableRow>[] = [
    ...Array.from(dataKeys).map((key) => ({
      accessorKey: key,
      header: key
    })),
    {
      accessorKey: "Assignments",
      header: "Assignments",
      // Derive the filter value from the assignments, so the column filter offers Assigned/Unassigned.
      accessorFn: (row) => (row.registration.assignments.length > 0 ? "Assigned" : "Unassigned"),
      meta: { plainCell: false },
      cell: ({ row }) => (
        <AssignmentsCell
          registrationId={row.original.registration.id}
          assignments={row.original.registration.assignments}
        />
      )
    },
    {
      accessorKey: "Status",
      header: "Status",
      accessorFn: (row) => capitalizeFirstLetter(row.registration.status),
      meta: { plainCell: false },
      cell: ({ row }) => {
        const status = row.original.registration.status || "Unknown";
        const statusCapitalized = capitalizeFirstLetter(status);
        const statusVariant = status == "active" ? "success" : status == "underway" ? "warning" : "outline";
        return <Badge variant={statusVariant}>{statusCapitalized}</Badge>;
      }
    },
    {
      accessorKey: "Activity",
      header: "Activity",
      // Sort and export on the combined count, while the cell renders the split counts.
      accessorFn: (row) => (row.registration.commentCount || 0) + (row.registration.emailCount || 0),
      meta: { plainCell: false, filterOptions: ["Has emails", "Has comments", "No activity"] },
      // Presence filter: a row matches when it has any of the selected communication types,
      // or no communication at all when "No activity" is selected.
      filterFn: (row, _columnId, filterValues: string[]) => {
        if (!filterValues || filterValues.length === 0) {
          return true;
        }

        const commentCount = row.original.registration.commentCount || 0;
        const emailCount = row.original.registration.emailCount || 0;
        return (
          (filterValues.includes("Has emails") && emailCount > 0) ||
          (filterValues.includes("Has comments") && commentCount > 0) ||
          (filterValues.includes("No activity") && commentCount === 0 && emailCount === 0)
        );
      },
      cell: ({ row }) => (
        <CommunicationCell
          commentCount={row.original.registration.commentCount || 0}
          emailCount={row.original.registration.emailCount || 0}
        />
      )
    },
    {
      accessorKey: "Action",
      header: "Action",
      cell: ({ row }) => (
        <Button
          size="fill"
          onClick={() => onSelect(row.original.registration)}
          className="text-sm"
        >
          {actionLabel || "Select"}
        </Button>
      )
    }
  ];

  return {
    columns: columns.filter(
      (col) => !limitColumns || (typeof col.header == "string" && limitColumns.includes(col.header))
    ),
    data: rows
  };
};

const UserTableList = ({
  roles,
  onSelect,
  actionLabel = "Select",
  onlyAssigned = false,
  limitColumns
}: {
  roles?: string[];
  onSelect: (registrationData: RegistrationData) => void;
  actionLabel?: string;
  onlyAssigned?: boolean;
  limitColumns?: string[];
}) => {
  const [tableData, setTableData] = useState<BuiltTable | undefined>();
  const [searchTerm, setSearchTerm] = useState("");

  // Counter that identifies the most recent table request, so slow responses cannot overwrite newer ones.
  const requestSequenceRef = useRef(0);

  const [activeRoles, setActiveRoles] = useState<string[] | undefined>(roles);
  const [roleData, setRoleData] = useState<RoleData[] | undefined>();
  const [syncAcrossRoles, setSyncAcrossRoles] = useState<boolean>(false);

  const showRolePicker = roles === undefined;

  const syncRoles = async () => {
    const roles = (await execQuery(RoleCountsQueryDocument))?.roles as RoleData[];
    setRoleData(roles);
  };

  const handleSelect = (selectedRegistration?: RegistrationData) => {
    if (selectedRegistration) {
      onSelect(selectedRegistration);
    }
  };

  const populateTable = async () => {
    if (!activeRoles) {
      return;
    }

    const requestSequence = ++requestSequenceRef.current;

    // Get people from combined roles.

    const registrations = (await execQuery(RoleRegistrationsTableDocument, { roles: activeRoles, onlyAssigned }))
      ?.registrations as RegistrationData[];

    // Ignore the response if a newer table request has started while it was in flight.
    if (requestSequence !== requestSequenceRef.current) {
      return;
    }

    const data = buildData(actionLabel, registrations, handleSelect, limitColumns);

    setTableData(data);
  };

  // When syncing is enabled, every role uses the same table state key, so column and filter
  // settings carry over between roles. The current settings are copied over on toggle so the
  // active view is preserved.
  const handleSyncToggle = () => {
    const next = !syncAcrossRoles;

    if (activeRoles) {
      const currentKey = tableStateKey(activeRoles.join("-"));
      const sharedKey = tableStateKey(SHARED_TABLE_ID);

      if (next) {
        const currentState = storageGet<TableState>(currentKey);
        if (currentState) {
          storageSet(sharedKey, currentState);
        }
      } else {
        const sharedState = storageGet<TableState>(sharedKey);
        if (sharedState) {
          storageSet(currentKey, sharedState);
        }
      }
    }

    setSyncAcrossRoles(next);
    storageSet(SYNC_TABLE_KEY, next);
  };

  const handleRoleSelect = (roleId: string) => {
    if (roleId == "__default") {
      setActiveRoles(undefined);
      setTableData(undefined);
      storageRemove("tableRole");
      return;
    }

    setActiveRoles([roleId]);
    setTableData(undefined);
    storageSet("tableRole", roleId);
  };

  useEffect(() => {
    populateTable();
  }, [activeRoles, actionLabel, onlyAssigned]);

  // Load last role and sync preference from local storage, unless roles are explicitly provided.
  useEffect(() => {
    if (roles !== undefined) {
      return;
    }

    setSyncAcrossRoles(storageGet<boolean>(SYNC_TABLE_KEY) ?? false);

    const roleId = storageGet<string>("tableRole");
    if (!roleId) {
      return;
    }

    setActiveRoles([roleId]);
  }, []);

  useEffect(() => {
    syncRoles();
  }, []);

  return (
    <>
      <VStack
        grow
        className="min-h-0"
      >
        <HStack
          gap={16}
          hidden={!activeRoles}
        >
          <InputPlus
            placeholder="Search registrations..."
            onChange={(e) => setSearchTerm(e.target.value)}
            value={searchTerm}
          >
            <Search size={18} />
          </InputPlus>

          {showRolePicker && (
            <HStack
              align="center"
              className="border-b-3 border-accent font-medium"
              gap={4}
            >
              <Users size={18} />
              <select
                onChange={(e) => handleRoleSelect(e.target.value)}
                value={showRolePicker ? activeRoles?.at(0) : undefined}
                className="text-sm"
              >
                <option value="__default">Select a role</option>
                {roleData
                  ?.toSorted((a, b) => a.name.localeCompare(b.name))
                  .map((role) => (
                    <option
                      key={role.id}
                      value={role.id}
                    >
                      {role.name} ({role.count})
                    </option>
                  ))}
              </select>
              <Tooltip delayDuration={400}>
                <TooltipTrigger asChild>
                  <Button
                    variant="invisible"
                    size="icon"
                    aria-pressed={syncAcrossRoles}
                    data-testid="sync-roles-toggle"
                    onClick={handleSyncToggle}
                    className={syncAcrossRoles ? "text-accent" : "text-gray"}
                  >
                    {syncAcrossRoles ? <Link2 size={16} /> : <Link2Off size={16} />}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  {syncAcrossRoles
                    ? "Synced: filters and columns are shared across roles"
                    : "Sync filters and columns across roles"}
                </TooltipContent>
              </Tooltip>
            </HStack>
          )}
        </HStack>

        {activeRoles ? (
          <TableList
            columns={tableData?.columns}
            data={tableData?.data}
            id={syncAcrossRoles ? SHARED_TABLE_ID : (activeRoles || []).join("-")}
            defaultCols={["Role", "Group", "Name", "Email", "Assignments", "Date", "Activity", "Status", "Action"]}
            globalTerm={searchTerm}
            onReset={() => setSearchTerm("")}
          />
        ) : (
          <VStack
            grow
            align="center"
            className="p-4"
            gap={16}
          >
            <Card>
              <CardHeader>
                <HStack
                  align="center"
                  justify="center"
                >
                  <Users size={18} />
                  <CardTitle>Select a role</CardTitle>
                </HStack>
              </CardHeader>
              <CardContent>
                {roleData
                  ?.toSorted((a, b) => a.name.localeCompare(b.name))
                  .map((role) => (
                    <Button
                      variant="outline"
                      key={role.id}
                      onClick={() => handleRoleSelect(role.id)}
                    >
                      {role.name}
                    </Button>
                  ))}
              </CardContent>
            </Card>
          </VStack>
        )}
      </VStack>
    </>
  );
};

const UserGlobalSearchList = ({ onSelect }: { onSelect?: (registrationData: RegistrationData) => void }) => {
  const params = useSearchParams();
  const paramsSetter = useSearchParamsSetter();
  const router = useRouter();

  const [searchTerm, setSearchTerm] = useState<string>(params.get("gq") || "");
  const [expanded, setExpanded] = useState<boolean>(false);
  const [registrations, setRegistrations] = useState<RegistrationData[]>();

  // Counter that identifies the most recent search request, so slow responses cannot overwrite newer ones.
  const searchSequenceRef = useRef(0);

  const doSearch = async () => {
    if (searchTerm === "") {
      return;
    }

    setExpanded(true);
    const searchSequence = ++searchSequenceRef.current;

    // Fuzzy search

    const registrations = (await execQuery(RegistrationGlobalSearchDocument, { searchTerm: searchTerm }))
      ?.registrations as RegistrationData[];

    // Ignore the response if a newer search has started while it was in flight.
    if (searchSequence === searchSequenceRef.current) {
      setRegistrations(registrations);
      paramsSetter({ gq: searchTerm });
    }
  };

  // Delayed query.
  useEffect(() => {
    if (searchTerm === "") {
      // Invalidate any in-flight search response, so it cannot repopulate the cleared results.
      searchSequenceRef.current++;
      setExpanded(false);
      setRegistrations(undefined);
      paramsSetter({ gq: undefined });
    }

    const timer = setTimeout(doSearch, 1000);

    return () => {
      clearTimeout(timer);
    };
  }, [searchTerm]);

  const defaultOnSelect = (registration: RegistrationData) => {
    router.push(`/manage/registrations/view/${registration.id}`);
  };

  const data = useMemo(() => {
    if (!registrations) {
      return;
    }

    return buildData("Select", registrations, onSelect || defaultOnSelect);
  }, [registrations]);

  return (
    <>
      <div>
        <InputPlus
          placeholder="Search All Registrations..."
          onChange={(e) => setSearchTerm(e.target.value)}
          value={searchTerm}
        >
          <Search />
        </InputPlus>
      </div>
      <VStack
        style={{
          maxHeight: !expanded ? 0 : 480,
          opacity: !expanded ? 0 : 1,
          marginBottom: !expanded ? 0 : 16
        }}
        className="transition-all"
      >
        <TableList
          id="global"
          columns={data?.columns}
          data={data?.data}
          defaultCols={["Role", "Group", "Name", "Email", "Date", "Activity", "Action"]}
          onReset={() => setSearchTerm("")}
        />
      </VStack>
    </>
  );
};

export { buildData, UserGlobalSearchList, UserTableList };
