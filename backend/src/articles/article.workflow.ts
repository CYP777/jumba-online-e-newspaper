import { z } from "zod";
import { badRequest, conflict, forbidden, notFound } from "../common/errors";
import type { Role } from "../common/roles";
import { notifyEditors, notifyUsers } from "../notifications/notification.service";
import { isEditorial } from "./article.access";
import { Article, type ArticleStatus } from "./article.model";

type Actor = { id: string; role: Role };

export const WORKFLOW_ACTIONS = ["submit", "approve", "reject", "publish", "unpublish", "archive"] as const;
export type WorkflowAction = (typeof WORKFLOW_ACTIONS)[number];

/** Allowed source states per action. */
const FROM: Record<WorkflowAction, ArticleStatus[]> = {
  submit: ["draft"],
  approve: ["pending"],
  reject: ["pending"],
  publish: ["draft", "pending", "scheduled", "archived"],
  unpublish: ["published", "scheduled"],
  archive: ["draft", "pending", "published", "scheduled"],
};

export const workflowBodySchema = z
  .object({
    // approve/publish: optional future publication time → "scheduled".
    publishAt: z.coerce.date().optional(),
    // reject: reason shown to the author.
    note: z.string().trim().max(1000).optional(),
  })
  .default({});

const SCHEDULE_THRESHOLD_MS = 30_000;

export const runWorkflowAction = async (
  actor: Actor,
  id: string,
  action: WorkflowAction,
  body: z.infer<typeof workflowBodySchema>,
) => {
  const article = await Article.findById(id);
  if (!article) throw notFound("Article");

  const owner = String(article.authorId) === actor.id;
  if (action === "submit") {
    if (!owner && !isEditorial(actor)) throw forbidden("Only the author can submit this article");
  } else if (!isEditorial(actor)) {
    throw forbidden("Only editors can perform this action");
  }

  if (!FROM[action].includes(article.status)) {
    throw conflict(`Cannot ${action} an article with status "${article.status}"`);
  }
  if ((action === "submit" || action === "approve" || action === "publish") && !article.content.trim()) {
    throw badRequest("Article content is empty");
  }

  const now = new Date();
  const link = `/articles/${article.id}`;

  switch (action) {
    case "submit":
      article.status = "pending";
      article.submittedAt = now;
      article.reviewNote = "";
      break;
    case "reject":
      if (!body.note) throw badRequest("A rejection note is required");
      article.status = "draft";
      article.reviewNote = body.note;
      article.reviewedBy = actor.id as never;
      article.reviewedAt = now;
      break;
    case "approve":
    case "publish": {
      const publishAt = body.publishAt ?? now;
      if (publishAt.getTime() - now.getTime() > SCHEDULE_THRESHOLD_MS) {
        article.status = "scheduled";
        article.scheduledAt = publishAt;
      } else {
        article.status = "published";
        article.publishedAt = now;
        article.scheduledAt = undefined;
      }
      if (action === "approve") {
        article.reviewedBy = actor.id as never;
        article.reviewedAt = now;
        article.reviewNote = body.note ?? "";
      }
      break;
    }
    case "unpublish":
      article.status = "draft";
      article.scheduledAt = undefined;
      break;
    case "archive":
      article.status = "archived";
      article.scheduledAt = undefined;
      break;
  }

  await article.save();

  // Notify the people who need to act or know.
  if (action === "submit") {
    await notifyEditors(
      { type: "article.submitted", message: `บทความ "${article.title}" รอการตรวจสอบ`, link },
      actor.id,
    );
  } else if (!owner) {
    const messages: Partial<Record<WorkflowAction, string>> = {
      approve: article.status === "scheduled" ? "ได้รับอนุมัติและตั้งเวลาเผยแพร่แล้ว" : "ได้รับอนุมัติและเผยแพร่แล้ว",
      reject: `ถูกส่งกลับให้แก้ไข: ${body.note}`,
      publish: article.status === "scheduled" ? "ถูกตั้งเวลาเผยแพร่" : "ถูกเผยแพร่แล้ว",
      unpublish: "ถูกยกเลิกการเผยแพร่",
      archive: "ถูกจัดเก็บเข้าคลัง",
    };
    await notifyUsers([String(article.authorId)], {
      type: `article.${action}`,
      message: `บทความ "${article.title}" ${messages[action]}`,
      link,
    });
  }

  return article;
};
