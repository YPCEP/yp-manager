import { HStack, VStack } from "@/components/ui-custom/Flex";
import { Modal } from "@/components/ui-custom/modal/Modal";
import { Skeleton } from "@/components/ui-custom/skeleton/Skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TopbarContext } from "@/features/navbar/Topbar";
import { ActivityLogger } from "@/features/progress/ProgressActivityList";
import { ActivityDetailQueryDocument } from "@/graphql";
import { ActivityData } from "@/lib/graphql/schema";
import { useGqlQuery } from "@/lib/graphql/useGqlQuery";
import { getFullName } from "@/lib/registrations";
import { Pencil } from "lucide-react";
import Link from "next/link";
import { useContext, useEffect, useState } from "react";
import Markdown from "react-markdown";

const ActivityDetail = ({ id }: { id: string }) => {
  const topbar = useContext(TopbarContext);

  const [editMode, setEditMode] = useState<boolean>(false);

  const { data, reload } = useGqlQuery(ActivityDetailQueryDocument, { id }, "no-cache");
  const activityData = data?.activity as ActivityData | undefined;

  // Refetch when leaving edit mode, so the latest responses are shown.
  useEffect(() => {
    if (!editMode) {
      reload();
    }
    // The edit mode change itself is the trigger, so the reload function is intentionally excluded.
  }, [editMode]);

  useEffect(() => {
    if (!activityData) {
      return;
    }

    topbar.setPaths([
      {
        name: "Management",
        url: "/manage"
      },
      {
        name: "Activities",
        url: "/manage/activities"
      },
      {
        name: `${activityData.type.name} (${new Date(activityData.date).toLocaleString("en-US", {
          year: "numeric",
          month: "numeric",
          day: "numeric"
        })})`
      }
    ]);
  }, [activityData]);

  return (
    <>
      <Modal
        open={editMode}
        onClose={() => setEditMode(false)}
      >
        <ActivityLogger
          onComplete={() => setEditMode(false)}
          registrationId={activityData?.assignedTo.id}
          data={activityData?.type}
          existingActivity={activityData}
        />
      </Modal>

      <div className="main-content">
        <Skeleton
          margin={30}
          height="80vh"
          deps={[activityData]}
        >
          <Card>
            <CardHeader>
              <CardTitle
                className="text-lg my-auto font-medium"
                data-testid="activity-title"
              >
                Activity for {getFullName(activityData?.assignedTo)}
              </CardTitle>
              <VStack
                gap={0}
                className="font-medium"
              >
                <span
                  className="text-2xl text-accent-dark font-bold"
                  data-testid="activity-type"
                >
                  {activityData?.type.name}
                </span>
                <span className="text-sm text-foreground/60">
                  Logged on&nbsp;
                  {activityData?.date &&
                    new Date(activityData?.date).toLocaleString("en-US", {
                      year: "numeric",
                      month: "numeric",
                      day: "numeric"
                    })}
                </span>
              </VStack>
            </CardHeader>

            <CardContent className="text-left gap-6">
              <VStack>
                <span className="text-xl font-bold text-accent-dark">Activity Description</span>

                <div className="markdown-container">
                  <Markdown>{activityData?.type.description}</Markdown>
                </div>
              </VStack>

              <VStack data-testid="activity-data">
                <HStack
                  align="center"
                  className="text-xl font-bold text-accent-dark"
                >
                  Activity Responses
                  <Button
                    size="icon"
                    variant="ghostDark"
                    onClick={() => setEditMode(true)}
                    data-testid="edit-button"
                  >
                    <Pencil size={18} />
                  </Button>
                </HStack>
                <div className="space-y-2">
                  {activityData?.data &&
                    activityData.type.fields["fields"]?.map((fieldId: string) => {
                      const responseKey = activityData.data?.[fieldId];
                      return (
                        <div key={fieldId}>
                          <h2 className="text-sm font-medium">{fieldId}</h2>
                          <h2 className="text-md font-bold text-secondary">{responseKey || "(No Response)"}</h2>
                        </div>
                      );
                    })}
                </div>
              </VStack>

              <VStack data-testid="assigned-to">
                <span className="text-xl font-bold text-accent-dark">Assigned To</span>
                <Button
                  variant="outline"
                  size="fit"
                  asChild
                >
                  <Link href={`/manage/registrations/view/${activityData?.assignedTo.id}`}>
                    <h2>{getFullName(activityData?.assignedTo)}</h2>
                  </Link>
                </Button>
              </VStack>
            </CardContent>
          </Card>
        </Skeleton>
      </div>
    </>
  );
};

export { ActivityDetail };
