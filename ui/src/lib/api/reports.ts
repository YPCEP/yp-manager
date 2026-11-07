import { apiRequest } from "@/lib/api/client";
import { toast } from "react-toastify";

export interface ContactedPersonData {
    id: string;
    firstName: string;
    lastName: string;
}

export interface ContactedStatusReportData {
    groupName: string;
    contacted: ContactedPersonData[];
    nonContacted: ContactedPersonData[];
}

export interface ActivityTimelineData {
    date: string;
    groupName: string;
    activityCount: number;
}

export interface GeneralStatusReportData {
    groupName: string;
    statuses: { name: string; value: number }[];
}

const getContactedStatus = async (): Promise<ContactedStatusReportData[]> => {
    try {
        return await apiRequest<ContactedStatusReportData[]>("/reports/contacted");
    } catch {
        toast.error("Could not fetch contacted status report.");
        return [];
    }
};

const getActivityTimeline = async (): Promise<ActivityTimelineData[]> => {
    try {
        return await apiRequest<ActivityTimelineData[]>("/reports/activity-timeline");
    } catch {
        toast.error("Could not fetch activity timeline report.");
        return [];
    }
};

const getGeneralStatus = async (): Promise<GeneralStatusReportData[]> => {
    try {
        return await apiRequest<GeneralStatusReportData[]>("/reports/general-status");
    } catch {
        toast.error("Could not fetch general status report.");
        return [];
    }
};

export { getActivityTimeline, getContactedStatus, getGeneralStatus };
