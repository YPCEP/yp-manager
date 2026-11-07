import { ApiError, apiRequest } from "@/lib/api/client";
import { toast } from "react-toastify";

interface AssignmentInvitation {
    email: string;
    first_name: string; // Of the invitee.
    last_name: string; // of the invite.
    registration_id: string;
    role: string;
}

const createAssignmentInvitation = async (invitation: AssignmentInvitation) => {
    try {
        await apiRequest("/invite/create/assignment", {
            method: "POST",
            body: JSON.stringify(invitation)
        });
        return true;
    } catch (error) {
        const detail = error instanceof ApiError ? error.message : "the request failed.";
        toast.error(`Could not create invitation: ${detail}`);
        return false;
    }
};

export { createAssignmentInvitation };
