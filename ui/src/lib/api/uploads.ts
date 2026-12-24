import { ApiError, apiRequest } from "@/lib/api/client";
import posthog from "posthog-js";
import { toast } from "react-toastify";

export interface FileData {
    id: string;
    uri: string;
    name: string | null;
    registration_id: string;
    upload_date: string;
    uploader_id: string | null;
}

interface FileUploadSpec {
    filename: string;
    content_type: string;
    size: number;
}

interface PresignedUpload {
    key: string;
    name: string;
    uri: string;
    content_type: string;
    url: string;
}

/**
Upload files for a registration by sending them straight to storage.
Each file is pre-signed, uploaded, then confirmed so the API tracks it.
 */
const uploadRegistrationData = async (registrationId: string, files: File[]): Promise<FileData[] | null> => {
    if (files.length === 0) {
        return [];
    }

    try {
        const specs: FileUploadSpec[] = files.map((file) => ({
            filename: file.name,
            content_type: file.type || "binary/octet-stream",
            size: file.size
        }));

        const uploads = await apiRequest<PresignedUpload[]>(`/upload/registration/${registrationId}/presign`, {
            method: "POST",
            body: JSON.stringify({ files: specs })
        });

        // Upload straight to storage. The content type must match the one that
        // was signed, or the request is rejected.
        await Promise.all(
            uploads.map(async (upload, index) => {
                const response = await fetch(upload.url, {
                    method: "PUT",
                    headers: {
                        "Content-Type": upload.content_type
                    },
                    body: files[index]
                });

                if (!response.ok) {
                    throw new Error(`Upload failed for ${files[index].name}`);
                }
            })
        );

        const confirmed = await apiRequest<FileData[]>(`/upload/registration/${registrationId}/confirm`, {
            method: "POST",
            body: JSON.stringify({ files: uploads.map((upload) => ({ key: upload.key, name: upload.name })) })
        });

        posthog.capture("Upload files", { registrationId, fileNames: files.map((file) => file.name) });

        return confirmed;
    } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error.";
        posthog.captureException(message);
        toast.error(`Failed to upload: ${message}. This error has been reported.`);
        return null;
    }
};

const getRegistrationFiles = async (registrationId: string): Promise<FileData[] | null> => {
    try {
        return await apiRequest<FileData[]>(`/upload/registration/${registrationId}`);
    } catch {
        toast.error("Failed to get files");
        return null;
    }
};

/**
Pre-signed URLs expire, so they are cached only briefly. Repeated renders of the
same file share one request, and it is refreshed well before it stops working.
 */
const FILE_URL_CACHE_MS = 5 * 60 * 1000;
const fileUrlCache = new Map<string, Promise<string>>();

/**
Get a pre-signed URL for a file, either to display it or to download it.
 */
const getFileUrl = (uri: string): Promise<string> => {
    const cached = fileUrlCache.get(uri);

    if (cached) {
        return cached;
    }

    const params = new URLSearchParams({ uri });
    const request = apiRequest<{ url: string }>(`/upload/url?${params}`)
        .then((response) => response.url)
        .catch((error) => {
            fileUrlCache.delete(uri);
            throw error;
        });

    fileUrlCache.set(uri, request);
    setTimeout(() => fileUrlCache.delete(uri), FILE_URL_CACHE_MS);

    return request;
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

export { deleteRegistrationFile, getFileUrl, getRegistrationFiles, uploadRegistrationData };
