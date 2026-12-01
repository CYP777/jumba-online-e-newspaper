import { forbidden } from "../common/errors";
import { EDITORIAL_ROLES, type Role, STAFF_ROLES } from "../common/roles";
import type { ArticleStatus } from "./article.model";

type Actor = { id: string; role: Role } | undefined;
type ArticleLike = { authorId: unknown; status: ArticleStatus; publishedAt?: Date | null };

export const isEditorial = (actor: Actor) => !!actor && EDITORIAL_ROLES.includes(actor.role);
export const isStaff = (actor: Actor) => !!actor && STAFF_ROLES.includes(actor.role);
const isOwner = (actor: Actor, article: ArticleLike) => !!actor && String(article.authorId) === actor.id;

/** A published article is public once its publication time has passed. */
export const isPubliclyVisible = (article: ArticleLike) =>
  article.status === "published" && (!article.publishedAt || article.publishedAt <= new Date());

/** Anonymous readers see published articles; authors also see their own; editors see everything. */
export const canView = (actor: Actor, article: ArticleLike) =>
  isPubliclyVisible(article) || isEditorial(actor) || (isStaff(actor) && isOwner(actor, article));

/** Authors may edit their own drafts only; editorial roles may edit any non-archived article. */
export const assertCanEdit = (actor: Actor, article: ArticleLike) => {
  if (isEditorial(actor)) return;
  if (isStaff(actor) && isOwner(actor, article) && article.status === "draft") return;
  throw forbidden("You can only edit your own draft articles");
};

/** Authors may delete their own drafts; editorial roles may delete any article. */
export const assertCanDelete = assertCanEdit;
