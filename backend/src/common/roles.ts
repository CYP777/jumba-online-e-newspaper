// Accounts exist only for the editorial team. Readers use the public site anonymously.
export const ROLES = ["SUPER_ADMIN", "ADMIN", "EDITOR", "AUTHOR"] as const;
export type Role = (typeof ROLES)[number];

/** Every account is a staff account allowed into the CMS. */
export const STAFF_ROLES: Role[] = [...ROLES];
/** Roles that may review, approve, publish and manage editions. */
export const EDITORIAL_ROLES: Role[] = ["SUPER_ADMIN", "ADMIN", "EDITOR"];
/** Roles that may manage users and system configuration. */
export const ADMIN_ROLES: Role[] = ["SUPER_ADMIN", "ADMIN"];
