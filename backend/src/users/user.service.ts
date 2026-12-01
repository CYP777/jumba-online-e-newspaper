import { hashPassword } from "../auth/auth.service";
import { badRequest, conflict, forbidden, notFound } from "../common/errors";
import type { Role } from "../common/roles";
import { User } from "./user.model";

type Actor = { id: string; role: Role };

/** SUPER_ADMIN manages everyone; ADMIN manages editors and authors only. */
const canManageRole = (actor: Actor, role: Role) =>
  actor.role === "SUPER_ADMIN" || (actor.role === "ADMIN" && (role === "EDITOR" || role === "AUTHOR"));

const assertCanManage = (actor: Actor, target: { role: Role }, newRole?: Role) => {
  if (!canManageRole(actor, target.role) || (newRole && !canManageRole(actor, newRole))) {
    throw forbidden("You cannot manage users with this role");
  }
};

/** Refuses changes that would leave the system without an active SUPER_ADMIN. */
const assertKeepsSuperAdmin = async (target: { id: string; role: Role; isActive: boolean }, next: { role: Role; isActive: boolean }) => {
  const losesSuperAdmin = target.role === "SUPER_ADMIN" && target.isActive && (next.role !== "SUPER_ADMIN" || !next.isActive);
  if (!losesSuperAdmin) return;
  const others = await User.countDocuments({ role: "SUPER_ADMIN", isActive: true, _id: { $ne: target.id } });
  if (others === 0) throw conflict("At least one active SUPER_ADMIN is required");
};

export const createUser = async (actor: Actor, input: { email: string; name: string; role: Role; password: string }) => {
  if (!canManageRole(actor, input.role)) throw forbidden("You cannot create users with this role");
  if (await User.exists({ email: input.email })) throw conflict("Email is already used");
  return User.create({ ...input, passwordHash: await hashPassword(input.password) });
};

export const updateUser = async (
  actor: Actor,
  id: string,
  input: { name?: string; role?: Role; isActive?: boolean },
) => {
  const user = await User.findById(id);
  if (!user) throw notFound("User");
  if (id === actor.id && (input.role !== undefined || input.isActive === false)) {
    throw badRequest("You cannot change your own role or deactivate yourself");
  }
  assertCanManage(actor, user, input.role);
  await assertKeepsSuperAdmin(
    { id, role: user.role, isActive: user.isActive },
    { role: input.role ?? user.role, isActive: input.isActive ?? user.isActive },
  );
  user.set(input);
  // Deactivation or a role change ends existing sessions so the change applies immediately.
  if (input.isActive === false || input.role !== undefined) user.set("refreshSessions", []);
  await user.save();
  return user;
};

export const resetPassword = async (actor: Actor, id: string, password: string) => {
  const user = await User.findById(id);
  if (!user) throw notFound("User");
  if (id !== actor.id) assertCanManage(actor, user);
  user.passwordHash = await hashPassword(password);
  user.set("refreshSessions", []);
  await user.save();
};
