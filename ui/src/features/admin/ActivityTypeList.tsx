import { HStack } from "@/components/ui-custom/Flex";
import { InputPlus, InputSubmitProps } from "@/components/ui-custom/InputPlus";
import { ConfirmDialog } from "@/components/ui-custom/modal/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { CreateActivityTypeDocument, UpdateActivityTypeOrderDocument } from "@/graphql";
import { execMutation } from "@/lib/graphql/client";
import { ActivityTypeData } from "@/lib/graphql/schema";
import { GripVertical, Pencil } from "lucide-react";
import { Reorder } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";

const ActivityTypeCreator = () => {
  const router = useRouter();
  const handleSubmit = async (event: InputSubmitProps) => {
    if (event.target.value == "") {
      return;
    }

    const id = (await execMutation(CreateActivityTypeDocument, { name: event.target.value }))?.activityType as
      | string
      | undefined;
    if (!id) {
      return;
    }
    router.push(`/admin/activity-types/${id}`);
  };

  return (
    <>
      <Card align="left">
        <CardHeader>
          <CardTitle>Create New Activity Type</CardTitle>
        </CardHeader>
        <CardContent>
          <InputPlus
            onSubmit={handleSubmit}
            actionLabel="Create"
            placeholder="New Activity Type Name"
          />
        </CardContent>
      </Card>
    </>
  );
};

const ReorderableActivityList = ({ items, onReorder }: { items: ActivityTypeData[]; onReorder: () => void }) => {
  const [list, setList] = useState(items);
  const [hasSaved, setHasSaved] = useState(false);
  const [saveConfirmOpen, setSaveConfirmOpen] = useState(false);

  useEffect(() => {
    setList(items);
  }, [items]);

  const handleReorder = (newList: ActivityTypeData[]) => {
    setList(newList);
    setHasSaved(false);
  };

  const handleSave = async () => {
    const ids = list.map((i) => i.id);

    const result = (await execMutation(UpdateActivityTypeOrderDocument, { ids }))?.activityType as boolean | undefined;

    if (!result) {
      toast.error("Failed to save order.");
      return;
    }

    onReorder();
    setHasSaved(true);
    setSaveConfirmOpen(false);
    toast.success("Order saved successfully.");
  };

  const handleReset = () => {
    setList(items);
    setHasSaved(true);
  };

  return (
    <>
      <div>
        <Card align="left">
          <CardHeader>
            <CardTitle>Order Activity Types</CardTitle>
          </CardHeader>
          <CardContent>
            <Reorder.Group
              axis="y"
              values={list}
              onReorder={handleReorder}
              className="space-y-2"
            >
              {list.map((item, i) => (
                <HStack
                  key={item.id}
                  asChild
                  align="center"
                >
                  <Reorder.Item value={item}>
                    <HStack
                      grow
                      align="center"
                      gap={12}
                      className="p-3 bg-card border rounded-md cursor-move shadow-sm"
                    >
                      <GripVertical
                        size={16}
                        className="text-muted-foreground"
                      />
                      <span className="text-sm font-bold text-accent-dark">{i + 1}</span>
                      <span className="text-sm font-medium">{item.name}</span>
                      <span className="text-sm text-gray ms-auto">{item.category}</span>
                    </HStack>

                    <Button
                      asChild
                      size="sm"
                    >
                      <Link href={`/admin/activity-types/${item.id}`}>
                        <Pencil size={16} />
                      </Link>
                    </Button>
                  </Reorder.Item>
                </HStack>
              ))}
            </Reorder.Group>
          </CardContent>
          <CardFooter>
            <Button
              onClick={() => setSaveConfirmOpen(true)}
              size="sm"
              variant={hasSaved ? "default" : "warning"}
            >
              Save Order
            </Button>
            <Button
              onClick={handleReset}
              size="sm"
              variant="destructive"
            >
              Revert to Saved
            </Button>
          </CardFooter>
        </Card>
      </div>
      <ConfirmDialog
        open={saveConfirmOpen}
        title="Save this order?"
        message="The new order will apply immediately for all users."
        confirmLabel="Save"
        onConfirm={handleSave}
        onCancel={() => setSaveConfirmOpen(false)}
      />
    </>
  );
};

export { ActivityTypeCreator, ReorderableActivityList };
