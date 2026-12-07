<script lang="ts">
  import "../public.css";
  import ArrowRightIcon from "@lucide/svelte/icons/arrow-right";
  import BookOpenCheckIcon from "@lucide/svelte/icons/book-open-check";
  import MenuIcon from "@lucide/svelte/icons/menu";
  import MoonIcon from "@lucide/svelte/icons/moon";
  import SearchIcon from "@lucide/svelte/icons/search";
  import SunIcon from "@lucide/svelte/icons/sun";
  import XIcon from "@lucide/svelte/icons/x";
  import { goto } from "$app/navigation";
  import { onMount } from "svelte";
  import { resolvePublicPath } from "#lib/utils/paths.ts";
  import type { LayoutProps } from "./$types";

  let { data, children }: LayoutProps = $props();

  let mobileMenuOpen = $state(false);
  let isDark = $state(false);

  const THEME_STORAGE_KEY = "studyhub-theme";

  function applyTheme(dark: boolean) {
    isDark = dark;
    document.documentElement.classList.toggle("dark", dark);
  }

  function toggleTheme() {
    const next = !isDark;
    applyTheme(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next ? "dark" : "light");
    } catch {
      // Ignore storage access failures in private browsing contexts
    }
  }

  onMount(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "dark") {
        applyTheme(true);
      } else if (saved === "light") {
        applyTheme(false);
      } else {
        applyTheme(window.matchMedia("(prefers-color-scheme: dark)").matches);
      }
    } catch {
      applyTheme(false);
    }
  });

  function focusSearchInput() {
    const heroSearch = document.getElementById("hero-search-q");
    if (heroSearch instanceof HTMLInputElement) {
      heroSearch.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => heroSearch.focus(), 200);
      return;
    }
    void goto(resolvePublicPath("/search"));
  }

  function handleGlobalKeydown(event: KeyboardEvent) {
    if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      (active.tagName === "INPUT" ||
        active.tagName === "TEXTAREA" ||
        active.tagName === "SELECT" ||
        active.isContentEditable)
    ) {
      return;
    }
    event.preventDefault();
    focusSearchInput();
  }
</script>

<svelte:window onkeydown={handleGlobalKeydown} />

<div
  class="flex min-h-screen flex-col bg-[#F8FAFC] text-slate-900 transition-colors duration-300 dark:bg-slate-950 dark:text-slate-100"
>
  <header
    class="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/85 backdrop-blur-md transition-colors duration-300 dark:border-slate-800/80 dark:bg-slate-950/85"
  >
    <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div class="flex h-16 items-center justify-between gap-4">
        <a
          href={resolvePublicPath("/")}
          class="group focus-visible:ring-brand-600 -ml-1 flex items-center gap-2.5 rounded-xl p-1 focus:outline-none focus-visible:ring-2"
          onclick={() => {
            mobileMenuOpen = false;
          }}
        >
          <span
            class="bg-brand-600 group-hover:bg-brand-700 flex size-9 items-center justify-center rounded-xl text-white shadow-xs transition-colors"
          >
            <BookOpenCheckIcon class="size-5" aria-hidden="true" />
          </span>
          <span class="flex flex-col">
            <span
              class="font-display text-lg leading-none font-extrabold tracking-tight text-slate-900 dark:text-white"
            >
              {data.siteName}
            </span>
            <span
              class="mt-0.5 text-[10px] font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400"
            >
              Classes 1–12
            </span>
          </span>
        </a>

        <nav aria-label="Primary Navigation" class="hidden items-center gap-1 lg:flex">
          <a
            href={resolvePublicPath("/#taxonomy")}
            class="hover:text-brand-600 dark:hover:text-brand-400 rounded-lg px-3.5 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100/70 dark:text-slate-300
                dark:hover:bg-slate-800/60"
          >
            Classes
          </a>
          <a
            href={resolvePublicPath("/search?type=resource")}
            class="hover:text-brand-600 dark:hover:text-brand-400 rounded-lg px-3.5 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100/70 dark:text-slate-300
                dark:hover:bg-slate-800/60"
          >
            Study Material
          </a>
          <a
            href={resolvePublicPath("/search?type=mcq")}
            class="hover:text-brand-600 dark:hover:text-brand-400 rounded-lg px-3.5 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100/70 dark:text-slate-300
                dark:hover:bg-slate-800/60"
          >
            MCQ Tests
          </a>
          <a
            href={resolvePublicPath("/search?type=article")}
            class="hover:text-brand-600 dark:hover:text-brand-400 rounded-lg px-3.5 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100/70 dark:text-slate-300
                dark:hover:bg-slate-800/60"
          >
            Articles
          </a>
          <a
            href={resolvePublicPath("/#request-resource")}
            class="hover:text-brand-600 dark:hover:text-brand-400 rounded-lg px-3.5 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100/70 dark:text-slate-300
                dark:hover:bg-slate-800/60"
          >
            Request Resource
          </a>
        </nav>

        <div class="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onclick={focusSearchInput}
            class="hover:border-brand-300 dark:hover:border-brand-700 hidden items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-medium
                text-slate-500 transition-colors sm:inline-flex dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
            title="Quick Search (Press /)"
          >
            <SearchIcon class="size-3.5" aria-hidden="true" />
            <span>Search</span>
            <kbd
              class="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
            >
              /
            </kbd>
          </button>

          <button
            type="button"
            onclick={toggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            aria-pressed={isDark}
            class="focus-visible:ring-brand-600 rounded-xl p-2.5 text-slate-600 transition-colors hover:bg-slate-100 focus:outline-none focus-visible:ring-2 dark:text-slate-300
                dark:hover:bg-slate-800"
          >
            {#if isDark}
              <SunIcon class="size-4 text-amber-400" aria-hidden="true" />
            {:else}
              <MoonIcon class="size-4" aria-hidden="true" />
            {/if}
          </button>

          <a
            href={resolvePublicPath("/#taxonomy")}
            class="bg-brand-600 hover:bg-brand-700 hover:shadow-glow hidden items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-xs transition-all
                sm:inline-flex"
          >
            <span>Start Learning Free</span>
            <ArrowRightIcon class="size-4" aria-hidden="true" />
          </a>

          <button
            type="button"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
            onclick={() => {
              mobileMenuOpen = !mobileMenuOpen;
            }}
            class="rounded-xl p-2.5 text-slate-600 transition-colors hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {#if mobileMenuOpen}
              <XIcon class="size-5" aria-hidden="true" />
            {:else}
              <MenuIcon class="size-5" aria-hidden="true" />
            {/if}
          </button>
        </div>
      </div>
    </div>

    {#if mobileMenuOpen}
      <div
        id="mobile-navigation"
        class="border-t border-slate-200 bg-white px-4 pt-3 pb-5 shadow-lg lg:hidden dark:border-slate-800 dark:bg-slate-950"
      >
        <form
          method="GET"
          action={resolvePublicPath("/search")}
          class="mb-3 flex items-center gap-2 sm:hidden"
        >
          <input
            name="q"
            type="search"
            placeholder="Search notes, PDFs, MCQs..."
            class="focus:border-brand-600 h-10 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none
                dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          <button
            type="submit"
            class="bg-brand-600 hover:bg-brand-700 inline-flex h-10 items-center justify-center rounded-xl px-3.5 text-sm font-semibold text-white"
          >
            Search
          </button>
        </form>

        <nav aria-label="Mobile Navigation" class="space-y-1">
          {#each data.boards as board (board.id)}
            <a
              href={resolvePublicPath(`/${board.slug}`)}
              onclick={() => {
                mobileMenuOpen = false;
              }}
              class="block rounded-xl px-3.5 py-2.5 text-base font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900"
            >
              {board.name}
            </a>
          {/each}
          <a
            href={resolvePublicPath("/search?type=resource")}
            onclick={() => {
              mobileMenuOpen = false;
            }}
            class="block rounded-xl px-3.5 py-2.5 text-base font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900"
          >
            Study Material
          </a>
          <a
            href={resolvePublicPath("/search?type=mcq")}
            onclick={() => {
              mobileMenuOpen = false;
            }}
            class="block rounded-xl px-3.5 py-2.5 text-base font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900"
          >
            MCQ Practice Tests
          </a>
          <a
            href={resolvePublicPath("/search?type=article")}
            onclick={() => {
              mobileMenuOpen = false;
            }}
            class="block rounded-xl px-3.5 py-2.5 text-base font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900"
          >
            Exam Guides &amp; Articles
          </a>
          <a
            href={resolvePublicPath("/#request-resource")}
            onclick={() => {
              mobileMenuOpen = false;
            }}
            class="block rounded-xl px-3.5 py-2.5 text-base font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-900"
          >
            Request a Resource
          </a>
          <div class="mt-3 border-t border-slate-200 pt-3 dark:border-slate-800">
            <a
              href={resolvePublicPath("/#taxonomy")}
              onclick={() => {
                mobileMenuOpen = false;
              }}
              class="bg-brand-600 hover:bg-brand-700 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white"
            >
              <span>Start Learning Free</span>
              <ArrowRightIcon class="size-4" aria-hidden="true" />
            </a>
          </div>
        </nav>
      </div>
    {/if}
  </header>

  <main class="flex-1">
    {@render children()}
  </main>

  <footer class="border-t border-slate-800 bg-slate-900 pt-16 pb-10 text-slate-300">
    <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div
        class="grid grid-cols-1 gap-10 border-b border-slate-800 pb-12 md:grid-cols-2 lg:grid-cols-12"
      >
        <div class="space-y-4 lg:col-span-4">
          <a href={resolvePublicPath("/")} class="flex items-center gap-2.5">
            <span
              class="bg-brand-600 flex size-9 items-center justify-center rounded-xl text-white"
            >
              <BookOpenCheckIcon class="size-5" aria-hidden="true" />
            </span>
            <span class="font-display text-xl font-extrabold text-white">{data.siteName}</span>
          </a>
          <p class="text-sm leading-relaxed text-slate-400">
            A modern, distraction-free learning portal for school students. Free NCERT solutions,
            sample papers, printable worksheets, and interactive MCQ tests with zero login friction.
          </p>
        </div>

        <div class="lg:col-span-3">
          <h2 class="font-display mb-4 text-sm font-bold text-white">
            {data.quickGrades.length > 0 ? "Quick Class Links" : "Education Boards"}
          </h2>
          {#if data.quickGrades.length > 0}
            <div class="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              {#each data.quickGrades as grade (grade.id)}
                <a
                  href={resolvePublicPath(grade.urlPath)}
                  class="transition-colors hover:text-white"
                >
                  {grade.shortName}
                </a>
              {/each}
            </div>
          {:else if data.boards.length > 0}
            <ul class="space-y-2.5 text-sm">
              {#each data.boards.slice(0, 6) as board (board.id)}
                <li>
                  <a
                    href={resolvePublicPath(`/${board.slug}`)}
                    class="transition-colors hover:text-white"
                  >
                    {board.name}
                  </a>
                </li>
              {/each}
            </ul>
          {:else}
            <p class="text-sm text-slate-500">Classes coming soon</p>
          {/if}
        </div>

        <div class="lg:col-span-3">
          <h2 class="font-display mb-4 text-sm font-bold text-white">Study Resources</h2>
          <ul class="space-y-2.5 text-sm">
            <li>
              <a
                href={resolvePublicPath("/search?type=article")}
                class="transition-colors hover:text-white"
              >
                NCERT Solutions &amp; Notes
              </a>
            </li>
            <li>
              <a
                href={resolvePublicPath("/search?type=resource")}
                class="transition-colors hover:text-white"
              >
                Sample Papers &amp; Worksheets
              </a>
            </li>
            <li>
              <a
                href={resolvePublicPath("/search?type=mcq")}
                class="transition-colors hover:text-white"
              >
                Chapter-wise MCQ Tests
              </a>
            </li>
            <li>
              <a
                href={resolvePublicPath("/search?type=subject")}
                class="transition-colors hover:text-white"
              >
                Browse All Subjects
              </a>
            </li>
            <li>
              <a href={resolvePublicPath("/search")} class="transition-colors hover:text-white">
                Search Full Catalog
              </a>
            </li>
          </ul>
        </div>

        <div class="lg:col-span-2">
          <h2 class="font-display mb-4 text-sm font-bold text-white">Portal</h2>
          <ul class="space-y-2.5 text-sm">
            <li>
              <a href={resolvePublicPath("/about")} class="transition-colors hover:text-white">
                About {data.siteName}
              </a>
            </li>
            <li>
              <a href={resolvePublicPath("/contact")} class="transition-colors hover:text-white">
                Contact &amp; Support
              </a>
            </li>
            <li>
              <a
                href={resolvePublicPath("/privacy-policy")}
                class="transition-colors hover:text-white"
              >
                Privacy Policy
              </a>
            </li>
            <li>
              <a href={resolvePublicPath("/terms")} class="transition-colors hover:text-white">
                Terms of Use
              </a>
            </li>
            <li>
              <a href={resolvePublicPath("/disclaimer")} class="transition-colors hover:text-white">
                Disclaimer
              </a>
            </li>
            <li>
              <a href="/sitemap.xml" rel="external" class="transition-colors hover:text-white">
                XML Sitemap
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div
        class="flex flex-col items-center justify-between gap-4 pt-8 text-xs text-slate-500 sm:flex-row"
      >
        <p>&copy; {data.currentYear} {data.siteName}. Free educational study resources.</p>
        <p>100% Free Academic Resources &bull; Built for fast exam revision</p>
      </div>
    </div>
  </footer>
</div>
