import { HStack, VStack } from "@/components/ui-custom/Flex";
import { Skeleton } from "@/components/ui-custom/skeleton/Skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ProfilePhoto } from "@/features/management/registration-detail/ProfilePhoto";
import { RegistrationDetailData } from "@/features/management/registration-detail/RegistrationDetailData";
import { TopbarContext } from "@/features/navbar/Topbar";
import { MeWriteRegistrationDataDocument } from "@/graphql";
import { execMutation } from "@/lib/graphql/client";
import { UserContext } from "@/lib/providers/UserProvider";
import { getFullName } from "@/lib/registrations";
import { useContext, useEffect, useState } from "react";

const ExtraBox = ({
  title,
  placeholder,
  defaultValue,
  onEdit
}: {
  title: string;
  placeholder: string;
  defaultValue: string;
  onEdit: (value: string) => void;
}) => {
  const [value, setValue] = useState(defaultValue);
  const [saved, setSaved] = useState(true);

  const handleEdit = (value: string) => {
    setValue(value);
    setSaved(false);
  };

  const handleSave = () => {
    onEdit(value);
    setSaved(true);
  };

  return (
    <>
      <VStack
        grow
        className="p-2 w-80 min-w-80 lg:max-w-1/2 h-48"
      >
        <HStack align="baseline">
          <h2 className="font-medium">{title}</h2>
          {!saved && (
            <p
              className="text-xs text-accent hover:underline cursor-pointer"
              onClick={handleSave}
            >
              Save
            </p>
          )}
        </HStack>
        <Textarea
          className="grow"
          defaultValue={defaultValue}
          placeholder={placeholder}
          onChange={(e) => handleEdit(e.target.value)}
        />
      </VStack>
    </>
  );
};

const Me = () => {
  const user = useContext(UserContext);
  const topbar = useContext(TopbarContext);

  const registrationData = user.self?.registration;

  useEffect(() => {
    topbar.setPaths([{ name: "My Profile" }]);
  }, []);

  const handleEdit = async (key: string, value?: string) => {
    if (!registrationData || !registrationData) {
      return;
    }

    const newRegistrationData = { ...registrationData.data, [key]: value };

    await execMutation(MeWriteRegistrationDataDocument, { id: registrationData.id, data: newRegistrationData });

    user.reload();
  };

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
              <div className="hidden md:block">
                <ProfilePhoto
                  registration={registrationData}
                  onEdit={handleEdit}
                />
              </div>
              <VStack>
                <h1>{getFullName(registrationData)}</h1>
                <h2 className="text-lg md:text-xl">
                  {registrationData?.role.name} in {registrationData?.groups[0].name}
                </h2>
              </VStack>
            </HStack>
            <HStack
              gap={0}
              wrap
            >
              <ExtraBox
                title="Bio"
                placeholder="I am a..."
                defaultValue={registrationData?.data["__Bio"] ?? ""}
                onEdit={(value) => handleEdit("__Bio", value)}
              />
              <ExtraBox
                title="Goals"
                placeholder="I want to..."
                defaultValue={registrationData?.data["__Goals"] ?? ""}
                onEdit={(value) => handleEdit("__Goals", value)}
              />
              <ExtraBox
                title="Skills"
                placeholder="I can..."
                defaultValue={registrationData?.data["__Skills"] ?? ""}
                onEdit={(value) => handleEdit("__Skills", value)}
              />
            </HStack>
            <RegistrationDetailData
              registration={registrationData}
              onEdit={handleEdit}
            />
          </VStack>
        </Skeleton>
      </div>
    </>
  );
};

export { Me };
