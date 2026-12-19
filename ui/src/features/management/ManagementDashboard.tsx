import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ShowByFeature from "@/components/utils/ShowByFeature";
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
          {/* Onboarding and review are limited to leaders who handle pending registrations. */}
          <ShowByFeature feature="pending_review">
            <TabsTrigger
              value="onboarding"
              variant="underline"
            >
              Onboarding
            </TabsTrigger>
          </ShowByFeature>
          <ShowByFeature feature="activity_management">
            <TabsTrigger
              value="activities"
              variant="underline"
            >
              Activities
            </TabsTrigger>
          </ShowByFeature>
          <ShowByFeature feature="assignment_management">
            <TabsTrigger
              value="assignments"
              variant="underline"
            >
              Assignments
            </TabsTrigger>
          </ShowByFeature>
          <ShowByFeature feature="pending_review">
            <TabsTrigger
              value="review"
              variant="underline"
            >
              Applicant Review
            </TabsTrigger>
          </ShowByFeature>
        </TabsList>
      </Tabs>

      {activeTab === "registrations" && <RegistrationsTab />}
      <ShowByFeature feature="pending_review">{activeTab === "onboarding" && <Onboarding />}</ShowByFeature>
      <ShowByFeature feature="activity_management">{activeTab === "activities" && <ActivitiesTab />}</ShowByFeature>
      <ShowByFeature feature="assignment_management">{activeTab === "assignments" && <AssignmentsTab />}</ShowByFeature>
      <ShowByFeature feature="pending_review">{activeTab === "review" && <ReviewTab />}</ShowByFeature>
    </div>
  );
};

export { ManagementDashboard };
