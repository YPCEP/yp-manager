import { HStack, VStack } from "@/components/ui-custom/Flex";
import { ConfirmDialog } from "@/components/ui-custom/modal/ConfirmDialog";
import { Skeleton } from "@/components/ui-custom/skeleton/Skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { TopbarContext } from "@/features/navbar/Topbar";
import {
  ActivityTypesListQueryDocument,
  DeleteActivityTypeDocument,
  RoleListQueryDocument,
  WriteActivityTypeDocument
} from "@/graphql";
import { execMutation, execQuery } from "@/lib/graphql/client";
import { ActivityTypeData, RoleData } from "@/lib/graphql/schema";
import { useGqlQuery } from "@/lib/graphql/useGqlQuery";
import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useContext, useEffect, useState } from "react";
import Markdown from "react-markdown";
import { toast } from "react-toastify";

const RoleSelector = ({
  selectedRoleIds,
  onChange
}: {
  selectedRoleIds: string[];
  onChange: (ids: string[]) => void;
}) => {
  const { data } = useGqlQuery(RoleListQueryDocument);
  const roles = (data?.roles as RoleData[] | undefined) ?? [];

  const toggleRole = (roleId: string) => {
    if (selectedRoleIds.includes(roleId)) {
      onChange(selectedRoleIds.filter((id) => id !== roleId));
    } else {
      onChange([...selectedRoleIds, roleId]);
    }
  };

  return (
    <>
      {roles.map((role) => (
        <HStack
          key={role.id}
          align="center"
        >
          <input
            type="checkbox"
            id={`role-${role.id}`}
            checked={selectedRoleIds.includes(role.id)}
            onChange={() => toggleRole(role.id)}
            className="h-4 w-4 accent-accent"
          />
          <Label
            htmlFor={`role-${role.id}`}
            className="cursor-pointer"
          >
            {role.name}
          </Label>
        </HStack>
      ))}
    </>
  );
};

const FieldBuilder = ({ fields, onChange }: { fields: string[]; onChange: (fields: string[]) => void }) => {
  const addField = (name: string) => {
    onChange([...fields, name]);
  };

  const removeField = (index: number) => {
    const newFields = [...fields];
    newFields.splice(index, 1);
    onChange(newFields);
  };

  const updateField = (index: number, value: string) => {
    const newFields = [...fields];
    newFields[index] = value;
    onChange(newFields);
  };

  return (
    <div className="space-y-4">
      {fields.map((name, index) => (
        <HStack
          key={name}
          align="center"
        >
          <Input
            className="grow"
            value={name}
            onChange={(e) => updateField(index, e.target.value)}
            placeholder=""
          />
          <Button
            variant="destructive"
            size="icon"
            onClick={() => removeField(index)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </HStack>
      ))}
      <Button
        onClick={() => addField("New Field")}
        variant="outline"
        size="sm"
        className="w-full"
      >
        <Plus size={12} /> Add Field
      </Button>
    </div>
  );
};

const ActivityTypeDetail = ({ id }: { id: string }) => {
  const topbar = useContext(TopbarContext);
  const router = useRouter();

  const [data, setData] = useState<ActivityTypeData | undefined>();
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");

  // Which guarded action is pending confirmation, if any.
  const [confirmAction, setConfirmAction] = useState<"save" | "delete" | undefined>();

  const [fields, setFields] = useState<string[]>([]);
  const [requiredRoleIds, setRequiredRoleIds] = useState<string[]>([]);

  const fetchData = async () => {
    setLoading(true);

    const types = (await execQuery(ActivityTypesListQueryDocument, {}, "no-cache"))
      ?.activityTypes as ActivityTypeData[];
    const myType = types.find((t) => t.id === id);

    if (myType) {
      setName(myType.name || "");
      setCategory(myType.category || "");
      setDescription(myType.description || "");

      setData(myType);
      setFields(myType.fields?.fields || []);
      setRequiredRoleIds(myType.requiredRoleIds || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!data) {
      return;
    }

    topbar.setPaths([
      { name: "Admin", url: "/admin" },
      { name: "Activity Types", url: "/admin/activity-types" },
      { name: data.name }
    ]);
  }, [data]);

  useEffect(() => {
    fetchData();
  }, [id]);

  const handleSave = async () => {
    const response = await execMutation(WriteActivityTypeDocument, {
      id: id,
      name: name,
      description: description,
      category: category,
      fields: { fields: fields },
      requiredRoleIds: requiredRoleIds
    });
    if (!response) {
      toast.error("Failed to save activity type");
      return;
    }

    toast.success("Activity type saved successfully");

    setConfirmAction(undefined);
    await fetchData();
  };

  const handleDelete = async () => {
    const response = (await execMutation(DeleteActivityTypeDocument, { id: id }))?.activityType as boolean | undefined;
    if (!response) {
      toast.error("Failed to delete activity type. Is it already in use?");
      return;
    }

    setConfirmAction(undefined);
    router.push("/admin/activity-types");
  };

  return (
    <>
      <ConfirmDialog
        open={confirmAction !== undefined}
        title={confirmAction === "delete" ? "Delete this activity type?" : "Save changes?"}
        message={
          confirmAction === "delete"
            ? "This activity type will be permanently removed."
            : "Changes will apply immediately for all users."
        }
        confirmLabel={confirmAction === "delete" ? "Delete" : "Save"}
        destructive={confirmAction === "delete"}
        onConfirm={() => (confirmAction === "delete" ? handleDelete() : handleSave())}
        onCancel={() => setConfirmAction(undefined)}
      />
      <Skeleton
        margin={20}
        deps={[!loading]}
      >
        <div className="main-content">
          <VStack gap={16}>
            <HStack
              justify="space-between"
              align="center"
            >
              <h1 className="text-2xl font-bold">
                Edit Activity Type: <span className="text-gray">{name}</span>
              </h1>
              <HStack height="2.5rem">
                <Button
                  size="fill"
                  onClick={() => setConfirmAction("save")}
                >
                  Save Changes
                </Button>
                <Button
                  size="fill"
                  variant="destructive"
                  onClick={() => setConfirmAction("delete")}
                >
                  Delete
                </Button>
              </HStack>
            </HStack>

            <div>
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <VStack gap={4}>
              <Label htmlFor="category">Category</Label>
              <span className="text-sm text-gray">Must match exactly across activity types. Defaults to Name.</span>
              <Input
                id="category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </VStack>

            <HStack>
              <VStack width="50%">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  className="grow"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </VStack>

              <VStack width="50%">
                <Label htmlFor="preview">Preview</Label>
                <div
                  id="preview"
                  className="min-h-18 bg-background-solid rounded-md p-4 shadow grow"
                >
                  <div className="markdown-container">
                    <Markdown>{description}</Markdown>
                  </div>
                </div>
              </VStack>
            </HStack>

            <Card align="left">
              <CardHeader>
                <CardTitle>Form Fields</CardTitle>
                <span className="text-sm text-muted-foreground mb-2">
                  Define the fields user needs to fill out for this activity.
                </span>
              </CardHeader>
              <CardContent>
                <FieldBuilder
                  fields={fields}
                  onChange={setFields}
                />
              </CardContent>
            </Card>

            <Card align="left">
              <CardHeader>
                <CardTitle>Required Roles</CardTitle>
                <span className="text-sm text-muted-foreground mb-2">
                  Select which roles are required/allowed to complete this activity.
                </span>
              </CardHeader>
              <CardContent>
                <RoleSelector
                  selectedRoleIds={requiredRoleIds}
                  onChange={setRequiredRoleIds}
                />
              </CardContent>
            </Card>
          </VStack>
        </div>
      </Skeleton>
    </>
  );
};

export { ActivityTypeDetail };
