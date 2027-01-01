import { HStack, VStack } from "@/components/ui-custom/Flex";
import { InputPlus, InputSubmitProps } from "@/components/ui-custom/InputPlus";
import { ConfirmDialog } from "@/components/ui-custom/modal/ConfirmDialog";
import { Modal } from "@/components/ui-custom/modal/Modal";
import { Skeleton } from "@/components/ui-custom/skeleton/Skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { TopbarContext } from "@/features/navbar/Topbar";
import { AdminRoleListQueryDocument, DeleteRoleDocument, MergeRoleDocument, WriteRoleDocument } from "@/graphql";
import { execMutation } from "@/lib/graphql/client";
import { RoleData } from "@/lib/graphql/schema";
import { useGqlQuery } from "@/lib/graphql/useGqlQuery";
import { AlertTriangle, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useContext, useEffect, useId, useState } from "react";
import { toast } from "react-toastify";

/** Editor for a list of free-form string values, such as features and flags. */
const TagListEditor = ({
  values,
  onChange,
  placeholder,
  disabled
}: {
  values: string[];
  onChange: (values: string[]) => void;
  placeholder: string;
  disabled?: boolean;
}) => {
  const handleAdd = (event: InputSubmitProps) => {
    const value = event.target.value.trim();
    if (!value || values.includes(value)) {
      return;
    }

    onChange([...values, value]);
  };

  return (
    <VStack
      gap={8}
      align="start"
    >
      <HStack
        wrap
        gap={8}
      >
        {values.map((value) => (
          <Badge
            key={value}
            variant="secondary"
          >
            {value}
            {!disabled && (
              <button
                type="button"
                onClick={() => onChange(values.filter((item) => item !== value))}
                aria-label={`Remove ${value}`}
              >
                <X size={12} />
              </button>
            )}
          </Badge>
        ))}
        {values.length === 0 && <small>None</small>}
      </HStack>
      {!disabled && (
        <InputPlus
          onSubmit={handleAdd}
          actionLabel="Add"
          placeholder={placeholder}
        />
      )}
    </VStack>
  );
};

/** Editor for a list of role IDs, rendered as checkboxes. */
const RoleIdSelector = ({
  selectedIds,
  onChange,
  roles,
  disabled
}: {
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  roles: RoleData[];
  disabled?: boolean;
}) => {
  const selectorId = useId();

  const toggleRole = (roleId: string) => {
    if (disabled) {
      return;
    }

    if (selectedIds.includes(roleId)) {
      onChange(selectedIds.filter((id) => id !== roleId));
    } else {
      onChange([...selectedIds, roleId]);
    }
  };

  return (
    <VStack
      wrap
      gap={16}
    >
      {roles.map((role) => (
        <HStack
          key={role.id}
          align="center"
          gap={8}
        >
          <input
            type="checkbox"
            id={`${selectorId}-role-${role.id}`}
            checked={selectedIds.includes(role.id)}
            disabled={disabled}
            onChange={() => toggleRole(role.id)}
            className="h-4 w-4 accent-accent"
          />
          <Label
            htmlFor={`${selectorId}-role-${role.id}`}
            className="cursor-pointer"
          >
            {role.name}
          </Label>
        </HStack>
      ))}
    </VStack>
  );
};

/** Compares two string lists, ignoring order. */
const sameValues = (a: string[], b: string[]) => {
  if (a.length !== b.length) {
    return false;
  }

  const sortedA = [...a].sort();
  const sortedB = [...b].sort();
  return sortedA.every((value, index) => value === sortedB[index]);
};

const RoleDetail = ({ id }: { id: string }) => {
  const topbar = useContext(TopbarContext);
  const router = useRouter();

  const { data, reload } = useGqlQuery(AdminRoleListQueryDocument, {}, "no-cache");
  const roles = ((data?.roles ?? []) as RoleData[]).toSorted((a, b) => a.name.localeCompare(b.name));
  const role = roles.find((item) => item.id === id);

  const [name, setName] = useState("");
  const [features, setFeatures] = useState<string[]>([]);
  const [flags, setFlags] = useState<string[]>([]);
  const [canReadIds, setCanReadIds] = useState<string[]>([]);
  const [canWriteIds, setCanWriteIds] = useState<string[]>([]);
  const [matchRoles, setMatchRoles] = useState<string[]>([]);

  // Which guarded action is pending confirmation, if any.
  const [confirmAction, setConfirmAction] = useState<"save" | "discard" | "delete" | undefined>();
  const [mergeOpen, setMergeOpen] = useState(false);
  const [mergeTarget, setMergeTarget] = useState("");

  useEffect(() => {
    if (!role) {
      return;
    }

    setName(role.name);
    setFeatures(role.features ?? []);
    setFlags(role.flags ?? []);
    setCanReadIds(role.canReadIds ?? []);
    setCanWriteIds(role.canWriteIds ?? []);
    setMatchRoles(role.matchRoles ?? []);
  }, [role]);

  useEffect(() => {
    if (!role) {
      return;
    }

    topbar.setPaths([
      { name: "Admin", url: "/admin" },
      { name: "Roles", url: "/admin/roles" },
      { name: `Edit: ${role.name}` } // Add 'edit' in case role name is 'Admin' and conflicts with first path.
    ]);
  }, [role]);

  const handleSave = async () => {
    const response = (
      await execMutation(WriteRoleDocument, {
        id,
        name,
        features,
        flags,
        canReadIds,
        canWriteIds,
        matchRoles
      })
    )?.role as Record<string, boolean> | undefined;

    setConfirmAction(undefined);

    if (!response?.write) {
      toast.error("Failed to save role. It may be locked.");
      return;
    }

    toast.success("Role saved successfully");
    reload();
  };

  const handleDiscard = () => {
    if (!role) {
      return;
    }

    setName(role.name);
    setFeatures(role.features ?? []);
    setFlags(role.flags ?? []);
    setCanReadIds(role.canReadIds ?? []);
    setCanWriteIds(role.canWriteIds ?? []);
    setMatchRoles(role.matchRoles ?? []);

    setConfirmAction(undefined);
    toast.success("Changes discarded");
  };

  const handleDelete = async () => {
    const response = (await execMutation(DeleteRoleDocument, { id }))?.role as Record<string, boolean> | undefined;

    setConfirmAction(undefined);

    // Likely locked.
    if (!response?.delete) {
      return;
    }

    toast.success("Role deleted successfully");
    router.push("/admin/roles");
  };

  const handleMerge = async () => {
    if (!mergeTarget) {
      return;
    }

    const response = (await execMutation(MergeRoleDocument, { sourceId: id, targetId: mergeTarget }))?.role as
      Record<string, boolean> | undefined;

    setMergeOpen(false);

    // Likely locked.
    if (!response?.merge) {
      return;
    }

    toast.success("Role migrated successfully");
    reload();
  };

  if (!role) {
    return (
      <Skeleton
        margin={30}
        width="100%"
        height="50vh"
        deps={[data]}
      />
    );
  }

  const editable = !role.locked;

  // Whether the form has edits that have not been saved yet.
  const isDirty =
    name !== role.name ||
    !sameValues(features, role.features ?? []) ||
    !sameValues(flags, role.flags ?? []) ||
    !sameValues(canReadIds, role.canReadIds ?? []) ||
    !sameValues(canWriteIds, role.canWriteIds ?? []) ||
    !sameValues(matchRoles, role.matchRoles ?? []);

  return (
    <>
      <ConfirmDialog
        open={confirmAction !== undefined}
        title={
          confirmAction === "delete"
            ? "Delete this role?"
            : confirmAction === "discard"
              ? "Discard changes?"
              : "Save changes?"
        }
        message={
          confirmAction === "delete"
            ? "This role will be permanently removed. This cannot be undone."
            : confirmAction === "discard"
              ? "Your unsaved changes will be reverted."
              : "Changes will apply immediately for all users with this role."
        }
        confirmLabel={confirmAction === "delete" ? "Delete" : confirmAction === "discard" ? "Discard" : "Save"}
        destructive
        onConfirm={() => {
          if (confirmAction === "delete") {
            handleDelete();
          } else if (confirmAction === "discard") {
            handleDiscard();
          } else {
            handleSave();
          }
        }}
        onCancel={() => setConfirmAction(undefined)}
      />

      <Modal
        open={mergeOpen}
        onClose={() => setMergeOpen(false)}
      >
        <VStack
          gap={16}
          className="p-4"
        >
          <h1>Migrate this role</h1>
          <small>
            All registrations, history, and other references to <b>{role.name}</b> will be moved to the selected role.
          </small>
          <NativeSelect
            value={mergeTarget}
            onChange={(event) => setMergeTarget(event.target.value)}
          >
            <NativeSelectOption value="">Select a role...</NativeSelectOption>
            {roles
              .filter((option) => option.id !== role.id)
              .map((option) => (
                <NativeSelectOption
                  key={option.id}
                  value={option.id}
                >
                  {option.name}
                </NativeSelectOption>
              ))}
          </NativeSelect>
          <HStack justify="end">
            <Button
              variant="outline"
              onClick={() => setMergeOpen(false)}
            >
              Cancel
            </Button>
            <Button
              disabled={!mergeTarget}
              onClick={handleMerge}
            >
              Migrate
            </Button>
          </HStack>
        </VStack>
      </Modal>

      <div className="main-content">
        <VStack gap={16}>
          <HStack
            justify="space-between"
            align="center"
          >
            <HStack
              align="center"
              gap={12}
            >
              <h1>Edit Role: {role.name}</h1>
              {role.locked && <Badge variant="destructive">Locked</Badge>}
              {role.protected && !role.locked && <Badge variant="secondary">Protected</Badge>}
            </HStack>
            {editable && (
              <HStack height="2.5rem">
                <Button
                  size="fill"
                  onClick={() => setConfirmAction("save")}
                  data-testid="role-save-button"
                >
                  Save Changes
                </Button>
                <Button
                  size="fill"
                  variant={isDirty ? "warning" : "outline"}
                  onClick={() => setConfirmAction("discard")}
                  data-testid="role-discard-button"
                >
                  Discard
                </Button>
                {!role.protected && (
                  <>
                    <Button
                      size="fill"
                      variant="outline"
                      onClick={() => setMergeOpen(true)}
                      data-testid="role-merge-button"
                    >
                      Migrate
                    </Button>
                    <Button
                      size="fill"
                      variant="destructive"
                      onClick={() => setConfirmAction("delete")}
                      data-testid="role-delete-button"
                    >
                      Delete
                    </Button>
                  </>
                )}
              </HStack>
            )}
          </HStack>

          {role.locked && (
            <HStack
              align="center"
              gap={8}
            >
              <AlertTriangle size={16} />
              <small>This role is locked. It cannot be changed or deleted.</small>
            </HStack>
          )}

          <VStack
            align="start"
            width="100%"
          >
            <Label htmlFor="id">ID</Label>
            <span className="font-light">{id}</span>
          </VStack>

          <VStack>
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              value={name}
              disabled={!editable}
              onChange={(event) => setName(event.target.value)}
            />
          </VStack>

          <Card align="left">
            <CardHeader>
              <CardTitle>Features</CardTitle>
              <small>Capabilities granted to users with this role.</small>
            </CardHeader>
            <CardContent>
              <TagListEditor
                values={features}
                onChange={setFeatures}
                placeholder="e.g. managepanel"
                disabled={!editable}
              />
            </CardContent>
          </Card>

          <Card align="left">
            <CardHeader>
              <CardTitle>Flags</CardTitle>
              <small>Marks this role as a target for assignments, invitations, and activities.</small>
            </CardHeader>
            <CardContent>
              <TagListEditor
                values={flags}
                onChange={setFlags}
                placeholder="e.g. assignment_target"
                disabled={!editable}
              />
            </CardContent>
          </Card>
          <HStack wrap>
            <Card
              align="left"
              size="grow"
            >
              <CardHeader>
                <CardTitle>Readable Roles</CardTitle>
                <small>{role.name} users view registrations with these roles.</small>
              </CardHeader>
              <CardContent>
                <RoleIdSelector
                  selectedIds={canReadIds}
                  onChange={setCanReadIds}
                  roles={roles}
                  disabled={!editable}
                />
              </CardContent>
            </Card>

            <Card
              align="left"
              size="grow"
            >
              <CardHeader>
                <CardTitle>Writable Roles</CardTitle>
                <small>{role.name} users modify registrations with these roles.</small>
              </CardHeader>
              <CardContent>
                <RoleIdSelector
                  selectedIds={canWriteIds}
                  onChange={setCanWriteIds}
                  roles={roles}
                  disabled={!editable}
                />
              </CardContent>
            </Card>

            <Card
              align="left"
              size="grow"
            >
              <CardHeader>
                <CardTitle>Match Roles</CardTitle>
                <small>{role.name} registrations match with these roles.</small>
              </CardHeader>
              <CardContent>
                <RoleIdSelector
                  selectedIds={matchRoles}
                  onChange={setMatchRoles}
                  roles={roles}
                  disabled={!editable}
                />
              </CardContent>
            </Card>
          </HStack>
        </VStack>
      </div>
    </>
  );
};

export { RoleDetail };
