<script lang="ts">
  import ScaleIcon from "@lucide/svelte/icons/scale";
  import Breadcrumbs from "#lib/components/public/Breadcrumbs.svelte";
  import SeoHead from "#lib/components/public/SeoHead.svelte";
  import { resolvePublicPath } from "#lib/utils/paths.ts";
  import { buildBreadcrumbSchema, buildCanonicalUrl, type SeoMeta } from "#lib/utils/seo.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: "Terms of Use", path: "/terms" }
  ];

  const seo = $derived<SeoMeta>({
    title: `Terms of Use — ${data.siteName}`,
    description: `Terms of use governing personal study, classroom reference, PDF downloads, and acceptable usage on ${data.siteName}.`,
    canonical: buildCanonicalUrl("/terms"),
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
      <ScaleIcon class="size-3.5" aria-hidden="true" />
      <span>Portal Usage Policy</span>
    </span>

    <h1
      class="font-display mt-4 text-3xl leading-tight font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white"
    >
      Terms of Use
    </h1>
    <p class="mt-2 text-sm text-slate-600 dark:text-slate-300">
      Last Updated: {data.currentYear} &middot; Please read these terms carefully before using {data.siteName}.
    </p>
  </header>

  <article
    class="shadow-soft prose-headings:font-display prose mt-8 max-w-none rounded-3xl border border-slate-200 bg-white p-6 prose-slate sm:p-10 dark:border-slate-800 dark:bg-slate-900
        dark:prose-invert"
  >
    <h2>1. Permitted Educational Use</h2>
    <p>
      All study guides, NCERT solution walkthroughs, printable PDF worksheets, sample papers, and
      MCQ quizzes hosted on {data.siteName} are provided strictly for personal, non-commercial study,
      homework practice, and classroom teaching.
    </p>

    <h2>2. Acceptable Conduct</h2>
    <p>When browsing or downloading materials from this website, you agree not to:</p>
    <ul>
      <li>
        Use automated bots, bulk scrapers, or download managers to mirror PDFs or harvest database
        content at excessive request rates.
      </li>
      <li>
        Republish, repackage, or sell downloaded study materials from {data.siteName} on third-party platforms
        without prior written permission.
      </li>
      <li>
        Attempt to bypass rate limits, disrupt server availability, or access protected
        administrative routes.
      </li>
    </ul>

    <h2>3. Intellectual Property &amp; Third-Party Trademarks</h2>
    <p>
      Original editorial explanations, notes, diagrams, and interactive quiz compilations are the
      property of {data.siteName}. Official board names, examination titles, and textbook references
      (such as NCERT or CBSE) are mentioned purely for descriptive curriculum alignment and belong
      to their respective authorities.
    </p>

    <h2>4. Service Availability &amp; Content Updates</h2>
    <p>
      We strive to keep all PDFs, syllabus links, and online quizzes available continuously, but we
      may update, revise, or retire outdated curriculum pages at any time without prior notice.
    </p>

    <h2>5. Limitation of Liability</h2>
    <p>
      {data.siteName} is provided on an &ldquo;as is&rdquo; basis as a supplemental study aid. Please
      also review our <a href={resolvePublicPath("/disclaimer")}>Academic Disclaimer</a> and contact
      our team via the <a href={resolvePublicPath("/contact")}>Contact page</a> if you require clarification.
    </p>
  </article>
</div>
