import { ApiError, apiRequest } from "@/lib/api/client";
import { toast } from "react-toastify";

export interface ConnectionOutput {
    id: string;
    candidate_registration_id: string;
    candidate_name: string;
    summary?: string;
    message?: string;
    status: string;
}

export const listConnections = async (): Promise<ConnectionOutput[]> => {
    try {
        return await apiRequest<ConnectionOutput[]>("/connect");
    } catch {
        toast.error("Could not fetch connections");
        return [];
    }
};

export const requestConnection = async (candidate_registration_id: string, message: string): Promise<void> => {
    try {
        await apiRequest("/connect/request", {
            method: "POST",
            body: JSON.stringify({ candidate_registration_id, message })
        });
    } catch (error) {
        if (error instanceof ApiError && error.status === 409) {
            toast.error("Connection already exists");
            return;
        }
        toast.error("Could not request connection");
    }
};

export const listIncomingRequests = async (): Promise<ConnectionOutput[]> => {
    try {
        return await apiRequest<ConnectionOutput[]>("/connect/incoming");
    } catch {
        toast.error("Could not fetch incoming requests");
        return [];
    }
};

export const approveConnection = async (connection_id: string): Promise<void> => {
    try {
        await apiRequest(`/connect/${connection_id}/approve`, { method: "POST" });
    } catch {
        toast.error("Could not approve connection");
    }
};

export const denyConnection = async (connection_id: string): Promise<void> => {
    try {
        await apiRequest(`/connect/${connection_id}/deny`, { method: "POST" });
    } catch {
        toast.error("Could not deny connection");
    }
};
