import { VStack } from "@/components/ui-custom/Flex";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { uploadRegistrationData } from "@/lib/api/uploads";
import { useEffect, useState } from "react";
import { useDropzone } from "react-dropzone";
import { toast } from "react-toastify";

const RegistrationUploader = ({ registrationId, onComplete }: { registrationId: string; onComplete: () => void }) => {
  const [loadingFiles, setLoadingFiles] = useState<File[] | undefined>();

  const { getRootProps, getInputProps } = useDropzone({ onDrop: setLoadingFiles });

  const handleUpload = async () => {
    if (!loadingFiles) {
      return;
    }

    // Upload files
    const MAX_SIZE = 80 * 1024 * 1024; // 80MB

    const formData = new FormData();

    for (const file of loadingFiles) {
      if (file.size > MAX_SIZE) {
        // This is also checked server-side
        toast.error(`File is too large: ${file.name}. Maximum size is 80MB. Skipping...`);
        continue;
      }
      formData.append("files", file);
    }

    // If no files are uploaded, return
    if (formData.getAll("files").length == 0) {
      setLoadingFiles(undefined);
      return;
    }

    const result = await uploadRegistrationData(registrationId, formData);
    if (result === null) {
      setLoadingFiles(undefined);
      return;
    }

    toast.success("Successfully uploaded!");
    onComplete();
    setLoadingFiles(undefined);
  };

  useEffect(() => {
    handleUpload();
  }, [loadingFiles]);

  return loadingFiles === undefined ? (
    <>
      <VStack
        height="100%"
        className="p-8 lg:p-32"
        data-testid="upload-dropzone"
        {...getRootProps()}
      >
        <input
          {...getInputProps()}
          data-testid="upload-file-input"
        />
        <Card size="grow">
          <VStack
            align="center"
            className="m-auto"
          >
            <h2>Drag Files Here or</h2>
            <Button data-testid="upload-choose-button">Click to Upload</Button>
          </VStack>
        </Card>
      </VStack>
    </>
  ) : (
    <>
      <VStack
        height="100%"
        className="p-8 lg:p-32"
      >
        <Card size="grow">
          <VStack
            align="center"
            className="m-auto"
          >
            <h1>Uploading file(s)...</h1>
          </VStack>
        </Card>
      </VStack>
    </>
  );
};

export { RegistrationUploader };
