import { apiUrl } from "@/lib/api/utils";

/**
An error response from the API, with the HTTP status, the parsed body, and a detail message if present.
 */
export class ApiError extends Error {
    status: number;
    body?: unknown;
    detail?: string;

    constructor(status: number, body?: unknown) {
        const detail = typeof body === "string" ? body : (body as { detail?: string } | undefined)?.detail;
        super(detail || `Request failed with status ${status}.`);
        this.name = "ApiError";
        this.status = status;
        this.body = body;
        this.detail = detail;
    }
}

/**
Perform a request against the API and parse the JSON response.
Throws an ApiError when the response is not ok, carrying the parsed error body.
 */
export const apiRequest = async <T>(path: string, options: RequestInit = {}): Promise<T> => {
    // JSON bodies get the JSON content type. FormData bodies must set their own multipart boundary,
    // so the header is left off for them.
    const init =
        options.body instanceof FormData || !options.body
            ? options
            : { ...options, headers: { "Content-Type": "application/json", ...options.headers } };

    const response = await fetch(`${apiUrl}${path}`, init);

    if (!response.ok) {
        // Error bodies may be JSON or plain text, depending on the endpoint.
        let body: unknown;
        try {
            body = await response.clone().json();
        } catch {
            body = await response.text().catch(() => undefined);
        }
        throw new ApiError(response.status, body);
    }

    return response.json() as Promise<T>;
};
