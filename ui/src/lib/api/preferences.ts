import { apiRequest } from "@/lib/api/client";
import { toast } from "react-toastify";

export interface PreferenceData {
    email_types: string[];
    enable_analytics: boolean;
    allow_ai: boolean;
}

export interface PreferenceUpdate {
    email_types?: string[];
    enable_analytics?: boolean;
    allow_ai?: boolean;
}

const getPreferences = async (): Promise<PreferenceData | null> => {
    try {
        return await apiRequest<PreferenceData>("/preferences");
    } catch {
        toast.error("Error retrieving preferences.");
        return null;
    }
};

const updatePreferences = async (data: PreferenceUpdate, silent: boolean = false): Promise<boolean> => {
    try {
        await apiRequest("/preferences", { method: "POST", body: JSON.stringify(data) });
        return true;
    } catch {
        if (!silent) {
            toast.error("Could not update preferences");
        }
        return false;
    }
};

const deleteAccount = async (): Promise<boolean> => {
    try {
        await apiRequest("/auth/account", { method: "DELETE" });
        return true;
    } catch {
        toast.error("Could not delete account.");
        return false;
    }
};

export { deleteAccount, getPreferences, updatePreferences };
