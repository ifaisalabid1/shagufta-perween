import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";

export const statement = {
  ...defaultStatements,
  taxonomy: ["create", "update", "delete"],
  content: ["create", "update", "publish", "delete"],
  mcq: ["create", "update", "publish", "delete"],
  media: ["upload", "delete"],
  redirects: ["create", "delete"],
  messages: ["read", "update", "delete"]
} as const;

export const ac = createAccessControl(statement);

export const adminRole = ac.newRole({
  ...adminAc.statements,
  taxonomy: ["create", "update", "delete"],
  content: ["create", "update", "publish", "delete"],
  mcq: ["create", "update", "publish", "delete"],
  media: ["upload", "delete"],
  redirects: ["create", "delete"],
  messages: ["read", "update", "delete"]
});

export const editorRole = ac.newRole({
  taxonomy: ["create", "update"],
  content: ["create", "update", "publish"],
  mcq: ["create", "update", "publish"],
  media: ["upload"],
  messages: ["read", "update"]
});

export const authRoles = {
  admin: adminRole,
  editor: editorRole
};

export type EditorialRoleName = keyof typeof authRoles;
export type PermissionRequest = Parameters<(typeof adminRole)["authorize"]>[0];
