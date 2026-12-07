<script lang="ts">
  import ArrowRightIcon from "@lucide/svelte/icons/arrow-right";
  import ArrowUpRightIcon from "@lucide/svelte/icons/arrow-up-right";
  import AtomIcon from "@lucide/svelte/icons/atom";
  import AwardIcon from "@lucide/svelte/icons/award";
  import BadgeCheckIcon from "@lucide/svelte/icons/badge-check";
  import BookOpenIcon from "@lucide/svelte/icons/book-open";
  import ChartColumnIcon from "@lucide/svelte/icons/chart-column";
  import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";
  import CircleCheckIcon from "@lucide/svelte/icons/circle-check";
  import CircleXIcon from "@lucide/svelte/icons/circle-x";
  import ClockIcon from "@lucide/svelte/icons/clock";
  import CpuIcon from "@lucide/svelte/icons/cpu";
  import DownloadIcon from "@lucide/svelte/icons/download";
  import FileCheckIcon from "@lucide/svelte/icons/file-check";
  import FileDownIcon from "@lucide/svelte/icons/file-down";
  import FileTextIcon from "@lucide/svelte/icons/file-text";
  import FlaskConicalIcon from "@lucide/svelte/icons/flask-conical";
  import FolderTreeIcon from "@lucide/svelte/icons/folder-tree";
  import GlobeIcon from "@lucide/svelte/icons/globe";
  import GraduationCapIcon from "@lucide/svelte/icons/graduation-cap";
  import HelpCircleIcon from "@lucide/svelte/icons/help-circle";
  import InboxIcon from "@lucide/svelte/icons/inbox";
  import InfoIcon from "@lucide/svelte/icons/info";
  import MicroscopeIcon from "@lucide/svelte/icons/microscope";
  import RotateCcwIcon from "@lucide/svelte/icons/rotate-ccw";
  import SearchIcon from "@lucide/svelte/icons/search";
  import SendIcon from "@lucide/svelte/icons/send";
  import SigmaIcon from "@lucide/svelte/icons/sigma";
  import SparklesIcon from "@lucide/svelte/icons/sparkles";
  import SquareCheckIcon from "@lucide/svelte/icons/square-check";
  import TargetIcon from "@lucide/svelte/icons/target";
  import TimerIcon from "@lucide/svelte/icons/timer";
  import TrophyIcon from "@lucide/svelte/icons/trophy";
  import XIcon from "@lucide/svelte/icons/x";
  import ZapIcon from "@lucide/svelte/icons/zap";
  import { enhance } from "$app/forms";
  import SeoHead from "#lib/components/public/SeoHead.svelte";
  import {
    formatCompactNumber,
    formatContentCategory,
    formatFileSize,
    getSubjectAccentKey,
    resolvePublicPath,
    type SubjectAccentKey
  } from "#lib/utils/paths.ts";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();

  type ResourceFilterTab =
    | "All"
    | "NCERT Solutions"
    | "Sample Papers"
    | "Worksheets"
    | "Revision Notes"
    | "Previous Year Papers";

  const RESOURCE_TABS: ResourceFilterTab[] = [
    "All",
    "NCERT Solutions",
    "Sample Papers",
    "Worksheets",
    "Revision Notes",
    "Previous Year Papers"
  ];

  const POPULAR_CHIPS = [
    { label: "NCERT Solutions", href: "/search?type=article" },
    { label: "Sample Papers PDF", href: "/search?type=resource" },
    { label: "Online MCQ Tests", href: "/search?type=mcq" },
    { label: "Browse Subjects", href: "/search?type=subject" }
  ];

  const SUBJECT_ACCENT_CLASSES: Record<SubjectAccentKey, string> = {
    brand: "bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-400",
    emerald: "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400",
    amber: "bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400",
    rose: "bg-rose-50 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400",
    sky: "bg-sky-50 text-sky-600 dark:bg-sky-900/30 dark:text-sky-400",
    violet: "bg-violet-50 text-violet-600 dark:bg-violet-900/30 dark:text-violet-400"
  };

  interface SandboxQuestion {
    subject: string;
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }

  const SANDBOX_QUESTIONS: SandboxQuestion[] = [
    {
      subject: "Class 10 Science · Light",
      question:
        "An object is placed at the centre of curvature (C) of a concave mirror. Where will the image be formed?",
      options: [
        "At the principal focus (F)",
        "At the centre of curvature (C), same size and inverted",
        "Beyond the centre of curvature (C), magnified",
        "Behind the mirror, virtual and erect"
      ],
      correctIndex: 1,
      explanation:
        "When an object is placed at C (u = -2f) of a concave mirror, reflected rays converge right back at C, producing a real, inverted image of the exact same size."
    },
    {
      subject: "Class 10 Maths · Quadratic Equations",
      question:
        "If the discriminant (b² − 4ac) of a quadratic equation is equal to zero, what is the nature of its roots?",
      options: [
        "Two distinct real roots",
        "No real roots (imaginary)",
        "Two equal real roots",
        "One real and one irrational root"
      ],
      correctIndex: 2,
      explanation:
        "In the quadratic formula x = (-b ± √D) / 2a, when D = b² − 4ac = 0, both roots simplify to x = -b / 2a, giving two equal real roots."
    },
    {
      subject: "Class 10 Science · Chemical Reactions",
      question:
        "Which gas is evolved when dilute hydrochloric acid (HCl) reacts with zinc granules?",
      options: ["Oxygen (O₂)", "Carbon Dioxide (CO₂)", "Chlorine (Cl₂)", "Hydrogen (H₂)"],
      correctIndex: 3,
      explanation:
        "Zn(s) + 2HCl(aq) → ZnCl₂(aq) + H₂(g). Metals above hydrogen in the reactivity series displace hydrogen gas from dilute acids."
    }
  ];

  // Hero instant search state
  let heroQuery = $state("");
  let searchDropdownOpen = $state(false);
  let searchWrapperEl = $state<HTMLDivElement | null>(null);

  const searchPool = $derived.by(() => {
    const entries: Array<{
      key: string;
      typeLabel: string;
      title: string;
      subtitle: string;
      urlPath: string;
      keywords: string;
    }> = [];

    for (const board of data.taxonomy) {
      for (const grade of board.grades) {
        for (const subject of grade.subjects) {
          entries.push({
            key: `sub-${subject.id}`,
            typeLabel: "Subject",
            title: `${grade.shortName} ${subject.name}`,
            subtitle: `${board.shortName} · ${subject.ncertCount} guides · ${subject.worksheetCount + subject.paperCount} PDFs`,
            urlPath: subject.urlPath,
            keywords:
              `${board.name} ${board.shortName} ${grade.name} ${grade.shortName} ${subject.name} ${subject.code}`.toLowerCase()
          });
        }
      }
    }

    for (const res of data.latestResources) {
      entries.push({
        key: `res-${res.id}`,
        typeLabel: formatContentCategory(res.resourceType),
        title: res.title,
        subtitle: `${res.boardName} · ${res.gradeName} · ${res.subjectName}`,
        urlPath: res.urlPath,
        keywords:
          `${res.title} ${res.description} ${res.boardName} ${res.gradeName} ${res.subjectName} ${res.resourceType}`.toLowerCase()
      });
    }

    for (const art of data.latestArticles) {
      entries.push({
        key: `art-${art.id}`,
        typeLabel: formatContentCategory(art.articleType),
        title: art.title,
        subtitle: `${art.boardName} · ${art.gradeName} · ${art.subjectName}`,
        urlPath: art.urlPath,
        keywords:
          `${art.title} ${art.summary} ${art.boardName} ${art.gradeName} ${art.subjectName} ${art.articleType}`.toLowerCase()
      });
    }

    for (const mcq of data.latestMcqTests) {
      entries.push({
        key: `mcq-${mcq.id}`,
        typeLabel: "MCQ Test",
        title: mcq.title,
        subtitle: `${mcq.boardName} · ${mcq.gradeName} · ${mcq.questionCount} Qs`,
        urlPath: mcq.urlPath,
        keywords:
          `${mcq.title} ${mcq.description} ${mcq.boardName} ${mcq.gradeName} ${mcq.subjectName} mcq quiz`.toLowerCase()
      });
    }

    return entries;
  });

  const trimmedHeroQuery = $derived(heroQuery.trim());
  const quickSearchMatches = $derived.by(() => {
    if (!trimmedHeroQuery) return [];
    const tokens = trimmedHeroQuery.toLowerCase().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return [];
    return searchPool
      .filter((entry) => tokens.every((token) => entry.keywords.includes(token)))
      .slice(0, 6);
  });

  function handleWindowPointerDown(event: PointerEvent) {
    if (!searchWrapperEl) return;
    if (event.target instanceof Node && !searchWrapperEl.contains(event.target)) {
      searchDropdownOpen = false;
    }
  }

  // Taxonomy explorer state
  let selectedBoardSlug = $state<string | null>(null);
  let selectedGradeSlug = $state<string | null>(null);

  const activeBoard = $derived(
    data.taxonomy.find((b) => b.slug === selectedBoardSlug) ?? data.taxonomy[0] ?? null
  );

  const activeGrade = $derived.by(() => {
    if (!activeBoard || activeBoard.grades.length === 0) return null;
    if (selectedGradeSlug) {
      const explicit = activeBoard.grades.find((g) => g.slug === selectedGradeSlug);
      if (explicit) return explicit;
    }
    return (
      activeBoard.grades.find((g) => g.slug === "class-10" || /\b10\b/.test(g.shortName)) ??
      activeBoard.grades[0] ??
      null
    );
  });

  function selectBoard(slug: string) {
    selectedBoardSlug = slug;
    selectedGradeSlug = null;
  }

  function isBoardExamGrade(slug: string, shortName: string): boolean {
    return (
      slug === "class-10" ||
      slug === "class-12" ||
      /\b10\b/.test(shortName) ||
      /\b12\b/.test(shortName)
    );
  }

  function getSubjectIconKind(
    name: string
  ): "atom" | "flask" | "sigma" | "microscope" | "globe" | "cpu" | "book" {
    const lower = name.toLowerCase();
    if (lower.includes("comp") || lower.includes("info") || lower.includes("coding")) return "cpu";
    if (
      lower.includes("social") ||
      lower.includes("hist") ||
      lower.includes("geo") ||
      lower.includes("econ")
    ) {
      return "globe";
    }
    if (lower.includes("phys")) return "atom";
    if (lower.includes("chem")) return "flask";
    if (lower.includes("math") || lower.includes("account")) return "sigma";
    if (lower.includes("bio") || lower.includes("science")) return "microscope";
    return "book";
  }

  // Filterable study library (combines PDFs & study guide articles)
  let activeLibraryFilter = $state<ResourceFilterTab>("All");

  const libraryItems = $derived.by(() => {
    const pdfCards = data.latestResources.map((res) => ({
      kind: "pdf" as const,
      key: `pdf-${res.id}`,
      categoryLabel: formatContentCategory(res.resourceType),
      title: res.title,
      gradeName: res.gradeName,
      subjectName: res.subjectName,
      urlPath: res.urlPath,
      downloadUrl: res.downloadUrl,
      hasSolutions: res.hasSolutions,
      pageCount: res.pageCount,
      sizeLabel: formatFileSize(res.sizeBytes),
      downloadLabel: formatCompactNumber(res.downloadCount),
      readingTimeMin: null as number | null
    }));

    const articleCards = data.latestArticles.map((art) => ({
      kind: "article" as const,
      key: `art-${art.id}`,
      categoryLabel: formatContentCategory(art.articleType),
      title: art.title,
      gradeName: art.gradeName,
      subjectName: art.subjectName,
      urlPath: art.urlPath,
      downloadUrl: null as string | null,
      hasSolutions: false,
      pageCount: null as number | null,
      sizeLabel: "",
      downloadLabel: "",
      readingTimeMin: art.readingTimeMin
    }));

    const combined = [...pdfCards, ...articleCards];
    if (activeLibraryFilter === "All") {
      return combined.slice(0, 6);
    }
    return combined.filter((item) => item.categoryLabel === activeLibraryFilter).slice(0, 6);
  });

  // Live MCQ Sandbox state
  let currentQuizIdx = $state(0);
  let selectedOptionIdx = $state<number | null>(null);
  let quizScore = $state(0);
  let quizCompleted = $state(false);

  const activeSandboxQuestion = $derived(SANDBOX_QUESTIONS[currentQuizIdx]);
  const quizAnswered = $derived(selectedOptionIdx !== null);
  const quizLetters = ["A", "B", "C", "D"];

  function chooseSandboxOption(idx: number) {
    if (quizAnswered) return;
    selectedOptionIdx = idx;
    if (idx === activeSandboxQuestion.correctIndex) {
      quizScore += 1;
    }
  }

  function nextSandboxQuestion() {
    if (currentQuizIdx < SANDBOX_QUESTIONS.length - 1) {
      currentQuizIdx += 1;
      selectedOptionIdx = null;
    } else {
      quizCompleted = true;
    }
  }

  function resetSandboxQuiz() {
    currentQuizIdx = 0;
    selectedOptionIdx = null;
    quizScore = 0;
    quizCompleted = false;
  }

  // Student resource request form state
  let isSubmittingRequest = $state(false);
  let showFormAgain = $state(false);

  const requestSucceeded = $derived(Boolean(form && "requested" in form && form.requested));
  const requestError = $derived(form && "error" in form ? form.error : null);
  const preservedValues = $derived(form && "values" in form ? form.values : undefined);
  const showRequestSuccessPanel = $derived(requestSucceeded && !showFormAgain);

  const gradeOptions = $derived(
    data.quickGrades.length > 0
      ? data.quickGrades.map((g) => g.name)
      : [
          "Class 12",
          "Class 11",
          "Class 10",
          "Class 9",
          "Class 8",
          "Class 7",
          "Class 6",
          "Classes 1–5"
        ]
  );

  const statMcqDisplay = $derived(
    data.stats.mcqQuestions > 0 ? data.stats.mcqQuestions : data.stats.mcqTests
  );
</script>

<svelte:window onpointerdown={handleWindowPointerDown} />

<SeoHead meta={data.seo} siteName={data.siteName} />

<!-- ===================================================================== -->
<!-- 1. HERO SECTION WITH INSTANT SEARCH                                   -->
<!-- ===================================================================== -->
<section
  class="bg-academic-grid relative overflow-hidden pt-12 pb-16 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-28"
>
  <div
    class="bg-brand-500/10 dark:bg-brand-500/15 pointer-events-none absolute -top-24 -left-24 size-96 rounded-full blur-3xl"
  ></div>
  <div
    class="pointer-events-none absolute top-1/2 -right-24 size-80 rounded-full bg-emerald-500/10 blur-3xl"
  ></div>

  <div class="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
    <div class="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
      <div class="space-y-7 lg:col-span-7">
        <div
          class="border-brand-200/70 bg-brand-50 text-brand-700 dark:border-brand-700/50 dark:bg-brand-900/40 dark:text-brand-300 inline-flex items-center gap-2 rounded-full border
              px-3.5 py-1.5 text-xs font-semibold"
        >
          <span class="size-2 animate-pulse rounded-full bg-emerald-500"></span>
          <span>Free Board Exam Study Portal &middot; No Login Required</span>
        </div>

        <h1
          class="font-display text-4xl leading-[1.12] font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.35rem] dark:text-white"
        >
          Master Every Chapter. <br class="hidden sm:inline" />
          <span
            class="from-brand-600 dark:from-brand-400 bg-gradient-to-r to-indigo-500 bg-clip-text text-transparent dark:to-indigo-300"
          >
            Ace Every Exam.
          </span>
        </h1>

        <p
          class="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300"
        >
          100% free <strong class="font-semibold text-slate-800 dark:text-slate-100">
            NCERT Solutions
          </strong>,
          <strong class="font-semibold text-slate-800 dark:text-slate-100">Sample Papers</strong>,
          printable worksheets, and chapter-wise
          <strong class="font-semibold text-slate-800 dark:text-slate-100">
            MCQ Practice Tests
          </strong>
          — organized cleanly so you spend time studying, not hunting for PDFs.
        </p>

        <div class="relative max-w-2xl" bind:this={searchWrapperEl}>
          <form
            method="GET"
            action={resolvePublicPath("/search")}
            class="shadow-soft focus-within:border-brand-600 dark:focus-within:border-brand-500 relative flex items-center rounded-2xl border-2 border-slate-200 bg-white transition-all
                dark:border-slate-700 dark:bg-slate-900"
          >
            <div class="pl-4 text-slate-400">
              <SearchIcon class="size-5" aria-hidden="true" />
            </div>
            <label for="hero-search-q" class="sr-only">
              Search classes, subjects, PDFs, MCQs, and articles
            </label>
            <input
              id="hero-search-q"
              name="q"
              type="search"
              autocomplete="off"
              bind:value={heroQuery}
              onfocus={() => {
                searchDropdownOpen = true;
              }}
              oninput={() => {
                searchDropdownOpen = true;
              }}
              onkeydown={(e) => {
                if (e.key === "Escape") {
                  searchDropdownOpen = false;
                }
              }}
              placeholder="Search Class 10 Maths NCERT, Sample Papers, Light MCQs..."
              class="w-full bg-transparent py-4 pr-3 pl-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none sm:text-base dark:text-white"
            />
            <div class="flex shrink-0 items-center gap-1.5 pr-2">
              {#if trimmedHeroQuery.length > 0}
                <button
                  type="button"
                  onclick={() => {
                    heroQuery = "";
                    searchDropdownOpen = false;
                  }}
                  class="rounded-lg p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label="Clear search"
                >
                  <XIcon class="size-4" aria-hidden="true" />
                </button>
              {/if}
              <button
                type="submit"
                class="bg-brand-600 hover:bg-brand-700 inline-flex h-10 items-center justify-center rounded-xl px-4 text-sm font-semibold text-white transition-colors"
              >
                Search
              </button>
            </div>
          </form>

          {#if searchDropdownOpen && trimmedHeroQuery.length > 0}
            <div
              class="absolute right-0 left-0 z-30 mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
            >
              <div
                class="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-500 dark:border-slate-800
                    dark:bg-slate-800/60 dark:text-slate-400"
              >
                <span>
                  {quickSearchMatches.length} quick match{quickSearchMatches.length === 1
                    ? ""
                    : "es"}
                </span>
                <span>Press Enter for full catalog search</span>
              </div>

              {#if quickSearchMatches.length > 0}
                <ul
                  class="max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800/80"
                >
                  {#each quickSearchMatches as hit (hit.key)}
                    <li>
                      <a
                        href={resolvePublicPath(hit.urlPath)}
                        onclick={() => {
                          searchDropdownOpen = false;
                        }}
                        class="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/80"
                      >
                        <div class="min-w-0">
                          <p class="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {hit.title}
                          </p>
                          <p class="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                            {hit.subtitle}
                          </p>
                        </div>
                        <span
                          class="bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300 shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                        >
                          {hit.typeLabel}
                        </span>
                      </a>
                    </li>
                  {/each}
                </ul>
              {/if}

              <a
                href={resolvePublicPath(`/search?q=${encodeURIComponent(trimmedHeroQuery)}`)}
                onclick={() => {
                  searchDropdownOpen = false;
                }}
                class="bg-brand-50/60 text-brand-700 hover:bg-brand-100/70 dark:bg-brand-900/20 dark:text-brand-300 dark:hover:bg-brand-900/40 flex items-center justify-between
                    border-t border-slate-100 px-4 py-3 text-xs font-bold transition-colors dark:border-slate-800"
              >
                <span>Search full catalog for "{trimmedHeroQuery}"</span>
                <ArrowRightIcon class="size-3.5" aria-hidden="true" />
              </a>
            </div>
          {/if}
        </div>

        <div class="flex flex-wrap items-center gap-2 text-xs">
          <span class="mr-1 font-semibold text-slate-500 dark:text-slate-400">Explore:</span>
          {#each POPULAR_CHIPS as chip (chip.href)}
            <a
              href={resolvePublicPath(chip.href)}
              class="hover:border-brand-500 hover:text-brand-600 dark:hover:text-brand-400 rounded-full border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700
                  shadow-xs transition-colors dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            >
              {chip.label}
            </a>
          {/each}
        </div>
      </div>

      <!-- Right Column: Self-Contained Portal Showcase + Floating Stat Cards -->
      <div class="relative lg:col-span-5">
        <div class="relative mx-auto max-w-md lg:max-w-none">
          <div
            class="from-brand-600 via-brand-700 relative overflow-hidden rounded-3xl border-4 border-white bg-gradient-to-br to-indigo-900 p-6 text-white shadow-2xl sm:p-8
                dark:border-slate-800"
          >
            <div
              class="pointer-events-none absolute -top-12 -right-12 size-44 rounded-full bg-white/10 blur-2xl"
            ></div>
            <div class="relative space-y-5">
              <div class="flex items-center justify-between gap-3">
                <span
                  class="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-md"
                >
                  <CircleCheckIcon class="size-3.5 text-emerald-300" aria-hidden="true" />
                  <span>Verified Syllabus Hierarchy</span>
                </span>
                <span class="text-brand-100 text-xs font-medium">Zero Login</span>
              </div>

              <div>
                <p class="text-brand-200 text-xs font-semibold tracking-wider uppercase">
                  All-in-One Exam Toolkit
                </p>
                <h2 class="font-display mt-1 text-2xl leading-snug font-extrabold">
                  Everything organized by Board, Class &amp; Chapter
                </h2>
              </div>

              <div class="grid grid-cols-3 gap-2.5 pt-1">
                <div class="rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur-sm">
                  <p class="text-brand-100 text-[11px] font-medium">Guides</p>
                  <p class="font-display mt-0.5 text-xl font-extrabold tabular-nums">
                    {formatCompactNumber(data.stats.articles)}
                  </p>
                </div>
                <div class="rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur-sm">
                  <p class="text-brand-100 text-[11px] font-medium">PDF Papers</p>
                  <p class="font-display mt-0.5 text-xl font-extrabold tabular-nums">
                    {formatCompactNumber(data.stats.resources)}
                  </p>
                </div>
                <div class="rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur-sm">
                  <p class="text-brand-100 text-[11px] font-medium">MCQ Tests</p>
                  <p class="font-display mt-0.5 text-xl font-extrabold tabular-nums">
                    {formatCompactNumber(data.stats.mcqTests)}
                  </p>
                </div>
              </div>

              <div
                class="flex items-center justify-between rounded-2xl border border-white/15 bg-slate-950/30 px-4 py-3 text-xs"
              >
                <span class="text-brand-100 font-medium">KaTeX Math + Instant Grading</span>
                <a
                  href="#taxonomy"
                  class="hover:text-brand-200 inline-flex items-center gap-1 font-bold text-white"
                >
                  <span>Browse</span>
                  <ArrowRightIcon class="size-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>

          <div
            class="animate-float absolute -top-5 -left-6 hidden items-center gap-3 rounded-2xl border border-slate-200/80 bg-white/95 px-4 py-3 shadow-xl backdrop-blur-md sm:flex
                dark:border-slate-700/80 dark:bg-slate-900/95"
          >
            <div
              class="bg-brand-100 text-brand-600 dark:bg-brand-900/60 dark:text-brand-400 flex size-10 shrink-0 items-center justify-center rounded-xl"
            >
              <FileTextIcon class="size-5" aria-hidden="true" />
            </div>
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">
                Direct PDF Library
              </p>
              <p class="font-display text-sm font-bold text-slate-900 dark:text-white">
                One-Click Downloads
              </p>
            </div>
          </div>

          <div
            class="animate-float-delayed absolute -right-4 -bottom-5 hidden items-center gap-3 rounded-2xl border border-slate-200/80 bg-white/95 px-4 py-3 shadow-xl backdrop-blur-md
                sm:flex dark:border-slate-700/80 dark:bg-slate-900/95"
          >
            <div
              class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-900/50 dark:text-emerald-400"
            >
              <TrophyIcon class="size-5" aria-hidden="true" />
            </div>
            <div>
              <p class="text-xs font-medium text-slate-500 dark:text-slate-400">Chapter Practice</p>
              <p class="font-display text-sm font-bold text-slate-900 dark:text-white">
                Instant <span class="text-emerald-600 dark:text-emerald-400">MCQ Explanations</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- ===================================================================== -->
<!-- 2. IMPACT & TRUST METRICS STRIP                                       -->
<!-- ===================================================================== -->
<section
  class="border-y border-slate-200/80 bg-white dark:border-slate-800/80 dark:bg-slate-900/50"
>
  <div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
    <div class="grid grid-cols-2 gap-6 sm:gap-8 lg:grid-cols-4">
      <div class="flex items-center gap-4">
        <div
          class="bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-400 flex size-12 shrink-0 items-center justify-center rounded-2xl"
        >
          <GraduationCapIcon class="size-6" aria-hidden="true" />
        </div>
        <div>
          <div
            class="font-display text-2xl font-extrabold text-slate-900 tabular-nums sm:text-3xl dark:text-white"
          >
            {data.stats.grades}
          </div>
          <p class="text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
            Classes Published
          </p>
        </div>
      </div>

      <div class="flex items-center gap-4">
        <div
          class="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400"
        >
          <FileDownIcon class="size-6" aria-hidden="true" />
        </div>
        <div>
          <div
            class="font-display text-2xl font-extrabold text-slate-900 tabular-nums sm:text-3xl dark:text-white"
          >
            {data.stats.resources}
          </div>
          <p class="text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
            Free Worksheets &amp; PDFs
          </p>
        </div>
      </div>

      <div class="flex items-center gap-4">
        <div
          class="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400"
        >
          <SquareCheckIcon class="size-6" aria-hidden="true" />
        </div>
        <div>
          <div
            class="font-display text-2xl font-extrabold text-slate-900 tabular-nums sm:text-3xl dark:text-white"
          >
            {statMcqDisplay}
          </div>
          <p class="text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
            {data.stats.mcqQuestions > 0 ? "Chapter-wise MCQs" : "MCQ Practice Tests"}
          </p>
        </div>
      </div>

      <div class="flex items-center gap-4">
        <div
          class="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-600 dark:bg-sky-900/30 dark:text-sky-400"
        >
          <SparklesIcon class="size-6" aria-hidden="true" />
        </div>
        <div>
          <div
            class="font-display text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white"
          >
            100%
          </div>
          <p class="text-xs font-medium text-slate-500 sm:text-sm dark:text-slate-400">
            Free &amp; Distraction-Light
          </p>
        </div>
      </div>
    </div>
  </div>
</section>

<!-- ===================================================================== -->
<!-- 3. INTERACTIVE TAXONOMY BROWSER — BROWSE BY BOARD & CLASS             -->
<!-- ===================================================================== -->
<section id="taxonomy" class="scroll-mt-16 py-16 sm:py-24">
  <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
    <div class="mb-10 flex flex-col justify-between gap-6 md:flex-row md:items-end">
      <div>
        <span class="text-brand-600 dark:text-brand-400 text-xs font-bold tracking-wider uppercase">
          Structured Taxonomy
        </span>
        <h2
          class="font-display mt-2 text-3xl font-extrabold text-slate-900 sm:text-4xl dark:text-white"
        >
          Browse by Board &amp; Class
        </h2>
        <p class="mt-2 max-w-xl text-slate-600 dark:text-slate-400">
          Select your board and class to jump straight into chapter-wise NCERT solutions,
          worksheets, and timed MCQ tests.
        </p>
      </div>

      {#if data.taxonomy.length > 0}
        <div
          class="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          role="tablist"
          aria-label="Select Education Board"
        >
          {#each data.taxonomy as board (board.id)}
            {@const selected = activeBoard?.id === board.id}
            <button
              type="button"
              role="tab"
              aria-selected={selected}
              onclick={() => selectBoard(board.slug)}
              class={`rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
                selected
                  ? "bg-brand-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              {board.shortName}
            </button>
          {/each}
        </div>
      {/if}
    </div>

    {#if !activeBoard}
      <div
        class="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900"
      >
        <p class="text-sm text-slate-600 dark:text-slate-400">
          Published boards and classes will appear here as soon as editorial content goes live.
        </p>
      </div>
    {:else}
      {#if activeBoard.grades.length > 0}
        <div class="mb-8 grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-12">
          {#each activeBoard.grades as grade (grade.id)}
            {@const isSelected = activeGrade?.id === grade.id}
            {@const isBoardClass = isBoardExamGrade(grade.slug, grade.shortName)}
            <button
              type="button"
              onclick={() => {
                selectedGradeSlug = grade.slug;
              }}
              class={`relative flex flex-col items-center justify-center rounded-2xl border px-2 py-3 text-center transition-all ${
                isSelected
                  ? "border-brand-600 bg-brand-600 shadow-glow scale-[1.02] text-white"
                  : "hover:border-brand-400 dark:hover:border-brand-600 border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              }`}
            >
              {#if isBoardClass}
                <span
                  class={`absolute -top-2 rounded-full px-1.5 py-0.5 text-[9px] font-bold tracking-wide uppercase ${
                    isSelected
                      ? "bg-amber-400 text-slate-950"
                      : "bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300"
                  }`}
                >
                  Board
                </span>
              {/if}
              <span
                class={`text-[10px] font-medium uppercase ${
                  isSelected ? "text-brand-100" : "text-slate-400"
                }`}
              >
                {grade.subjectCount} Subj
              </span>
              <span class="font-display mt-0.5 text-base leading-tight font-extrabold">
                {grade.shortName}
              </span>
            </button>
          {/each}
        </div>
      {/if}

      <div
        class="shadow-soft rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900"
      >
        <div
          class="mb-6 flex flex-col justify-between gap-4 border-b border-slate-100 pb-6 sm:flex-row sm:items-center dark:border-slate-800"
        >
          <div>
            <div class="flex flex-wrap items-center gap-2.5">
              <h3 class="font-display text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">
                {activeBoard.shortName}
                {activeGrade ? activeGrade.name : ""} Study Hub
              </h3>
              {#if activeGrade && isBoardExamGrade(activeGrade.slug, activeGrade.shortName)}
                <span
                  class="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
                >
                  Board Exam Class
                </span>
              {:else}
                <span
                  class="bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300 rounded-full px-2.5 py-0.5 text-xs font-semibold"
                >
                  Updated Syllabus
                </span>
              {/if}
            </div>
            <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Complete chapter-wise syllabus, NCERT solutions, sample papers, and MCQ tests.
            </p>
          </div>

          <a
            href={resolvePublicPath(activeGrade ? activeGrade.urlPath : activeBoard.urlPath)}
            class="text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300 inline-flex items-center gap-1.5 text-sm font-semibold"
          >
            <span>Open {activeGrade ? activeGrade.shortName : activeBoard.shortName} Hub</span>
            <ArrowUpRightIcon class="size-4" aria-hidden="true" />
          </a>
        </div>

        {#if !activeGrade || activeGrade.subjects.length === 0}
          <div
            class="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800/40
                dark:text-slate-400"
          >
            No published subjects are available in this class yet. Check back soon or
            <a
              href="#request-resource"
              class="text-brand-600 dark:text-brand-400 font-semibold hover:underline"
            >
              request a subject
            </a>.
          </div>
        {:else}
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {#each activeGrade.subjects as sub (sub.id)}
              {@const accentClass = SUBJECT_ACCENT_CLASSES[getSubjectAccentKey(sub.name)]}
              {@const iconKind = getSubjectIconKind(sub.name)}
              <div
                class="group hover:border-brand-300 hover:shadow-soft dark:hover:border-brand-700 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5 transition-all
                    hover:bg-white dark:border-slate-800 dark:bg-slate-800/40 dark:hover:bg-slate-800/80"
              >
                <div class="mb-4 flex items-center justify-between gap-2">
                  <a href={resolvePublicPath(sub.urlPath)} class="flex items-center gap-3">
                    <div
                      class={`flex size-10 items-center justify-center rounded-xl ${accentClass}`}
                    >
                      {#if iconKind === "atom"}
                        <AtomIcon class="size-5" aria-hidden="true" />
                      {:else if iconKind === "flask"}
                        <FlaskConicalIcon class="size-5" aria-hidden="true" />
                      {:else if iconKind === "sigma"}
                        <SigmaIcon class="size-5" aria-hidden="true" />
                      {:else if iconKind === "microscope"}
                        <MicroscopeIcon class="size-5" aria-hidden="true" />
                      {:else if iconKind === "globe"}
                        <GlobeIcon class="size-5" aria-hidden="true" />
                      {:else if iconKind === "cpu"}
                        <CpuIcon class="size-5" aria-hidden="true" />
                      {:else}
                        <BookOpenIcon class="size-5" aria-hidden="true" />
                      {/if}
                    </div>
                    <div>
                      <h4
                        class="font-display group-hover:text-brand-600 dark:group-hover:text-brand-400 font-bold text-slate-900 transition-colors dark:text-white"
                      >
                        {sub.name}
                      </h4>
                      <p class="text-xs text-slate-500 dark:text-slate-400">
                        {activeBoard.shortName} &bull; {activeGrade.shortName}
                      </p>
                    </div>
                  </a>
                  <ChevronRightIcon
                    class="group-hover:text-brand-600 size-4 text-slate-400 transition-all group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </div>

                <div class="grid grid-cols-2 gap-2 text-xs">
                  <a
                    href={resolvePublicPath(sub.urlPath)}
                    class="hover:border-brand-400 flex justify-between rounded-lg border border-slate-200/70 bg-white px-2.5 py-1.5 text-slate-600 transition-colors
                        dark:border-slate-700/70 dark:bg-slate-900 dark:text-slate-300"
                  >
                    <span>Guides</span>
                    <strong class="text-slate-900 tabular-nums dark:text-white">
                      {sub.ncertCount}
                    </strong>
                  </a>
                  <a
                    href={resolvePublicPath(sub.urlPath)}
                    class="hover:border-brand-400 flex justify-between rounded-lg border border-slate-200/70 bg-white px-2.5 py-1.5 text-slate-600 transition-colors
                        dark:border-slate-700/70 dark:bg-slate-900 dark:text-slate-300"
                  >
                    <span>Worksheets</span>
                    <strong class="text-slate-900 tabular-nums dark:text-white">
                      {sub.worksheetCount}
                    </strong>
                  </a>
                  <a
                    href={resolvePublicPath(sub.urlPath)}
                    class="hover:border-brand-400 flex justify-between rounded-lg border border-slate-200/70 bg-white px-2.5 py-1.5 text-slate-600 transition-colors
                        dark:border-slate-700/70 dark:bg-slate-900 dark:text-slate-300"
                  >
                    <span>Papers</span>
                    <strong class="text-slate-900 tabular-nums dark:text-white">
                      {sub.paperCount}
                    </strong>
                  </a>
                  <a
                    href={resolvePublicPath(sub.mcqIndexPath)}
                    class="flex justify-between rounded-lg border border-slate-200/70 bg-white px-2.5 py-1.5 text-slate-600 transition-colors hover:border-emerald-400
                        dark:border-slate-700/70 dark:bg-slate-900 dark:text-slate-300"
                  >
                    <span>MCQs</span>
                    <strong class="text-emerald-600 tabular-nums dark:text-emerald-400">
                      {sub.mcqCount}
                    </strong>
                  </a>
                </div>
              </div>
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  </div>
</section>

<!-- ===================================================================== -->
<!-- 4. FILTERABLE STUDY RESOURCE LIBRARY                                  -->
<!-- ===================================================================== -->
<section
  id="resources"
  class="scroll-mt-16 border-y border-slate-200/70 bg-white py-16 sm:py-24 dark:border-slate-800/70 dark:bg-slate-900/40"
>
  <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
    <div class="mx-auto mb-10 max-w-2xl text-center">
      <span class="text-brand-600 dark:text-brand-400 text-xs font-bold tracking-wider uppercase">
        Instant Study Library
      </span>
      <h2
        class="font-display mt-2 text-3xl font-extrabold text-slate-900 sm:text-4xl dark:text-white"
      >
        Download Clean, Verified Study Material
      </h2>
      <p class="mt-3 text-slate-600 dark:text-slate-400">
        No broken links or pop-up mazes. Read solved guides online or download crisp PDFs in one
        click.
      </p>
    </div>

    <div class="mb-10 flex flex-wrap items-center justify-center gap-2">
      {#each RESOURCE_TABS as tab (tab)}
        {@const active = activeLibraryFilter === tab}
        <button
          type="button"
          onclick={() => {
            activeLibraryFilter = tab;
          }}
          class={`rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
            active
              ? "bg-brand-600 text-white shadow-xs"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          }`}
        >
          {tab}
        </button>
      {/each}
    </div>

    {#if libraryItems.length === 0}
      <div
        class="rounded-3xl border border-dashed border-slate-300 bg-[#F8FAFC] p-10 text-center dark:border-slate-700 dark:bg-slate-900"
      >
        <p class="text-sm text-slate-600 dark:text-slate-400">
          No published items under <strong class="text-slate-900 dark:text-white">
            {activeLibraryFilter}
          </strong> yet.
        </p>
        <a
          href="#request-resource"
          class="text-brand-600 dark:text-brand-400 mt-3 inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"
        >
          <span>Request this material</span>
          <ArrowRightIcon class="size-4" aria-hidden="true" />
        </a>
      </div>
    {:else}
      <div class="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {#each libraryItems as item (item.key)}
          <article
            class="hover:border-brand-300 hover:shadow-soft dark:hover:border-brand-700 flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-[#F8FAFC] p-6
                transition-all hover:-translate-y-0.5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div>
              <div class="mb-3 flex items-center justify-between gap-2">
                <span
                  class="bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300 rounded-lg px-2.5 py-1 text-xs font-bold"
                >
                  {item.gradeName} &bull; {item.subjectName}
                </span>
                <span
                  class="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400"
                >
                  <BadgeCheckIcon class="size-3.5" aria-hidden="true" />
                  {item.kind === "pdf" ? "Free PDF" : item.categoryLabel}
                </span>
              </div>

              <h3
                class="font-display text-base leading-snug font-bold text-slate-900 sm:text-lg dark:text-white"
              >
                <a
                  href={resolvePublicPath(item.urlPath)}
                  class="hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                >
                  {item.title}
                </a>
              </h3>

              <div
                class="mt-3 flex flex-wrap items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400"
              >
                {#if item.kind === "pdf"}
                  {#if item.pageCount}
                    <span class="inline-flex items-center gap-1">
                      <FileTextIcon class="size-3.5" aria-hidden="true" />
                      {item.pageCount} pages
                    </span>
                    <span>&bull;</span>
                  {/if}
                  <span>{item.sizeLabel}</span>
                  <span>&bull;</span>
                  <span class="inline-flex items-center gap-1 tabular-nums">
                    <DownloadIcon class="size-3.5" aria-hidden="true" />
                    {item.downloadLabel}
                  </span>
                {:else if item.readingTimeMin}
                  <span class="inline-flex items-center gap-1">
                    <ClockIcon class="size-3.5" aria-hidden="true" />
                    {item.readingTimeMin} min read
                  </span>
                {/if}
              </div>
            </div>

            <div
              class="mt-6 flex items-center gap-2.5 border-t border-slate-200/70 pt-4 dark:border-slate-800"
            >
              <a
                href={resolvePublicPath(item.urlPath)}
                class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700
                    transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <BookOpenIcon class="size-3.5" aria-hidden="true" />
                <span>{item.kind === "pdf" ? "View Details" : "Read Full Guide"}</span>
              </a>

              {#if item.downloadUrl}
                <a
                  href={item.downloadUrl}
                  rel="external"
                  class="bg-brand-600 hover:bg-brand-700 inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-white
                      transition-colors"
                >
                  <DownloadIcon class="size-3.5" aria-hidden="true" />
                  <span>Download PDF</span>
                </a>
              {/if}
            </div>
          </article>
        {/each}
      </div>
    {/if}
  </div>
</section>

<!-- ===================================================================== -->
<!-- 5. INTERACTIVE LIVE MCQ PRACTICE SANDBOX                              -->
<!-- ===================================================================== -->
<section id="mcq-sandbox" class="scroll-mt-16 py-16 sm:py-24">
  <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
    <div class="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
      <div class="space-y-6 lg:col-span-5">
        <div
          class="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
        >
          <ZapIcon class="size-3.5" aria-hidden="true" />
          <span>Interactive MCQ Engine</span>
        </div>

        <h2
          class="font-display text-3xl leading-tight font-extrabold text-slate-900 sm:text-4xl dark:text-white"
        >
          Practice Chapter-wise MCQs with Instant Explanations
        </h2>

        <p class="leading-relaxed text-slate-600 dark:text-slate-400">
          Test your readiness before exam day. Our chapter-wise quiz engine delivers server-graded
          competency questions with step-by-step explanations.
        </p>

        <ul class="space-y-4 pt-2">
          <li class="flex items-start gap-3">
            <div
              class="bg-brand-100 text-brand-600 dark:bg-brand-900/50 dark:text-brand-400 mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl"
            >
              <CircleCheckIcon class="size-4" aria-hidden="true" />
            </div>
            <div>
              <h3 class="text-sm font-semibold text-slate-900 dark:text-white">
                Instant Validation &amp; Explanations
              </h3>
              <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Review exact answer keys and step-by-step solutions for every question.
              </p>
            </div>
          </li>

          <li class="flex items-start gap-3">
            <div
              class="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600 dark:bg-amber-900/40 dark:text-amber-400"
            >
              <TimerIcon class="size-4" aria-hidden="true" />
            </div>
            <div>
              <h3 class="text-sm font-semibold text-slate-900 dark:text-white">
                Timed Exam Simulation
              </h3>
              <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Practice with realistic chapter time limits and passing benchmarks.
              </p>
            </div>
          </li>

          <li class="flex items-start gap-3">
            <div
              class="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-400"
            >
              <ChartColumnIcon class="size-4" aria-hidden="true" />
            </div>
            <div>
              <h3 class="text-sm font-semibold text-slate-900 dark:text-white">
                KaTeX Formulas &amp; Score Breakdown
              </h3>
              <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Clean mathematical notation for Maths &amp; Science with accurate percentage
                scoring.
              </p>
            </div>
          </li>
        </ul>

        <div class="pt-2">
          <a
            href={resolvePublicPath("/search?type=mcq")}
            class="bg-brand-600 hover:bg-brand-700 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors"
          >
            <span>Browse Full MCQ Catalog</span>
            <ArrowRightIcon class="size-4" aria-hidden="true" />
          </a>
        </div>
      </div>

      <div class="lg:col-span-7">
        <div
          class="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
        >
          <div
            class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-slate-50 px-6 py-4 dark:border-slate-800 dark:bg-slate-800/60"
          >
            <div class="flex items-center gap-2.5">
              <span
                class="bg-brand-100 text-brand-700 dark:bg-brand-900/60 dark:text-brand-300 rounded-lg px-2.5 py-1 text-xs font-bold"
              >
                Sample Interactive Quiz
              </span>
              <span class="text-xs font-medium text-slate-500 dark:text-slate-400">
                {activeSandboxQuestion.subject}
              </span>
            </div>

            <div class="flex items-center gap-4">
              <span class="text-xs font-bold text-slate-700 tabular-nums dark:text-slate-300">
                Question {currentQuizIdx + 1} of {SANDBOX_QUESTIONS.length}
              </span>
              <div class="h-2 w-24 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                <div
                  class="bg-brand-600 h-full rounded-full transition-all duration-300"
                  style={`width: ${Math.round(((currentQuizIdx + 1) / SANDBOX_QUESTIONS.length) * 100)}%`}
                ></div>
              </div>
            </div>
          </div>

          {#if !quizCompleted}
            <div class="space-y-6 p-6 sm:p-8">
              <h3
                class="font-display text-lg leading-snug font-bold text-slate-900 sm:text-xl dark:text-white"
              >
                {activeSandboxQuestion.question}
              </h3>

              <div class="space-y-3">
                {#each activeSandboxQuestion.options as option, idx (idx)}
                  {@const isCorrectOption = idx === activeSandboxQuestion.correctIndex}
                  {@const isChosen = idx === selectedOptionIdx}
                  <button
                    type="button"
                    disabled={quizAnswered}
                    onclick={() => chooseSandboxOption(idx)}
                    class={`flex w-full items-center gap-3.5 rounded-2xl border-2 p-4 text-left transition-all ${
                      !quizAnswered
                        ? "hover:border-brand-500 dark:hover:border-brand-500 border-slate-200 bg-white dark:border-slate-700/80 dark:bg-slate-800/50"
                        : isCorrectOption
                          ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-900/20"
                          : isChosen
                            ? "border-rose-500 bg-rose-50/70 dark:bg-rose-900/20"
                            : "border-slate-200 bg-white opacity-60 dark:border-slate-800 dark:bg-slate-900"
                    }`}
                  >
                    <span
                      class={`flex size-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                        quizAnswered && isCorrectOption
                          ? "bg-emerald-500 text-white"
                          : quizAnswered && isChosen && !isCorrectOption
                            ? "bg-rose-500 text-white"
                            : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {quizLetters[idx]}
                    </span>
                    <span class="flex-1 text-sm font-medium text-slate-800 dark:text-slate-100">
                      {option}
                    </span>
                    {#if quizAnswered && isCorrectOption}
                      <CircleCheckIcon
                        class="size-5 shrink-0 text-emerald-500"
                        aria-hidden="true"
                      />
                    {:else if quizAnswered && isChosen && !isCorrectOption}
                      <CircleXIcon class="size-5 shrink-0 text-rose-500" aria-hidden="true" />
                    {/if}
                  </button>
                {/each}
              </div>

              {#if quizAnswered}
                {@const answeredCorrectly =
                  selectedOptionIdx === activeSandboxQuestion.correctIndex}
                <div
                  class={`rounded-2xl border p-4 text-sm ${
                    answeredCorrectly
                      ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-800 dark:bg-emerald-950/30"
                      : "border-rose-200 bg-rose-50/60 dark:border-rose-800 dark:bg-rose-950/30"
                  }`}
                >
                  <div class="flex items-start gap-3">
                    <InfoIcon
                      class={`mt-0.5 size-5 shrink-0 ${
                        answeredCorrectly ? "text-emerald-600" : "text-rose-600"
                      }`}
                      aria-hidden="true"
                    />
                    <div>
                      <p
                        class={`mb-1 font-bold ${
                          answeredCorrectly
                            ? "text-emerald-700 dark:text-emerald-300"
                            : "text-rose-700 dark:text-rose-300"
                        }`}
                      >
                        {answeredCorrectly
                          ? "Spot on! Correct Answer"
                          : "Not quite right — review solution:"}
                      </p>
                      <p class="leading-relaxed text-slate-600 dark:text-slate-300">
                        {activeSandboxQuestion.explanation}
                      </p>
                    </div>
                  </div>
                </div>
              {/if}

              <div class="flex items-center justify-between pt-2">
                <span class="text-xs text-slate-400 dark:text-slate-500">
                  Select an option to check your answer
                </span>
                <button
                  type="button"
                  disabled={!quizAnswered}
                  onclick={nextSandboxQuestion}
                  class="bg-brand-600 hover:bg-brand-700 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-all
                      disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span>
                    {currentQuizIdx === SANDBOX_QUESTIONS.length - 1
                      ? "Finish & View Score"
                      : "Next Question"}
                  </span>
                  <ArrowRightIcon class="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          {:else}
            <div class="space-y-5 p-8 text-center sm:p-10">
              <div
                class="mx-auto flex size-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-400"
              >
                <AwardIcon class="size-9" aria-hidden="true" />
              </div>
              <div>
                <h3 class="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
                  Quiz Completed!
                </h3>
                <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  {quizScore === SANDBOX_QUESTIONS.length
                    ? "Outstanding work — 100% accuracy on this chapter sprint."
                    : "Great effort! Open our full chapter-wise tests for deeper practice."}
                </p>
              </div>
              <div
                class="inline-flex items-baseline gap-1 rounded-2xl border border-slate-200 bg-slate-50 px-6 py-3 dark:border-slate-700 dark:bg-slate-800"
              >
                <span
                  class="font-display text-brand-600 dark:text-brand-400 text-4xl font-extrabold tabular-nums"
                >
                  {quizScore}
                </span>
                <span class="text-lg font-bold text-slate-400">/ {SANDBOX_QUESTIONS.length}</span>
              </div>
              <div class="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onclick={resetSandboxQuiz}
                  class="bg-brand-600 hover:bg-brand-700 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-colors"
                >
                  <RotateCcwIcon class="size-4" aria-hidden="true" />
                  <span>Retry Sample</span>
                </button>
                <a
                  href={resolvePublicPath("/search?type=mcq")}
                  class="inline-flex items-center gap-2 rounded-xl bg-slate-100 px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-200 dark:bg-slate-800
                      dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <span>Take Real Chapter Tests</span>
                </a>
              </div>
            </div>
          {/if}
        </div>
      </div>
    </div>

    {#if data.latestMcqTests.length > 0}
      <div class="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {#each data.latestMcqTests as test (test.id)}
          <article
            class="hover:border-brand-300 dark:hover:border-brand-700 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-colors
                dark:border-slate-800 dark:bg-slate-900"
          >
            <div>
              <div class="flex flex-wrap items-center gap-2 text-xs">
                <span
                  class="bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300 rounded-md px-2 py-0.5 font-semibold capitalize"
                >
                  {test.difficulty}
                </span>
                <span class="text-slate-500 dark:text-slate-400">
                  {test.boardName} &bull; {test.gradeName} &bull; {test.subjectName}
                </span>
              </div>
              <h3 class="mt-3 text-base leading-snug font-bold text-slate-900 dark:text-white">
                <a
                  href={resolvePublicPath(test.urlPath)}
                  class="hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                >
                  {test.title}
                </a>
              </h3>
              {#if test.description}
                <p class="mt-2 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                  {test.description}
                </p>
              {/if}
            </div>

            <div
              class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400"
            >
              <span class="tabular-nums">
                {test.questionCount} Qs
                {#if test.timeLimitMinutes}
                  &bull; {test.timeLimitMinutes} min
                {/if}
              </span>
              <a
                href={resolvePublicPath(test.urlPath)}
                class="text-brand-600 hover:text-brand-700 dark:text-brand-400 inline-flex items-center gap-1 font-semibold"
              >
                <HelpCircleIcon class="size-3.5" aria-hidden="true" />
                <span>Start Test</span>
              </a>
            </div>
          </article>
        {/each}
      </div>
    {/if}
  </div>
</section>

<!-- ===================================================================== -->
<!-- 6. EDITORIAL ARTICLES & STUDY GUIDES                                  -->
<!-- ===================================================================== -->
{#if data.latestArticles.length > 0}
  <section
    id="articles"
    class="scroll-mt-16 border-y border-slate-200/70 bg-white py-16 sm:py-24 dark:border-slate-800/70 dark:bg-slate-900/40"
  >
    <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div class="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span
            class="text-brand-600 dark:text-brand-400 text-xs font-bold tracking-wider uppercase"
          >
            Study Guides &amp; Solutions
          </span>
          <h2
            class="font-display mt-2 text-3xl font-extrabold text-slate-900 sm:text-4xl dark:text-white"
          >
            Latest NCERT Solutions &amp; Notes
          </h2>
        </div>
        <a
          href={resolvePublicPath("/search?type=article")}
          class="text-brand-600 hover:text-brand-700 dark:text-brand-400 inline-flex items-center gap-1.5 text-sm font-semibold"
        >
          <span>View all study guides</span>
          <ArrowRightIcon class="size-4" aria-hidden="true" />
        </a>
      </div>

      <div class="grid grid-cols-1 gap-7 md:grid-cols-3">
        {#each data.latestArticles as art (art.id)}
          <article
            class="group hover:border-brand-300 hover:shadow-soft dark:hover:border-brand-700 flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-[#F8FAFC]
                transition-all dark:border-slate-800 dark:bg-slate-900"
          >
            {#if art.coverImageUrl}
              <div class="relative h-48 overflow-hidden bg-slate-200 dark:bg-slate-800">
                <img
                  src={art.coverImageUrl}
                  alt={art.title}
                  loading="lazy"
                  class="size-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <span
                  class="absolute top-3.5 left-3.5 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-slate-800 shadow-xs backdrop-blur-md dark:bg-slate-900/90
                      dark:text-slate-100"
                >
                  {formatContentCategory(art.articleType)}
                </span>
              </div>
            {:else}
              <div
                class="from-brand-50 dark:from-brand-950/60 flex items-center justify-between border-b border-slate-200/70 bg-gradient-to-r to-indigo-50 px-6 py-4 dark:border-slate-800
                    dark:to-slate-900"
              >
                <span
                  class="text-brand-700 dark:text-brand-300 rounded-full bg-white px-3 py-1 text-[11px] font-bold shadow-xs dark:bg-slate-800"
                >
                  {formatContentCategory(art.articleType)}
                </span>
                <span class="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {art.boardName} &bull; {art.gradeName}
                </span>
              </div>
            {/if}

            <div class="flex flex-1 flex-col justify-between p-6">
              <div>
                <div
                  class="mb-2.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400"
                >
                  <span>{art.subjectName}</span>
                  <span>&bull;</span>
                  <span class="inline-flex items-center gap-1">
                    <ClockIcon class="size-3.5" aria-hidden="true" />
                    {art.readingTimeMin} min read
                  </span>
                </div>

                <h3
                  class="font-display group-hover:text-brand-600 dark:group-hover:text-brand-400 text-lg leading-snug font-bold text-slate-900 transition-colors dark:text-white"
                >
                  <a href={resolvePublicPath(art.urlPath)}>{art.title}</a>
                </h3>

                {#if art.summary}
                  <p
                    class="mt-2.5 line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400"
                  >
                    {art.summary}
                  </p>
                {/if}
              </div>

              <div class="mt-5 border-t border-slate-200/70 pt-4 dark:border-slate-800">
                <a
                  href={resolvePublicPath(art.urlPath)}
                  class="text-brand-600 dark:text-brand-400 inline-flex items-center gap-1.5 text-xs font-bold"
                >
                  <span>Read Full Guide</span>
                  <ArrowRightIcon
                    class="size-3.5 transition-transform group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </a>
              </div>
            </div>
          </article>
        {/each}
      </div>
    </div>
  </section>
{/if}

<!-- ===================================================================== -->
<!-- 7. BENTO FEATURE GRID                                                 -->
<!-- ===================================================================== -->
<section class="py-16 sm:py-24">
  <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
    <div class="mx-auto mb-12 max-w-2xl text-center">
      <span class="text-brand-600 dark:text-brand-400 text-xs font-bold tracking-wider uppercase">
        Built for Focus
      </span>
      <h2
        class="font-display mt-2 text-3xl font-extrabold text-slate-900 sm:text-4xl dark:text-white"
      >
        Why Students &amp; Teachers Choose {data.siteName}
      </h2>
    </div>

    <div class="grid grid-cols-1 gap-6 md:grid-cols-12">
      <div
        class="shadow-soft flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-7 transition-transform duration-300 hover:-translate-y-1 sm:p-8 md:col-span-7
            dark:border-slate-800 dark:bg-slate-900"
      >
        <div>
          <div
            class="bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-400 mb-5 flex size-11 items-center justify-center rounded-2xl"
          >
            <FolderTreeIcon class="size-5" aria-hidden="true" />
          </div>
          <h3 class="font-display text-xl font-bold text-slate-900 dark:text-white">
            Structured Taxonomy — Zero Hunting
          </h3>
          <p class="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Every resource is mapped cleanly by Board &rarr; Class &rarr; Subject &rarr; Chapter.
            Reach the exact worksheet or NCERT solution you need in 2 clicks.
          </p>
        </div>

        <div class="mt-6 flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span
            class="rounded-lg bg-slate-100 px-3 py-1 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
          >
            Board
          </span>
          <span class="text-slate-300 dark:text-slate-600">&rarr;</span>
          <span
            class="rounded-lg bg-slate-100 px-3 py-1 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
          >
            Class
          </span>
          <span class="text-slate-300 dark:text-slate-600">&rarr;</span>
          <span
            class="rounded-lg bg-slate-100 px-3 py-1 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
          >
            Subject
          </span>
          <span class="text-slate-300 dark:text-slate-600">&rarr;</span>
          <span
            class="bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300 rounded-lg px-3 py-1"
          >
            Chapter Guide
          </span>
        </div>
      </div>

      <div
        class="to-brand-950 shadow-soft relative flex min-h-[240px] flex-col justify-between overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900
            via-slate-900 p-7 text-white sm:p-8 md:col-span-5"
      >
        <span class="text-xs font-bold tracking-wider text-emerald-400 uppercase">
          Distraction-Free Study Mode
        </span>
        <div class="mt-4">
          <h3 class="font-display text-xl font-bold text-white">Built for Late-Night Revisions</h3>
          <p class="mt-2 text-sm leading-relaxed text-slate-300">
            Clean typography, instant dark mode toggle, crisp KaTeX equations, and zero intrusive ad
            pop-ups so students stay in flow.
          </p>
        </div>
      </div>

      <div
        class="shadow-soft rounded-3xl border border-slate-200 bg-white p-7 transition-transform duration-300 hover:-translate-y-1 sm:p-8 md:col-span-6 dark:border-slate-800
            dark:bg-slate-900"
      >
        <div
          class="mb-5 flex size-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400"
        >
          <FileCheckIcon class="size-5" aria-hidden="true" />
        </div>
        <h3 class="font-display text-xl font-bold text-slate-900 dark:text-white">
          Instant Clean PDFs
        </h3>
        <p class="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Printable worksheets, sample papers, and NCERT books formatted for crisp A4 printing and
          tablet reading — with direct one-click downloads.
        </p>
      </div>

      <div
        class="shadow-soft rounded-3xl border border-slate-200 bg-white p-7 transition-transform duration-300 hover:-translate-y-1 sm:p-8 md:col-span-6 dark:border-slate-800
            dark:bg-slate-900"
      >
        <div
          class="mb-5 flex size-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400"
        >
          <TargetIcon class="size-5" aria-hidden="true" />
        </div>
        <h3 class="font-display text-xl font-bold text-slate-900 dark:text-white">
          Exam-Pattern MCQs
        </h3>
        <p class="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Assertion-reason, case-study, and conceptual MCQs with server-verified grading and
          step-by-step explanations.
        </p>
      </div>
    </div>
  </div>
</section>

<!-- ===================================================================== -->
<!-- 8. STUDENT INQUIRY / REQUEST A MISSING PAPER FORM                     -->
<!-- ===================================================================== -->
<section
  id="request-resource"
  class="bg-brand-600 dark:bg-brand-950 relative scroll-mt-16 overflow-hidden py-16 sm:py-24"
>
  <div
    class="pointer-events-none absolute top-0 right-0 size-96 translate-x-1/3 -translate-y-1/2 rounded-full bg-white/10 blur-3xl"
  ></div>

  <div class="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
    <div
      class="grid grid-cols-1 overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-2xl lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900"
    >
      <div
        class="flex flex-col justify-between border-b border-slate-200/80 bg-slate-50 p-8 sm:p-10 lg:col-span-5 lg:border-r lg:border-b-0 dark:border-slate-800 dark:bg-slate-800/60"
      >
        <div>
          <span
            class="bg-brand-100 text-brand-700 dark:bg-brand-900/60 dark:text-brand-300 mb-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
          >
            <InboxIcon class="size-3.5" aria-hidden="true" />
            <span>Student Resource Desk</span>
          </span>
          <h2
            class="font-display text-2xl leading-tight font-extrabold text-slate-900 sm:text-3xl dark:text-white"
          >
            Can’t find a chapter worksheet or paper?
          </h2>
          <p class="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Tell us what you need. Our academic team reviews student and parent requests daily and
            prioritizes missing PDFs and chapter solutions.
          </p>
        </div>

        <div class="mt-8 space-y-3 text-xs text-slate-500 dark:text-slate-400">
          <div class="flex items-center gap-2.5">
            <CircleCheckIcon class="size-4 shrink-0 text-emerald-500" aria-hidden="true" />
            <span>100% free — no account required to request</span>
          </div>
          <div class="flex items-center gap-2.5">
            <CircleCheckIcon class="size-4 shrink-0 text-emerald-500" aria-hidden="true" />
            <span>Logged directly in our editorial inbox</span>
          </div>
        </div>
      </div>

      <div class="p-8 sm:p-10 lg:col-span-7">
        {#if showRequestSuccessPanel}
          <div class="space-y-4 py-8 text-center">
            <div
              class="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-400"
            >
              <CircleCheckIcon class="size-8" aria-hidden="true" />
            </div>
            <h3 class="font-display text-xl font-bold text-slate-900 dark:text-white">
              Request Received!
            </h3>
            <p class="mx-auto max-w-sm text-sm text-slate-600 dark:text-slate-400">
              Thank you! Your request has been logged in our editorial inbox.
            </p>
            <button
              type="button"
              onclick={() => {
                showFormAgain = true;
              }}
              class="text-brand-600 dark:text-brand-400 inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"
            >
              Submit another request
            </button>
          </div>
        {:else}
          <form
            method="POST"
            action="?/requestResource"
            use:enhance={() => {
              isSubmittingRequest = true;
              showFormAgain = false;
              return async ({ update }) => {
                await update();
                isSubmittingRequest = false;
              };
            }}
            class="space-y-4"
          >
            <div class="sr-only" aria-hidden="true">
              <label for="req-website">Website</label>
              <input id="req-website" name="website" type="text" tabindex="-1" autocomplete="off" />
            </div>

            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  for="req-name"
                  class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Your Name *
                </label>
                <input
                  id="req-name"
                  name="name"
                  type="text"
                  required
                  value={preservedValues?.name ?? ""}
                  placeholder="e.g., Aarav Sharma"
                  class="focus:ring-brand-600 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:ring-2 focus:outline-none
                      dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label
                  for="req-email"
                  class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Email Address *
                </label>
                <input
                  id="req-email"
                  name="email"
                  type="email"
                  required
                  value={preservedValues?.email ?? ""}
                  placeholder="student@example.com"
                  class="focus:ring-brand-600 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:ring-2 focus:outline-none
                      dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  for="req-grade"
                  class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Class *
                </label>
                <select
                  id="req-grade"
                  name="gradeLabel"
                  required
                  value={preservedValues?.gradeLabel ?? ""}
                  class="focus:ring-brand-600 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:ring-2 focus:outline-none
                      dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">Select Class</option>
                  {#each gradeOptions as opt (opt)}
                    <option value={opt}>{opt}</option>
                  {/each}
                </select>
              </div>

              <div>
                <label
                  for="req-topic"
                  class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Subject / Topic *
                </label>
                <input
                  id="req-topic"
                  name="topic"
                  type="text"
                  required
                  value={preservedValues?.topic ?? ""}
                  placeholder="e.g., Physics Ch 4 Worksheet"
                  class="focus:ring-brand-600 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:ring-2 focus:outline-none
                      dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label
                for="req-details"
                class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Additional Details *
              </label>
              <textarea
                id="req-details"
                name="details"
                rows="3"
                required
                minlength="10"
                value={preservedValues?.details ?? ""}
                placeholder="Mention board, exam year, or specific chapter questions..."
                class="focus:ring-brand-600 w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:ring-2 focus:outline-none
                    dark:border-slate-700 dark:bg-slate-800 dark:text-white"></textarea>
            </div>

            {#if requestError}
              <p role="alert" class="text-xs font-medium text-rose-600 dark:text-rose-400">
                {requestError}
              </p>
            {/if}

            <button
              type="submit"
              disabled={isSubmittingRequest}
              class="bg-brand-600 hover:bg-brand-700 hover:shadow-glow inline-flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white
                  shadow-xs transition-all disabled:opacity-60 sm:w-auto"
            >
              <span>{isSubmittingRequest ? "Submitting..." : "Submit Resource Request"}</span>
              <SendIcon class="size-4" aria-hidden="true" />
            </button>
          </form>
        {/if}
      </div>
    </div>
  </div>
</section>
