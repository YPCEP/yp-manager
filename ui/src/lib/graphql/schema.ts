export interface RoleData {
    id: string;
    name: string;
    flags: string[];
    protected: boolean;
    locked: boolean;
    canReadIds: string[];
    canWriteIds: string[];
    features: string[];
    matchRoles: string[];
    count: number;
}

export interface RegistrationName {
    name: string;
}

export interface PersonData {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    registrationId: string;
    registration: RegistrationData;
    role: RoleData;
    trueRole: RoleData;
}

export type RegistrationOrName = RegistrationData | RegistrationName;

/**
Registration form data is a JSON blob of string fields, keyed by their form labels.
 */
export type RegistrationDataValue = string | undefined;

export interface RegistrationData {
    id: string;
    status: string;
    data: Record<string, RegistrationDataValue>;
    comments: CommentData[];
    emails: EmailData[];
    // Communication counts are only selected by list queries, not detail queries.
    commentCount?: number;
    emailCount?: number;
    isCommentSubscribed?: boolean;
    // Dates arrive from GraphQL as ISO strings, so they are parsed where they are displayed.
    date: string;
    assignments: AssignmentData[];
    activities: ActivityData[];
    role: RoleData;
    groups: GroupData[];
    tasks: ActivityTypeData[];
    invitations: PendingInvitationData[];
}

export interface PendingInvitationData {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: string;
    expiration: string;
    token: string;
}

export interface GroupData {
    id: string;
    name: string;
    leaders: RegistrationData[];
    members?: RegistrationData[];
    registrationsOpen: boolean;
}

export interface EmailData {
    id: string;
    subject: string;
    content?: string;
    sentBy: string | null;
    sentTo: string[];
    // Dates arrive from GraphQL as ISO strings, so they are parsed where they are displayed.
    sentDate: string;
}

export interface CommentData {
    id: string;
    registrationId: string;
    registration?: RegistrationData;
    content: string;
    date: string;
    commenter: PersonData;
}

export interface AssignmentData {
    id: string;
    // Assignment sides are resolved on demand and are null when the current
    // user cannot read the related registration.
    parent: RegistrationData | null;
    child: RegistrationData | null;
    assigner: RegistrationData | null;
    type: string;
}

/**
The JSON blob of field IDs that an activity type defines.
 */
export interface ActivityTypeFields {
    fields?: string[];
}

export interface ActivityTypeData {
    id: string;
    name: string;
    category: string;
    description: string;
    fields: ActivityTypeFields;
    requiredRoleIds?: string[];
    sortOrder?: number;
}

export interface ActivityData {
    id: string;
    date: string;
    assignedTo: RegistrationData;
    assignedBy: RegistrationOrName;
    type: ActivityTypeData;
    notes?: string;
    data?: Record<string, RegistrationDataValue>;
}
