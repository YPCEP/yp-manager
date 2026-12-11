import { MeWriteRegistrationDataDocument } from "@/graphql";
import { execMutation } from "@/lib/graphql/client";
import { UserContext } from "@/lib/providers/UserProvider";
import { useContext } from "react";

/**
Provides the signed-in user's registration and a handler that persists edits to it.
 */
const useRegistrationEditor = () => {
    const user = useContext(UserContext);
    const registrationData = user.self?.registration;

    const handleEdit = async (key: string, value?: string) => {
        if (!registrationData) {
            return;
        }

        const newRegistrationData = { ...registrationData.data, [key]: value };

        await execMutation(MeWriteRegistrationDataDocument, { id: registrationData.id, data: newRegistrationData });

        user.reload();
    };

    return { registrationData, handleEdit };
};

export { useRegistrationEditor };
