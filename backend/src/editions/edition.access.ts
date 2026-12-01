import { forbidden, notFound } from "../common/errors";
import { EDITORIAL_ROLES, type Role } from "../common/roles";
import { Edition } from "./edition.model";

type Actor = { id: string; role: Role } | undefined;

export const canManageEditions = (actor: Actor) => !!actor && EDITORIAL_ROLES.includes(actor.role);

/** Today's calendar date in Thailand, as midnight UTC (the edition date convention). */
export const todayEditionDate = (now = new Date()) => {
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(now);
  return new Date(`${ymd}T00:00:00.000Z`);
};

/** Readers see published editions dated today or earlier (Thailand time). */
const isPubliclyVisible = (edition: { status: string; editionDate: Date }) =>
  edition.status === "published" && edition.editionDate <= todayEditionDate();

/** Editorial roles see all editions; everyone else only publicly visible ones. Hidden editions look missing. */
export const loadVisibleEdition = async (actor: Actor, id: string) => {
  const edition = await Edition.findById(id);
  if (!edition || (!canManageEditions(actor) && !isPubliclyVisible(edition))) throw notFound("Edition");
  return edition;
};

export const loadEditableEdition = async (actor: Actor, id: string) => {
  if (!canManageEditions(actor)) throw forbidden();
  const edition = await Edition.findById(id);
  if (!edition) throw notFound("Edition");
  return edition;
};
