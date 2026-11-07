import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UserTableList } from "@/components/utils/UserTableList";
import { ActivityListTable } from "@/features/management/ActivityList";
import { AssignmentListTable } from "@/features/management/AssignmentList";
import { Onboarding } from "@/features/management/Onboarding";
import { RegistrationReviewTable } from "@/features/management/RegistrationReview";
import { TopbarContext } from "@/features/navbar/Topbar";
import { RegistrationData } from "@/lib/graphql/schema";
import { useRouter } from "next/navigation";
import { useContext, useEffect } from "react";

const RegistrationsTab = () => {
  const router = useRouter();
  const selectRegistration = (registration: RegistrationData) => {
    router.push(`/manage/registrations/view/${registration.id}`);
  };
  return <UserTableList onSelect={selectRegistration} />;
};

const ActivitiesTab = () => {
  return <ActivityListTable />;
};

const AssignmentsTab = () => {
  return <AssignmentListTable />;
};

const ReviewTab = () => {
  return <RegistrationReviewTable />;
};

const ManagementDashboard = ({ tab }: { tab: string }) => {
  const topbar = useContext(TopbarContext);
  const router = useRouter();

  const activeTab = tab || "registrations";

  const handleTabChange = (val: string) => {
    router.push(`/manage/${val}`);
  };

  useEffect(() => {
    const tabNames: Record<string, string> = {
      registrations: "Registrations",
      onboarding: "Onboarding",
      activities: "Activities",
      assignments: "Assignments",
      review: "Review"
    };

    topbar.setPaths([{ name: "Management", url: "/manage" }, { name: tabNames[activeTab] || "Registrations" }]);
  }, [activeTab]);

  return (
    <div className="main-content">
      <Tabs
        value={activeTab}
        onValueChange={handleTabChange}
      >
        <TabsList variant="underline">
          <TabsTrigger
            value="registrations"
            variant="underline"
          >
            Registrations
          </TabsTrigger>
          <TabsTrigger
            value="onboarding"
            variant="underline"
          >
            Onboarding
          </TabsTrigger>
          <TabsTrigger
            value="activities"
            variant="underline"
          >
            Activities
          </TabsTrigger>
          <TabsTrigger
            value="assignments"
            variant="underline"
          >
            Assignments
          </TabsTrigger>
          <TabsTrigger
            value="review"
            variant="underline"
          >
            Applicant Review
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {activeTab === "registrations" && <RegistrationsTab />}
      {activeTab === "onboarding" && <Onboarding />}
      {activeTab === "activities" && <ActivitiesTab />}
      {activeTab === "assignments" && <AssignmentsTab />}
      {activeTab === "review" && <ReviewTab />}
    </div>
  );
};

export { ManagementDashboard };
