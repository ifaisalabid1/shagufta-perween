<script lang="ts">
  import FileWarningIcon from "@lucide/svelte/icons/file-warning";
  import Breadcrumbs from "#lib/components/public/Breadcrumbs.svelte";
  import SeoHead from "#lib/components/public/SeoHead.svelte";
  import { resolvePublicPath } from "#lib/utils/paths.ts";
  import { buildBreadcrumbSchema, buildCanonicalUrl, type SeoMeta } from "#lib/utils/seo.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  const breadcrumbs = [
    { name: "Home", path: "/" },
    { name: "Disclaimer", path: "/disclaimer" }
  ];

  const seo = $derived<SeoMeta>({
    title: `Academic & Legal Disclaimer — ${data.siteName}`,
    description: `Important academic disclaimer regarding board exam affiliations, syllabus updates, and educational accuracy on ${data.siteName}.`,
    canonical: buildCanonicalUrl("/disclaimer"),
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
      class="inline-flex items-center gap-1.5 rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-900/50 dark:text-amber-200"
    >
      <FileWarningIcon class="size-3.5" aria-hidden="true" />
      <span>Academic Notice</span>
    </span>

    <h1
      class="font-display mt-4 text-3xl leading-tight font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white"
    >
      Disclaimer
    </h1>
    <p class="mt-2 text-sm text-slate-600 dark:text-slate-300">
      Independent Educational Portal &middot; Effective {data.currentYear}.
    </p>
  </header>

  <article
    class="shadow-soft prose-headings:font-display prose mt-8 max-w-none rounded-3xl border border-slate-200 bg-white p-6 prose-slate sm:p-10 dark:border-slate-800 dark:bg-slate-900
        dark:prose-invert"
  >
    <h2>1. No Official Board Affiliation</h2>
    <p>
      {data.siteName} is an independent educational study platform created to assist school students with
      practice and revision. We are <strong>not</strong> affiliated with, endorsed by, or officially connected
      to NCERT, the Central Board of Secondary Education (CBSE), CISCE (ICSE/ISC), or any State Education
      Board.
    </p>

    <h2>2. Educational Accuracy &amp; Official Circulars</h2>
    <p>
      While our educators carefully prepare NCERT solutions, sample papers, and MCQ answer keys,
      academic curricula, rationalized chapters, marking schemes, and exam dates are updated
      periodically by official boards. Always verify examination schedules, official circulars, and
      prescribed syllabi directly against official board notifications or with your school teacher.
    </p>

    <h2>3. Supplemental Practice Nature</h2>
    <p>
      Sample papers, previous year question sets, and automated MCQ scores are intended strictly as
      practice tools to strengthen conceptual understanding and do not guarantee specific
      examination scores or question appearance.
    </p>

    <h2>4. Report an Error or Outdated Resource</h2>
    <p>
      If you spot an error in a mathematical formula, solution step, PDF link, or answer key, please
      report the page URL via our <a href={resolvePublicPath("/contact")}>Contact page</a> so we can review
      and correct it promptly.
    </p>
  </article>
</div>
