import { apiRequest } from "@/lib/api/client";
import { toast } from "react-toastify";

/**
The public profile of a registration, as a flat map of profile fields.
 */
export type PublicProfileData = Record<string, string | undefined>;

const getPublicProfile = async (registrationId: string): Promise<PublicProfileData> => {
    try {
        return await apiRequest<PublicProfileData>(`/profile/${registrationId}`);
    } catch {
        toast.error("Could not fetch public profile.");
        return {};
    }
};

export { getPublicProfile };
