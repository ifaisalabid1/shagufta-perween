import { fail } from "@sveltejs/kit";
import { parseWithSchema } from "#lib/schemas/common.ts";
import { contactSubmitSchema } from "#lib/schemas/contact.ts";
import { getFormString } from "#lib/server/actions/helpers.ts";
import { createContactMessage } from "#lib/server/repositories/analytics.repo.ts";
import { sendContactNotificationEmail } from "#lib/server/services/email.ts";
import { checkRateLimit, getClientIp, hashIdentifier } from "#lib/server/services/rate-limit.ts";
import { buildBreadcrumbSchema, buildCanonicalUrl, type SeoMeta } from "#lib/utils/seo.ts";
import type { Actions, PageServerLoad } from "./$types";

export const prerender = false;

export const load: PageServerLoad = () => {
  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: "Contact", path: "/contact" }
  ];

  const seo: SeoMeta = {
    title: "Contact & Study Material Support",
    description:
      "Send questions, syllabus correction reports, or missing chapter/PDF requests to our editorial team.",
    canonical: buildCanonicalUrl("/contact"),
    ogType: "website",
    jsonLd: buildBreadcrumbSchema(breadcrumbs)
  };

  return {
    breadcrumbs,
    seo
  };
};

export const actions: Actions = {
  default: async (event) => {
    const clientIp = getClientIp(event);
    const ipHash = hashIdentifier(clientIp);
    const rate = checkRateLimit(`contact:${ipHash}`, {
      limit: 5,
      windowMs: 600_000
    });

    if (!rate.allowed) {
      return fail(429, {
        code: "RATE_LIMITED" as const,
        error: `Too many messages sent. Please wait ${rate.retryAfterSeconds} seconds and try again.`
      });
    }

    const formData = await event.request.formData();
    const name = getFormString(formData, "name");
    const email = getFormString(formData, "email");
    const subject = getFormString(formData, "subject");
    const message = getFormString(formData, "message");
    const website = getFormString(formData, "website");

    if (website) {
      return { submitted: true as const };
    }

    const parsed = parseWithSchema(contactSubmitSchema, {
      name,
      email,
      subject,
      message,
      website: ""
    });

    if (!parsed.success) {
      return fail(400, {
        code: "VALIDATION_ERROR" as const,
        error: parsed.message,
        fieldErrors: parsed.errors,
        values: {
          name,
          email,
          subject,
          message
        }
      });
    }

    createContactMessage(parsed.data, ipHash);

    try {
      await sendContactNotificationEmail({
        name: parsed.data.name,
        email: parsed.data.email,
        subject: parsed.data.subject,
        message: parsed.data.message
      });
    } catch (err) {
      console.error("[contact] notification email failed:", err);
    }

    return { submitted: true as const };
  }
};
