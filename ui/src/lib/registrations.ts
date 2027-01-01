import { RegistrationData, RegistrationDataValue } from "@/lib/graphql/schema";

// Well-known keys inside the registration data blob.
export const PROFILE_PHOTO_KEY = "__ProfilePhoto";
export const STAGE_KEY = "__Stage";

const FIRST_NAME_KEY = "First Name";
const LAST_NAME_KEY = "Last Name";

const getFirstName = (registration: RegistrationData | undefined): RegistrationDataValue =>
    registration?.data[FIRST_NAME_KEY];

const getLastName = (registration: RegistrationData | undefined): RegistrationDataValue =>
    registration?.data[LAST_NAME_KEY];

/**
The full display name of a registration, skipping missing name parts.
 */
const getFullName = (registration: RegistrationData | undefined): string =>
    [getFirstName(registration), getLastName(registration)].filter(Boolean).join(" ");

/**
The URI of the registration's profile photo, if one was uploaded.
 */
const getProfilePhoto = (registration: RegistrationData | undefined): string | undefined =>
    registration?.data[PROFILE_PHOTO_KEY];

/**
`mailto` url with the registration's email, copying the email ingest address.
 */
const getEmailLink = (registration: RegistrationData | undefined): string | undefined => {
    if (!registration) {
        return undefined;
    }
    const email = registration?.data["Email"];
    if (!email) {
        return undefined;
    }
    const domain = process.env.NEXT_PUBLIC_EMAIL_DOMAIN;
    if (!domain) {
        return `mailto:${email}`;
    }
    return `mailto:${email},communications@${domain}`;
};

/**
Whether the registration has been contacted, based on its onboarding stage.
Registrations with no stage set default to not contacted.
 */
const isContacted = (registration: RegistrationData | undefined): boolean => {
    const stage = registration?.data[STAGE_KEY];
    return stage !== undefined && stage !== "uncontacted";
};

export { getEmailLink, getFirstName, getFullName, getLastName, getProfilePhoto, isContacted };
