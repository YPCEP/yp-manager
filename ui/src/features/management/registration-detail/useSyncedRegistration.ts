import { RegistrationData } from "@/lib/graphql/schema";
import { useRef, useState } from "react";

/**
Manages the registration detail state with a synchronous mirror.

The mirror is a ref that is updated in the same tick as the state, so mutation handlers can
read the latest data even though the state has not re-rendered yet. Mutations should build on
the mirror and write their result back to it, so consecutive edits compose even when the
refetch from a previous edit has not completed yet.
 */
const useSyncedRegistration = () => {
    const [registrationData, setRegistrationData] = useState<RegistrationData | undefined>();
    const registrationDataRef = useRef<RegistrationData | undefined>(undefined);

    const setRegistrationDataSync = (data: RegistrationData | undefined) => {
        registrationDataRef.current = data;
        setRegistrationData(data);
    };

    return {
        registrationData: registrationData,
        registrationDataRef: registrationDataRef,
        setRegistrationDataSync: setRegistrationDataSync
    };
};

export { useSyncedRegistration };
