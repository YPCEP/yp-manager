import { HStack, VStack } from "@/components/ui-custom/Flex";
import { Skeleton } from "@/components/ui-custom/skeleton/Skeleton";
import { ProfilePhoto } from "@/features/management/registration-detail/ProfilePhoto";
import { RegistrationDetailData } from "@/features/management/registration-detail/RegistrationDetailData";
import { RegistrationFiles } from "@/features/registration/RegistrationFiles";
import { useRegistrationEditor } from "@/features/registration/useRegistrationEditor";
import { getFullName } from "@/lib/registrations";

const MyRegistration = () => {
  const { registrationData, handleEdit } = useRegistrationEditor();

  return (
    <Skeleton
      grow
      deps={[self, registrationData]}
    >
      <VStack gap={16}>
        <HStack
          gap={16}
          align="center"
        >
          <ProfilePhoto
            registration={registrationData}
            onEdit={handleEdit}
          />
          <VStack>
            <h1>{getFullName(registrationData)}</h1>
            <h2>
              {registrationData?.role.name} in {registrationData?.groups[0]?.name || "None"}
            </h2>
          </VStack>
        </HStack>
        <RegistrationDetailData
          registration={registrationData}
          onEdit={handleEdit}
        />
        {registrationData && <RegistrationFiles registrationId={registrationData.id} />}
      </VStack>
    </Skeleton>
  );
};

export { MyRegistration };
