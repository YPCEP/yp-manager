import { HStack, VStack } from "@/components/ui-custom/Flex";
import { Skeleton } from "@/components/ui-custom/skeleton/Skeleton";
import { KVTableList } from "@/components/ui-custom/table/KVTableList";
import { Card, CardContent } from "@/components/ui/card";
import { TopbarContext } from "@/features/navbar/Topbar";
import { PublicProfileData, getPublicProfile } from "@/lib/api/profile";
import { PROFILE_PHOTO_KEY } from "@/lib/registrations";
import { useContext, useEffect, useState } from "react";

const ExtraBox = ({ title, value }: { title: string; value: string }) => {
  return (
    <>
      <VStack
        grow
        className="p-2 w-80 min-w-80 lg:max-w-1/2 h-48"
      >
        <h2 className="font-medium">{title}</h2>
        <Card
          className="grow"
          align="left"
        >
          <CardContent>
            <span className="text-sm">{value || `No ${title} provided.`}</span>
          </CardContent>
        </Card>
      </VStack>
    </>
  );
};

const Profile = ({ registrationId }: { registrationId: string }) => {
  const topbar = useContext(TopbarContext);

  const [registrationData, setRegistrationData] = useState<PublicProfileData | undefined>();

  const fetchData = async () => {
    const registrationData = await getPublicProfile(registrationId);
    setRegistrationData(registrationData);
  };

  useEffect(() => {
    if (!registrationData?.["First Name"]) {
      topbar.setPaths([{ name: "Profile" }]);
      return;
    }
    topbar.setPaths([{ name: "Profile", url: "#" }, { name: registrationData?.["First Name"] }]);
  }, [registrationData]);

  useEffect(() => {
    fetchData();
  }, []);

  return (
    <>
      <div className="main-content">
        <Skeleton
          grow
          deps={[self, registrationData]}
        >
          <VStack>
            <HStack
              gap={16}
              align="end"
            >
              <div
                className="w-50 h-50 min-w-50 min-h-50 rounded-md overflow-hidden relative group border-2 bg-background-solid/50"
                hidden={!registrationData?.[PROFILE_PHOTO_KEY]}
              >
                <img
                  src={registrationData?.[PROFILE_PHOTO_KEY]}
                  alt="Profile"
                  className="w-full h-full object-cover"
                />
              </div>
              <VStack>
                <h1 className="text-2xl md:text-4xl font-medium text-accent-dark">
                  {registrationData?.["First Name"]} {registrationData?.["Last Name"]}
                </h1>
                <h2 className="text-lg md:text-xl">
                  {registrationData?.["__Role"]} in {registrationData?.["__Group"]}
                </h2>
              </VStack>
            </HStack>
            <HStack
              gap={0}
              wrap
            >
              <ExtraBox
                title="Bio"
                value={registrationData?.["__Bio"] ?? ""}
              />
              <ExtraBox
                title="Goals"
                value={registrationData?.["__Goals"] ?? ""}
              />
              <ExtraBox
                title="Skills"
                value={registrationData?.["__Skills"] ?? ""}
              />
            </HStack>
            <KVTableList
              editable={false}
              data={registrationData}
            />
          </VStack>
        </Skeleton>
      </div>
    </>
  );
};

export { Profile };
