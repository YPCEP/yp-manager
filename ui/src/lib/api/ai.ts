import { ApiError, apiRequest } from "@/lib/api/client";
import { apiUrl } from "@/lib/api/utils";
import { toast } from "react-toastify";

interface AIContext {
    type: string;
    key: string;
    value: unknown;
    label: string;
    onRemove: () => void;
}

interface AIMessage {
    id: string;
    role: "user" | "model";
    content: string;
    context?: AIContext[];
    tool_events?: AIEvent[];
}

interface AIChat {
    id: string;
    name: string;
    date: Date;
}

interface AIToolCallEvent {
    event: "tool_call";
    tool_name: string;
    args: Record<string, unknown>;
}

interface AIToolReturnEvent {
    event: "tool_return";
    tool_name: string;
    content: unknown;
}

type AIEvent = AIToolCallEvent | AIToolReturnEvent;

/**
A single tool interaction in the admin debug view.
Includes the fields the public chat hides, such as the tool call ID and outcome.
 */
interface AdminToolEvent {
    event: "tool_call" | "tool_return";
    tool_name: string;
    tool_call_id?: string;
    is_public: boolean;
    tool_kind?: string;
    args?: unknown;
    content?: unknown;
    outcome?: string;
    timestamp?: string;
    retry?: unknown;
}

/**
A system prompt or instruction persisted in the message history.
 */
interface AdminSystemPrompt {
    kind: "system-prompt" | "instruction";
    content: string;
    timestamp?: string;
    dynamic_ref?: string;
    context_id?: string;
    scope?: string;
    name?: string;
    id?: string;
    metadata?: unknown;
}

/**
A single stored model message with full tool debug data.
 */
interface AdminChatMessage {
    id: string;
    role: "user" | "model" | "system";
    kind: "request" | "response";
    content: string;
    context?: unknown;
    system_prompts?: AdminSystemPrompt[];
    tool_events?: AdminToolEvent[];
    model_name?: string;
    provider_name?: string;
    finish_reason?: string;
    usage?: Record<string, unknown>;
    timestamp?: string;
}

/**
A conversation row in the admin listing.
 */
interface AdminChatSummary {
    id: string;
    type: string;
    created_date: string;
    user_id: string;
    user_name: string;
    user_email?: string;
    registration_id?: string;
    preview: string;
    message_count: number;
    tool_call_count: number;
}

/**
A full conversation with every message and tool interaction.
 */
interface AdminChatDetail extends AdminChatSummary {
    messages: AdminChatMessage[];
}

interface ConciseSummary {
    status: string;
    role: string;
    industry: string;
    contacted_by: string;
    summary: string;
}

interface AIHint {
    title: string;
    description: string;
    action_type?: string;
    resource_id: string;
    resource_type: "registration";
}

interface AITask {
    id: string;
    name: string;
    description: string;
    resource_id: string;
    resource_type: "registration" | "email";
    resource_content?: string;
    resource_author?: string;
    action_type: string;
    completed: boolean;
    created_date: string;
}

type ChatType = "general" | "connect";

/**
A chat entry in the chat history list.
 */
export interface ChatSummary {
    id: string;
    name: string;
    date: string;
}

/**
The content shape of the find_matches tool return event.
 */
interface MatchToolResult {
    candidate_id: string;
    candidate_name: string;
    candidate_role: string;
    score: number;
    reason: string;
    industry_alignment?: string;
    goals_alignment?: string;
    overall_fit?: string;
}

const streamChat = async (
    chatId: string | undefined,
    message: string,
    callback: (id: string, text: string, eventData?: AIEvent) => void,
    chatType: ChatType = "general",
    context?: AIContext[],
    signal?: AbortSignal
) => {
    const endpoint = `/ai/chat/${chatType}`;
    const result = await fetch(`${apiUrl}${endpoint}`, {
        method: "POST",
        signal: signal,
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            chat_id: chatId || null,
            message: message,
            context: context?.map((item) => ({
                type: item.type,
                key: item.key,
                value: item.value,
                label: item.label
            }))
        })
    });

    if (!result.ok) {
        throw new Error(await result.text());
    }

    // Stream response to callback
    const reader = result.body?.getReader();
    if (!reader) {
        return;
    }

    const decoder = new TextDecoder();
    let buffer = "";

    // If the request doesn't specify a chat ID, the server will create a new chat and return the ID in the first chunk.
    let resChatId: string | undefined;

    while (true) {
        const { done, value } = await reader.read();

        if (done) {
            break;
        }

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        // Keep the last partial line in the buffer.
        buffer = lines.pop() || "";

        for (const line of lines) {
            if (!line.trim()) continue;

            try {
                const data = JSON.parse(line);

                if ("id" in data) {
                    resChatId = data.id as string;
                }

                if ("text" in data) {
                    if (resChatId) {
                        callback(resChatId, data.text as string);
                    }
                } else if ("event" in data) {
                    if (resChatId) {
                        callback(resChatId, "", data as AIEvent);
                    }
                }
            } catch (e) {
                console.error("Failed to parse NDJSON line:", line, e);
            }
        }
    }
};

const getChat = async (chatId: string, chatType: ChatType = "general"): Promise<AIMessage[]> => {
    try {
        return await apiRequest<AIMessage[]>(`/ai/chats/${chatType}/${chatId}`);
    } catch {
        toast.error("Could not get chat");
        return [];
    }
};

const listChats = async (chatType: ChatType = "general", searchTerm?: string): Promise<ChatSummary[]> => {
    const params = new URLSearchParams();
    if (searchTerm) {
        params.set("search_term", searchTerm);
    }
    const query = params.size > 0 ? `?${params.toString()}` : "";

    try {
        return await apiRequest<ChatSummary[]>(`/ai/chats/${chatType}${query}`);
    } catch {
        toast.error("Could not get chats");
        return [];
    }
};

const getRegistrationSummary = async (
    registrationId: string,
    concise: boolean = false
): Promise<string | ConciseSummary | undefined> => {
    try {
        return await apiRequest<string | ConciseSummary>(
            `/ai/registrations/${registrationId}/summary?concise=${concise}`
        );
    } catch (error) {
        if (error instanceof ApiError && error.status === 403) {
            return "AI summaries are unavailable for your role.";
        }
        toast.error("Could not get registration summary");
        return "Could not get registration summary.";
    }
};

const getNextSteps = async (registrationId: string): Promise<string | undefined> => {
    try {
        return await apiRequest<string>(`/ai/registrations/${registrationId}/next-steps`);
    } catch (error) {
        if (error instanceof ApiError && error.status === 403) {
            return "AI summaries are unavailable for your role.";
        }
        toast.error("Could not get registration next steps");
        return "Could not get registration summary.";
    }
};

const getRegistrationHints = async (registrationId: string): Promise<AIHint[]> => {
    try {
        return await apiRequest<AIHint[]>(`/ai/hints/registration/${registrationId}`);
    } catch (error) {
        // Summaries are simply unavailable for some roles, so a 403 is not an error worth reporting.
        if (error instanceof ApiError && error.status === 403) {
            return [];
        }
        toast.error("Could not get registration hints");
        return [];
    }
};

const getTasks = async (): Promise<AITask[]> => {
    try {
        return await apiRequest<AITask[]>("/ai/hints/tasks");
    } catch {
        toast.error("Could not get tasks");
        return [];
    }
};

const getTask = async (task_id: string): Promise<AITask | null> => {
    try {
        return await apiRequest<AITask>(`/ai/hints/tasks/${task_id}`);
    } catch {
        toast.error("Could not get tasks");
        return null;
    }
};

const adminListChats = async (params?: {
    type?: string;
    userId?: string;
    searchTerm?: string;
    limit?: number;
    start?: number;
}): Promise<AdminChatSummary[]> => {
    const query = new URLSearchParams();
    if (params?.type) query.set("chat_type", params.type);
    if (params?.userId) query.set("user_id", params.userId);
    if (params?.searchTerm) query.set("search_term", params.searchTerm);
    if (params?.limit !== undefined) query.set("limit", String(params.limit));
    if (params?.start !== undefined) query.set("start", String(params.start));
    const suffix = query.size > 0 ? `?${query.toString()}` : "";

    try {
        return await apiRequest<AdminChatSummary[]>(`/ai/admin/chats${suffix}`);
    } catch {
        toast.error("Could not get AI conversations");
        return [];
    }
};

const adminGetChat = async (chatId: string): Promise<AdminChatDetail | undefined> => {
    try {
        return await apiRequest<AdminChatDetail>(`/ai/admin/chats/${chatId}`);
    } catch {
        toast.error("Could not get AI conversation");
        return undefined;
    }
};

const setTaskCompletion = async (taskId: string, completed: boolean): Promise<boolean> => {
    try {
        await apiRequest(`/ai/hints/tasks/${taskId}/complete`, {
            method: "POST",
            body: JSON.stringify({ completed })
        });
        return true;
    } catch {
        toast.error("Could not update task status");
        return false;
    }
};

export {
    adminGetChat,
    adminListChats,
    getChat,
    getNextSteps,
    getRegistrationHints,
    getRegistrationSummary,
    getTask,
    getTasks,
    listChats,
    setTaskCompletion,
    streamChat
};
export type {
    AdminChatDetail,
    AdminChatMessage,
    AdminChatSummary,
    AdminSystemPrompt,
    AdminToolEvent,
    AIChat,
    AIContext,
    AIEvent,
    AIHint,
    AIMessage,
    AITask,
    AIToolCallEvent,
    AIToolReturnEvent,
    ChatType,
    ConciseSummary,
    MatchToolResult
};
