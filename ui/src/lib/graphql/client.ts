import { ApolloClient, DocumentNode, FetchPolicy, HttpLink, InMemoryCache, OperationVariables } from "@apollo/client";
import { TypedDocumentNode } from "@graphql-typed-document-node/core";
import posthog from "posthog-js";
import { toast } from "react-toastify";

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "/api";

const client = new ApolloClient({
    link: new HttpLink({ uri: `${apiUrl}/graphql` }),
    cache: new InMemoryCache()
});

/**
Result type for GraphQL queries. Fields are accessed and cast by callers.
 */
export type GraphQLResult = Record<string, unknown>;

// Handle a GraphQL request failure by reporting it and notifying the user.
const handleRequestError = (error: unknown, forbiddenMessage: string, actionMessage: string) => {
    posthog.captureException(error);

    const message = error instanceof Error ? error.message : String(error);

    // Hash the URL and message so repeated failures of the same request
    // dedupe to one toast, while the key stays stable per endpoint.
    const dedupeKey = `${apiUrl}|${message}`;

    if (message.includes("401")) {
        window.location.replace("/");
        return;
    }
    if (message.includes("Forbidden")) {
        toast.error(forbiddenMessage);
        return;
    }
    toast.error(actionMessage, { toastId: dedupeKey });
};

async function execQuery<TData extends GraphQLResult, TVariables extends OperationVariables>(
    query: TypedDocumentNode<TData, TVariables>,
    variables?: TVariables,
    fetchPolicy?: FetchPolicy
): Promise<TData | undefined>;
async function execQuery(
    query: DocumentNode,
    variables?: OperationVariables,
    fetchPolicy?: FetchPolicy
): Promise<GraphQLResult | undefined>;
async function execQuery(
    query: DocumentNode,
    variables?: OperationVariables,
    fetchPolicy?: FetchPolicy
): Promise<GraphQLResult | undefined> {
    try {
        const result = await client.query({ query, variables, fetchPolicy });

        if (result.error || !result.data) {
            toast.error("An internal error occurred.");
            return;
        }

        return result.data as GraphQLResult;
    } catch (error) {
        handleRequestError(error, "You are not permitted to view that resource.", "An internal error occurred.");
        return;
    }
}

async function execMutation<TData extends GraphQLResult, TVariables extends OperationVariables>(
    mutation: TypedDocumentNode<TData, TVariables>,
    variables?: TVariables
): Promise<TData | undefined>;
async function execMutation(mutation: DocumentNode, variables?: OperationVariables): Promise<GraphQLResult | undefined>;
async function execMutation(
    mutation: DocumentNode,
    variables?: OperationVariables
): Promise<GraphQLResult | undefined> {
    try {
        const result = await client.mutate({ mutation, variables });

        if (result.error || !result.data) {
            toast.error("An internal error occurred and your action was not performed.");
            return;
        }

        return result.data as GraphQLResult;
    } catch (error) {
        handleRequestError(
            error,
            "You are not permitted to perform that action.",
            "An internal error occurred and your action was not performed"
        );
        return;
    }
}

export { execMutation, execQuery };
