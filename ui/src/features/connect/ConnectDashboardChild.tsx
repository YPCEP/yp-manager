import { StepProgress } from "@/components/ui-custom/DashboardWidgets";
import { HStack, VStack } from "@/components/ui-custom/Flex";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { ConnectionRequests } from "@/features/connect/ConnectDashboardShared";
import { TopbarContext } from "@/features/navbar/Topbar";
import { UserContext } from "@/lib/providers/UserProvider";
import { PROFILE_PHOTO_KEY } from "@/lib/registrations";
import { ArrowRight, Brain, Camera, Check, Flag } from "lucide-react";
import Link from "next/link";
import { ReactElement, useContext, useEffect, useMemo } from "react";

const ProfileTask = ({
  icon,
  title,
  description,
  completed = false,
  href,
  actionText
}: {
  icon?: ReactElement;
  title: string;
  description: string;
  completed?: boolean;
  href?: string;
  actionText?: string;
}) => {
  return (
    <>
      <Card
        align="left"
        className="w-72"
      >
        <CardHeader>
          <VStack gap={16}>
            <div className="p-3 bg-muted w-fit rounded-sm accent-accent-dark">{icon || <Check />}</div>
            <CardTitle>{title}</CardTitle>
          </VStack>
        </CardHeader>
        <CardContent>
          <CardDescription>{description}</CardDescription>
        </CardContent>
        {actionText && (
          <CardFooter>
            <HStack
              grow
              justify="space-between"
            >
              <Badge variant={completed ? "success" : "outline"}>{completed ? "Completed" : "Incomplete"}</Badge>
              <Button
                asChild
                size="sm"
                variant="ghostDark"
              >
                {href ? (
                  <Link href={href}>
                    <HStack>
                      {actionText}
                      <ArrowRight
                        size={16}
                        className="accent-accent-dark"
                      />
                    </HStack>
                  </Link>
                ) : (
                  <HStack>
                    {actionText}
                    <ArrowRight
                      size={16}
                      className="accent-accent-dark"
                    />
                  </HStack>
                )}
              </Button>
            </HStack>
          </CardFooter>
        )}
      </Card>
    </>
  );
};

const ProfileStrength = () => {
  const registration = useContext(UserContext).self?.registration;

  const completedTasks = useMemo(() => {
    if (!registration) {
      return [];
    }

    // Map task IDs to their registration data fields.
    const mapping: Record<string, string> = {
      bio: "__Bio",
      photo: PROFILE_PHOTO_KEY,
      goals: "__Goals",
      skills: "__Skills"
    };

    return Object.keys(mapping).filter((key) => {
      return registration?.data[mapping[key]]?.length;
    });
  }, [registration]);

  return (
    <>
      <VStack gap={32}>
        <Card
          align="left"
          variant="dark"
        >
          <CardHeader>
            <VStack
              className="m-1"
              gap={16}
            >
              <StepProgress
                label="Profile Strength"
                completed={completedTasks.length}
                total={4}
              />
              <p className="text-sm">Complete the tasks below to improve matches.</p>
            </VStack>
          </CardHeader>
        </Card>
        <HStack wrap>
          <ProfileTask
            title="Complete your bio"
            description="A detailed bio helps potential matches understand your background and expertise."
            href="/profile/me"
            actionText="Edit bio"
            completed={completedTasks.includes("bio")}
          />
          <ProfileTask
            icon={<Camera />}
            title="Upload a photo"
            description="Profiles with photos help mentors see who you are."
            href="/profile/me"
            actionText="Upload"
            completed={completedTasks.includes("photo")}
          />
          <ProfileTask
            icon={<Flag />}
            title="Add your career goals"
            description="Defining your objectives ensures you are matched with the right opportunities."
            href="/profile/me"
            actionText="Add Goals"
            completed={completedTasks.includes("goals")}
          />
          <ProfileTask
            icon={<Brain />}
            title="Highlight key skills"
            description="List core skills to improve searchability within the network."
            href="/profile/me"
            actionText="Add Skills"
            completed={completedTasks.includes("skills")}
          />
        </HStack>
      </VStack>
    </>
  );
};

const ConnectDashboardChild = () => {
  const topbar = useContext(TopbarContext);

  useEffect(() => {
    topbar.setPaths([{ name: "Connect", url: "/connect" }]);
  }, []);

  return (
    <>
      <HStack
        gap={0}
        scrollY
      >
        <div className="main-content">
          <VStack gap={32}>
            <VStack>
              <h1 className="text-2xl font-bold text-accent-dark">Connect</h1>
              <p className="text-muted-foreground">
                Find mentorship and career guidance from within the YPCEP network.
              </p>
            </VStack>
            <VStack>
              <ProfileStrength />
            </VStack>
          </VStack>
        </div>

        <div className="hidden lg:block">
          <ConnectionRequests />
        </div>
      </HStack>
    </>
  );
};

export { ConnectDashboardChild };
