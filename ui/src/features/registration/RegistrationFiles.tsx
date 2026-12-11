import { HStack, VStack } from "@/components/ui-custom/Flex";
import { Modal } from "@/components/ui-custom/modal/Modal";
import { Button } from "@/components/ui/button";
import { RegistrationFileBrowser } from "@/features/management/RegistrationFileBrowser";
import { RegistrationUploader } from "@/features/management/RegistrationUploader";
import { Upload } from "lucide-react";
import { useState } from "react";

const RegistrationFiles = ({ registrationId }: { registrationId: string }) => {
  const [uploaderOpen, setUploaderOpen] = useState(false);

  return (
    <VStack gap={16}>
      <Modal
        open={uploaderOpen}
        onClose={() => setUploaderOpen(false)}
      >
        <RegistrationUploader
          registrationId={registrationId}
          onComplete={() => setUploaderOpen(false)}
        />
      </Modal>
      <RegistrationFileBrowser
        registrationId={registrationId}
        refreshTrigger={uploaderOpen ? 1 : 0}
      />
      <Button
        size="fill"
        variant="outline"
        onClick={() => setUploaderOpen(true)}
      >
        <HStack
          align="center"
          gap={8}
        >
          <Upload size={18} />
          <span>Upload Files</span>
        </HStack>
      </Button>
    </VStack>
  );
};

export { RegistrationFiles };
