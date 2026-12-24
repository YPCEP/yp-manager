import { ApiError, apiRequest } from "@/lib/api/client";
import posthog from "posthog-js";
import { toast } from "react-toastify";

const uploadRegistrationData = async (registrationId: string, body: FormData): Promise<string[] | null> => {
    try {
        const fileUris = await apiRequest<string[]>(`/upload/registration/${registrationId}`, {
            method: "POST",
            body: body
        });

        // Log
        const fileNames = body.getAll("files").map((file) => (file as File).name);
        posthog.capture("Upload files", { registrationId, fileNames });

        return fileUris;
    } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error.";
        posthog.captureException(message);
        toast.error(`Failed to upload: ${message}. This error has been reported.`);
        return null;
    }
};

export interface FileData {
    id: string;
    uri: string;
    name: string | null;
    registration_id: string;
    upload_date: string;
    uploader_id: string | null;
}

const getRegistrationFiles = async (registrationId: string): Promise<FileData[] | null> => {
    try {
        return await apiRequest<FileData[]>(`/upload/registration/${registrationId}`);
    } catch {
        toast.error("Failed to get files");
        return null;
    }
};

const deleteRegistrationFile = async (fileId: string): Promise<boolean> => {
    try {
        await apiRequest(`/upload/${fileId}`, { method: "DELETE" });
        toast.success("Successfully deleted file!");
        return true;
    } catch (error) {
        const message = error instanceof ApiError ? error.message : "Unknown error.";
        toast.error(`Failed to delete file: ${message}`);
        return false;
    }
};

export { deleteRegistrationFile, getRegistrationFiles, uploadRegistrationData };
