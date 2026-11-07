import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TopbarContext } from "@/features/navbar/Topbar";
import { ActivityTypesListQueryDocument } from "@/graphql";
import { ActivityTypeData } from "@/lib/graphql/schema";
import { useGqlQuery } from "@/lib/graphql/useGqlQuery";
import { useRouter } from "next/navigation";
import { useContext, useEffect } from "react";
import { ActivityTypeCreator, ReorderableActivityList } from "./ActivityTypeList";
import { GroupCreator, GroupListTable } from "./GroupList";

const GroupsTab = () => {
  return (
    <>
      <GroupCreator />
      <GroupListTable />
    </>
  );
};

const ActivityTypesTab = () => {
  const { data, reload } = useGqlQuery(ActivityTypesListQueryDocument, {}, "no-cache");

  return (
    <>
      <ActivityTypeCreator />
      <ReorderableActivityList
        items={(data?.activityTypes as ActivityTypeData[] | undefined) ?? []}
        onReorder={reload}
      />
    </>
  );
};

const AdminDashboard = ({ tab }: { tab?: string }) => {
  const topbar = useContext(TopbarContext);
  const router = useRouter();

  const activeTab = tab || "groups";

  const handleTabChange = (val: string) => {
    router.push(`/admin/${val}`);
  };

  useEffect(() => {
    const tabNames: Record<string, string> = {
      groups: "Groups",
      "activity-types": "Activity Types"
    };

    topbar.setPaths([{ name: "Admin", url: "/admin" }, { name: tabNames[activeTab] || "Groups" }]);
  }, [activeTab]);

  return (
    <div className="main-content">
      <Tabs
        value={activeTab}
        onValueChange={handleTabChange}
      >
        <TabsList variant="underline">
          <TabsTrigger
            value="groups"
            variant="underline"
          >
            Groups
          </TabsTrigger>
          <TabsTrigger
            value="activity-types"
            variant="underline"
          >
            Activity Types
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {activeTab === "groups" && <GroupsTab />}
      {activeTab === "activity-types" && <ActivityTypesTab />}
    </div>
  );
};

export { AdminDashboard };
