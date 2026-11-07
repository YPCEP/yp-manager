import { useIsMobile } from "@/hooks/use-mobile";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

/**
Hook that reports whether the device is mobile.
It delegates to the shared media-query implementation, using the 720px breakpoint that matches the
panel media queries.
 */
const useDevice = () => {
    return { mobile: useIsMobile(720) };
};

/**
Hook to modify URL search parameters, replacing the current history entry.
A value of undefined removes the parameter, while an empty string sets it.
 */
const useSearchParamsSetter = () => {
    const searchParams = useSearchParams();
    const pathname = usePathname();
    const router = useRouter();

    return useCallback(
        (updates: Record<string, string | undefined>) => {
            const params = Object.fromEntries(searchParams.entries());

            Object.entries(updates).forEach(([key, value]) => {
                if (value === undefined) {
                    delete params[key];
                } else {
                    params[key] = value;
                }
            });

            const queryString = new URLSearchParams(params).toString();

            // The router performs the update, so useSearchParams consumers re-render.
            router.replace(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false });

            return queryString;
        },
        [searchParams, pathname, router]
    );
};

export { useDevice, useSearchParamsSetter };
