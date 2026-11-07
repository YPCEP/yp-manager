import { execQuery, GraphQLResult } from "@/lib/graphql/client";
import { DocumentNode, FetchPolicy, OperationVariables } from "@apollo/client";
import { useCallback, useEffect, useRef, useState } from "react";

interface UseGqlQueryResult<TData> {
    data: TData | undefined;
    isLoading: boolean;
    reload: () => void;
}

/**
Hook that runs a GraphQL query while the component is mounted and exposes its result.
It ignores responses from superseded requests and unmounted components, so a slow request
cannot overwrite a newer one, and it keeps the previous data while a reload is in flight.
The query must be a stable document, such as a module-level gql definition.
Errors are toasted by the GraphQL client, and the data stays as-is on failure.
 */
const useGqlQuery = <TData extends GraphQLResult = GraphQLResult>(
    query: DocumentNode,
    variables?: OperationVariables,
    fetchPolicy?: FetchPolicy
): UseGqlQueryResult<TData> => {
    const [data, setData] = useState<TData | undefined>();
    const [isLoading, setIsLoading] = useState(true);
    const [reloadKey, setReloadKey] = useState(0);

    // The counter identifies the most recent request for this hook instance.
    const requestSequenceRef = useRef(0);

    // Variables are compared by value, since callers pass inline object literals.
    const variablesKey = JSON.stringify(variables ?? {});

    useEffect(() => {
        let isActive = true;
        const requestSequence = ++requestSequenceRef.current;

        setIsLoading(true);

        (execQuery(query, variables, fetchPolicy) as Promise<TData | undefined>).then((result) => {
            if (!isActive || requestSequence !== requestSequenceRef.current) {
                return;
            }
            if (result) {
                setData(result);
            }
            setIsLoading(false);
        });

        return () => {
            isActive = false;
        };
        // The variables are tracked through their serialized value, since they are usually inline literals.
    }, [query, variablesKey, fetchPolicy, reloadKey]);

    const reload = useCallback(() => {
        setReloadKey((key) => key + 1);
    }, []);

    return { data, isLoading, reload };
};

export { useGqlQuery };
export type { UseGqlQueryResult };
