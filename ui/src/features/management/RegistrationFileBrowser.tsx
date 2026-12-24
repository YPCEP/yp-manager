import { HStack, VStack } from "@/components/ui-custom/Flex";
import { ConfirmDialog } from "@/components/ui-custom/modal/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { deleteRegistrationFile, FileData, getFileUrl, getRegistrationFiles } from "@/lib/api/uploads";
import { File, Paperclip, Trash } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";

const RegistrationFileBrowser = ({
  registrationId,
  refreshTrigger
}: {
  registrationId: string;
  refreshTrigger?: number;
}) => {
  const [files, setFiles] = useState<FileData[] | undefined>(undefined);
  const [deleteTargetId, setDeleteTargetId] = useState<string | undefined>();

  const fetchFiles = async () => {
    const data = await getRegistrationFiles(registrationId);
    if (data) {
      setFiles(data);
    }
  };

  useEffect(() => {
    fetchFiles();
  }, [registrationId, refreshTrigger]);

  const handleDelete = async (fileId: string) => {
    await deleteRegistrationFile(fileId);

    setDeleteTargetId(undefined);
    await fetchFiles();
  };

  const getFilename = (uri: string) => {
    const parts = uri.split("/");
    return parts[parts.length - 1];
  };

  // Older rows have no name, so fall back to the object key's basename.
  const displayName = (file: FileData) => file.name ?? getFilename(file.uri);

  const handleOpen = async (file: FileData) => {
    try {
      // Storage cannot set the download filename, so fetch the file and save
      // it under the name kept in the file row. A blob URL is same-origin, so
      // the anchor's download attribute is honored.
      const url = await getFileUrl(file.uri);
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}.`);
      }

      const blobUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = displayName(file);
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
    } catch {
      toast.error("Failed to download file");
    }
  };

  return (
    <>
      <ConfirmDialog
        open={deleteTargetId !== undefined}
        title="Delete this file?"
        message="The file will be permanently removed. This is irreversible."
        confirmLabel="Delete"
        destructive
        onConfirm={() => deleteTargetId && handleDelete(deleteTargetId)}
        onCancel={() => setDeleteTargetId(undefined)}
      />
      <VStack>
        <HStack
          align="center"
          className="ms-2"
        >
          <Paperclip size={18} />
          <h2>Attached Files</h2>
        </HStack>
        <Card>
          <CardHeader>
            {files === undefined ? (
              <h3 className="text-center">Loading files...</h3>
            ) : files.length === 0 ? (
              <h3 className="text-center">No files attached.</h3>
            ) : (
              <VStack
                justify="evenly"
                height="100%"
                scrollY
              >
                {files.map((file) => (
                  <HStack
                    key={file.id}
                    gap={16}
                    justify="space-between"
                  >
                    <HStack grow>
                      <Button
                        variant="outline"
                        size="fill"
                        onClick={() => handleOpen(file)}
                      >
                        <HStack align="center">
                          <File width={20} />
                          <VStack
                            gap={2}
                            className="text-left overflow-hidden"
                          >
                            <span className="text-sm truncate w-full max-w-48 text-ellipsis">{displayName(file)}</span>
                            <span className="text-xs text-gray">{new Date(file.upload_date).toLocaleDateString()}</span>
                          </VStack>
                        </HStack>
                      </Button>
                    </HStack>
                    <HStack align="center">
                      <Button
                        variant="invisible"
                        onClick={() => setDeleteTargetId(file.id)}
                      >
                        <Trash
                          width={20}
                          height={20}
                          className="text-destructive"
                        />
                      </Button>
                    </HStack>
                  </HStack>
                ))}
              </VStack>
            )}
          </CardHeader>
        </Card>
      </VStack>
    </>
  );
};

export { RegistrationFileBrowser };
