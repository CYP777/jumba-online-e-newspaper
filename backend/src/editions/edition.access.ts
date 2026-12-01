import { forbidden, notFound } from "../common/errors";
import { EDITORIAL_ROLES, type Role } from "../common/roles";
import { Edition } from "./edition.model";

type Actor = { id: string; role: Role } | undefined;

export const canManageEditions = (actor: Actor) => !!actor && EDITORIAL_ROLES.includes(actor.role);

/** Public sees published editions; editorial roles see all. Hidden editions look missing. */
export const loadVisibleEdition = async (actor: Actor, id: string) => {
  const edition = await Edition.findById(id);
  if (!edition || (edition.status !== "published" && !canManageEditions(actor))) throw notFound("Edition");
  return edition;
};

export const loadEditableEdition = async (actor: Actor, id: string) => {
  if (!canManageEditions(actor)) throw forbidden();
  const edition = await Edition.findById(id);
  if (!edition) throw notFound("Edition");
  return edition;
};
