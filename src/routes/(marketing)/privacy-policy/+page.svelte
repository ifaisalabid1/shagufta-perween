<script lang="ts">
  import ShieldCheckIcon from "@lucide/svelte/icons/shield-check";
  import Breadcrumbs from "#lib/components/public/Breadcrumbs.svelte";
  import SeoHead from "#lib/components/public/SeoHead.svelte";
  import { resolvePublicPath } from "#lib/utils/paths.ts";
  import { buildBreadcrumbSchema, buildCanonicalUrl, type SeoMeta } from "#lib/utils/seo.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: "Privacy Policy", path: "/privacy-policy" }
  ];

  const seo = $derived<SeoMeta>({
    title: `Privacy Policy — ${data.siteName}`,
    description: `How ${data.siteName} handles anonymous learning analytics, contact messages, and browser preferences with privacy-by-design.`,
    canonical: buildCanonicalUrl("/privacy-policy"),
    ogType: "website",
    jsonLd: buildBreadcrumbSchema(breadcrumbs)
  });
</script>

<SeoHead meta={seo} siteName={data.siteName} />

<div class="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
  <Breadcrumbs items={breadcrumbs} />

  <header
    class="from-brand-50/75 shadow-soft dark:from-brand-950/60 rounded-3xl border border-slate-200 bg-gradient-to-br via-white to-slate-50 p-6 sm:p-8 dark:border-slate-800
        dark:via-slate-900 dark:to-slate-900"
  >
    <span
      class="bg-brand-100 text-brand-700 dark:bg-brand-900/60 dark:text-brand-300 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold"
    >
      <ShieldCheckIcon class="size-3.5" aria-hidden="true" />
      <span>Legal &amp; Privacy</span>
    </span>

    <h1
      class="font-display mt-4 text-3xl leading-tight font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white"
    >
      Privacy Policy
    </h1>
    <p class="mt-2 text-sm text-slate-600 dark:text-slate-300">
      Effective Year: {data.currentYear} &middot; Applies to all public study pages on {data.siteName}.
    </p>
  </header>

  <article
    class="shadow-soft prose-headings:font-display prose mt-8 max-w-none rounded-3xl border border-slate-200 bg-white p-6 prose-slate sm:p-10 dark:border-slate-800 dark:bg-slate-900
        dark:prose-invert"
  >
    <h2>1. No Student Registration Required</h2>
    <p>
      Students, teachers, and parents can read study guides, download PDF worksheets and sample
      papers, and complete interactive MCQ quizzes on {data.siteName} without creating an account or signing
      in.
    </p>

    <h2>2. Information You Voluntarily Submit</h2>
    <p>
      When you use our <a href={resolvePublicPath("/contact")}>Contact form</a> or submit a resource request
      from the homepage, we collect the name, email address, subject, and message text you provide strictly
      to respond to your inquiry, fulfill study material requests, or fix reported content errors.
    </p>

    <h2>3. Privacy-Preserving Security &amp; Download Metrics</h2>
    <ul>
      <li>
        <strong>Hashed Identifiers:</strong> When you download a PDF or submit a contact inquiry, server-side
        rate limiting and aggregate download counting use a one-way cryptographic SHA-256 hash salted
        with a server secret rather than storing raw student IP addresses in content tables.
      </li>
      <li>
        <strong>No Advertising Profiles:</strong> We do not sell student data or build behavioral advertising
        profiles across websites.
      </li>
      <li>
        <strong>Infrastructure &amp; Delivery Logs:</strong> Standard HTTP transport, DDoS protection,
        and static asset delivery are served via our hosting and CDN infrastructure (such as Cloudflare),
        which may process transient connection metadata for security and caching.
      </li>
    </ul>

    <h2>4. Browser Preferences (Local Storage)</h2>
    <p>
      {data.siteName} stores your light/dark appearance preference locally in your browser under the key
      <code>studyhub-theme</code> so pages remember your chosen theme across visits. You can clear this
      preference at any time through your browser settings.
    </p>

    <h2>5. Children&apos;s Privacy</h2>
    <p>
      Our educational resources are designed for school learners under teacher or parental guidance.
      Because public access requires no account creation, we encourage younger students not to
      submit sensitive personal information in free-text contact messages.
    </p>

    <h2>6. Questions or Deletion Requests</h2>
    <p>
      If you previously sent a message via our contact form and would like it removed from our
      support inbox, please reach out via the
      <a href={resolvePublicPath("/contact")}>Contact page</a>.
    </p>
  </article>
</div>
