import { apiRequest } from "@/lib/api/client";

/** Details of a pending MCP authorization request, shown on the consent screen. */
export interface AuthorizationRequestInfo {
    client_id: string;
    client_name: string | null;
    scopes: string[];
    redirect_host: string;
}

/** The URL to send the browser to after the user approves or denies a request. */
export interface ConsentResult {
    redirect_url: string;
}

/** Load a pending authorization request so the user can review it. */
export const getAuthorizationRequest = (req: string) =>
    apiRequest<AuthorizationRequestInfo>(`/mcp/authorization-request?req=${encodeURIComponent(req)}`);

/** Record the user's decision and receive the URL to redirect the browser to. */
export const submitAuthorizationConsent = (req: string, approve: boolean) =>
    apiRequest<ConsentResult>("/mcp/authorization-consent", {
        method: "POST",
        body: JSON.stringify({ req, approve })
    });
