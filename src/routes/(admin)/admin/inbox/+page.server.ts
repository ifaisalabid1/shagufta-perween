import { fail } from "@sveltejs/kit";
import { sql } from "drizzle-orm";
import { parseWithSchema } from "#lib/schemas/common.ts";
import { contactStatusUpdateSchema } from "#lib/schemas/contact.ts";
import {
  getFormString,
  handleActionError,
  validationFail,
  type ActionFailureBody
} from "#lib/server/actions/helpers.ts";
import { requireAdmin, requireEditorial, requireEditorialPage } from "#lib/server/auth/guards.ts";
import { db } from "#lib/server/db/index.ts";
import { contactMessages, type ContactMessageStatus } from "#lib/server/db/schema/seo.ts";
import {
  deleteContactMessage,
  listContactMessages,
  updateContactMessageStatus
} from "#lib/server/repositories/analytics.repo.ts";
import type { Actions, PageServerLoad } from "./$types";

const PAGE_SIZE = 25;

export const load: PageServerLoad = ({ locals, url }) => {
  const { user } = requireEditorialPage(locals);

  const rawStatus = url.searchParams.get("status") ?? "all";
  const status: ContactMessageStatus | "all" =
    rawStatus === "new" || rawStatus === "read" || rawStatus === "replied" ? rawStatus : "all";

  const parsedPage = Number.parseInt(url.searchParams.get("page") ?? "1", 10);
  const requestedPage = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const grouped = db
    .select({
      status: contactMessages.status,
      count: sql<number>`count(*)`
    })
    .from(contactMessages)
    .groupBy(contactMessages.status)
    .all();

  const counts = {
    all: 0,
    new: 0,
    read: 0,
    replied: 0
  };

  for (const row of grouped) {
    if (row.status === "new" || row.status === "read" || row.status === "replied") {
      counts[row.status] = row.count;
      counts.all += row.count;
    }
  }

  const total = status === "all" ? counts.all : counts[status];
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(requestedPage, totalPages);
  const offset = (currentPage - 1) * PAGE_SIZE;

  const messages = listContactMessages({
    status: status === "all" ? undefined : status,
    limit: PAGE_SIZE,
    offset
  });

  return {
    messages,
    counts,
    total,
    page: currentPage,
    totalPages,
    pageSize: PAGE_SIZE,
    filters: { status },
    canDelete: user.role === "admin"
  };
};

export const actions: Actions = {
  updateStatus: async ({ locals, request }) => {
    requireEditorial(locals);

    try {
      const formData = await request.formData();
      const id = getFormString(formData, "id");
      if (!id) {
        return fail<ActionFailureBody>(400, {
          error: "Message ID is required",
          code: "VALIDATION_ERROR"
        });
      }

      const parsed = parseWithSchema(contactStatusUpdateSchema, {
        status: getFormString(formData, "status")
      });

      if (!parsed.success) {
        return validationFail(parsed);
      }

      const updated = updateContactMessageStatus(id, parsed.data.status);
      return { updated: true as const, message: updated };
    } catch (err) {
      return handleActionError(err);
    }
  },

  delete: async ({ locals, request }) => {
    requireAdmin(locals);

    try {
      const formData = await request.formData();
      const id = getFormString(formData, "id");
      if (!id) {
        return fail<ActionFailureBody>(400, {
          error: "Message ID is required",
          code: "VALIDATION_ERROR"
        });
      }

      const deleted = deleteContactMessage(id);
      if (!deleted) {
        return fail<ActionFailureBody>(404, {
          error: "Contact message not found",
          code: "MESSAGE_NOT_FOUND"
        });
      }

      return { deleted: true as const, id };
    } catch (err) {
      return handleActionError(err);
    }
  }
};
