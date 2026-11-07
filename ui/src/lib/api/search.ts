import { apiRequest } from "@/lib/api/client";
import { toast } from "react-toastify";

export interface RegistrationNameSearchModel {
    id: string;
    first_name: string;
    last_name: string;
}

const searchRegistrationByName = async (query: string, limit: number = 10): Promise<RegistrationNameSearchModel[]> => {
    try {
        const params = new URLSearchParams({ query: query, limit: limit.toString() });
        return await apiRequest<RegistrationNameSearchModel[]>(`/search/name?${params.toString()}`);
    } catch {
        toast.error("Could not search registrations.");
        return [];
    }
};

export { searchRegistrationByName };
