import { apiRequest } from "@/lib/api/client";
import { toast } from "react-toastify";

const vote = async (targetId: string, testId: string, positive: boolean, field?: string) => {
    try {
        return await apiRequest("/matcher/vote", {
            method: "POST",
            body: JSON.stringify({
                target_id: targetId,
                test_id: testId,
                positive: positive,
                field: field
            })
        });
    } catch {
        toast.error("Could not submit match feedback");
        return;
    }
};

export interface MatchOutput {
    target_id: string;
    target_name: string;
    target_role: string;
    target_group: string | null;
    candidate_id: string;
    candidate_name: string;
    candidate_role: string;
    score: number;
    summary: string;
}

const listMatches = async (): Promise<MatchOutput[]> => {
    try {
        return await apiRequest<MatchOutput[]>("/matcher");
    } catch {
        toast.error("Could not get matches");
        return [];
    }
};

const myMatches = async (): Promise<MatchOutput[]> => {
    try {
        return await apiRequest<MatchOutput[]>("/matcher/me");
    } catch {
        toast.error("Could not get matches");
        return [];
    }
};

export { listMatches, myMatches, vote };
