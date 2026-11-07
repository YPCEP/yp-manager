import { ApiError, apiRequest } from "@/lib/api/client";
import { toast } from "react-toastify";

const submitRegistration = async (roleId: string, groupId: string, body: FormData): Promise<boolean | string> => {
    try {
        // FormData bodies set their own multipart boundary, so no content type is needed.
        return await apiRequest<boolean>(`/forms/register/${roleId}?group_id=${groupId}`, {
            method: "POST",
            body: body
        });
    } catch (error) {
        if (error instanceof ApiError) {
            // The API returns the reason the submission was rejected, which is shown to the user.
            return error.detail ?? "Registration failed.";
        }
        return "Registration failed.";
    }
};

const submitRepresentedRegistration = async (
    roleId: string,
    groupId: string,
    body: FormData
): Promise<Record<string, unknown>> => {
    try {
        // This endpoint reports errors in the response body, which the caller inspects.
        return await apiRequest<Record<string, unknown>>(`/forms/registerRepresented/${roleId}?group_id=${groupId}`, {
            method: "POST",
            body: body
        });
    } catch (error) {
        if (error instanceof ApiError && error.body && typeof error.body === "object") {
            return error.body as Record<string, unknown>;
        }
        return {};
    }
};

const createImportedRegistration = async (
    roleId: string,
    data: Record<string, string>
): Promise<string | undefined> => {
    try {
        return await apiRequest<string>(`/forms/registerImported/${roleId}`, {
            method: "POST",
            body: JSON.stringify(data)
        });
    } catch (error) {
        if (!(error instanceof ApiError)) {
            toast.error("Unable to create registration.");
            return;
        }

        // Probably a field missing.
        if (error.status === 422) {
            toast.error(error.detail ?? "The registration data is invalid.");
            return;
        }

        if (error.status === 403) {
            toast.error("You are not allowed to use that role.");
            return;
        }

        if (error.status === 409) {
            toast.error("Registration with this email already exists.");
            return;
        }

        toast.error("Unable to create registration.");
        return;
    }
};

const createBlankRegistration = async (roleId: string): Promise<string | undefined> => {
    try {
        return await apiRequest<string>(`/forms/registerBlank/${roleId}`, { method: "POST" });
    } catch (error) {
        if (!(error instanceof ApiError)) {
            toast.error("Unable to create registration.");
            return;
        }

        if (error.status === 429) {
            toast.error("Rate Limit Exceeded");
            return;
        }

        if (error.status === 403) {
            toast.error("You are not allowed to use that role.");
            return;
        }

        toast.error("Unable to create registration.");
        return;
    }
};

const checkRegistrationEmail = async (email: string): Promise<boolean> => {
    try {
        const params = new URLSearchParams({ email: email });
        const data = await apiRequest<unknown>(`/forms/check-email?${params.toString()}`);
        return Boolean(data);
    } catch {
        return false;
    }
};

export {
    checkRegistrationEmail,
    createBlankRegistration,
    createImportedRegistration,
    submitRegistration,
    submitRepresentedRegistration
};
