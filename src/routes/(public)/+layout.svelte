<script lang="ts">
  import "../public.css";
  import GraduationCapIcon from "@lucide/svelte/icons/graduation-cap";
  import MenuIcon from "@lucide/svelte/icons/menu";
  import SearchIcon from "@lucide/svelte/icons/search";
  import XIcon from "@lucide/svelte/icons/x";
  import { resolvePublicPath } from "#lib/utils/paths.ts";
  import type { LayoutProps } from "./$types";

  let { data, children }: LayoutProps = $props();

  let mobileMenuOpen = $state(false);
  const navBoards = $derived(data.boards.slice(0, 5));
</script>

<div class="flex min-h-screen flex-col bg-white text-slate-900">
  <header class="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
    <div
      class="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8"
    >
      <div class="flex items-center gap-6">
        <a
          href={resolvePublicPath("/")}
          class="flex items-center gap-2.5 text-slate-900 transition-opacity hover:opacity-90"
          onclick={() => {
            mobileMenuOpen = false;
          }}
        >
          <span
            class="flex size-9 items-center justify-center rounded-lg bg-emerald-700 text-white shadow-xs"
          >
            <GraduationCapIcon class="size-5" aria-hidden="true" />
          </span>
          <span class="text-lg font-bold tracking-tight">{data.siteName}</span>
        </a>

        <nav aria-label="Primary" class="hidden items-center gap-1 md:flex">
          {#each navBoards as board (board.id)}
            <a
              href={resolvePublicPath(`/${board.slug}`)}
              class="rounded-md px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-emerald-700"
            >
              {board.shortName}
            </a>
          {/each}
          <a
            href={resolvePublicPath("/search")}
            class="rounded-md px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-emerald-700"
          >
            Search
          </a>
        </nav>
      </div>

      <div class="flex items-center gap-2">
        <form
          method="GET"
          action={resolvePublicPath("/search")}
          class="hidden items-center sm:flex"
        >
          <label for="header-search" class="sr-only">Search study materials</label>
          <div class="relative">
            <SearchIcon
              class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="header-search"
              name="q"
              type="search"
              placeholder="Search NCERT, papers, MCQs..."
              class="h-9 w-56 rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white
                  focus:ring-2 focus:ring-emerald-600/20 focus:outline-none lg:w-72"
            />
          </div>
        </form>

        <button
          type="button"
          class="inline-flex size-9 items-center justify-center rounded-md border border-slate-200 text-slate-700 transition-colors hover:bg-slate-100 md:hidden"
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-navigation"
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          onclick={() => {
            mobileMenuOpen = !mobileMenuOpen;
          }}
        >
          {#if mobileMenuOpen}
            <XIcon class="size-5" aria-hidden="true" />
          {:else}
            <MenuIcon class="size-5" aria-hidden="true" />
          {/if}
        </button>
      </div>
    </div>

    {#if mobileMenuOpen}
      <div
        id="mobile-navigation"
        class="border-t border-slate-200 bg-white px-4 py-4 sm:px-6 md:hidden"
      >
        <form
          method="GET"
          action={resolvePublicPath("/search")}
          class="mb-4 flex items-center gap-2 sm:hidden"
        >
          <input
            name="q"
            type="search"
            placeholder="Search notes, PDFs, MCQs..."
            class="h-10 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white
                focus:outline-none"
          />
          <button
            type="submit"
            class="inline-flex h-10 items-center justify-center rounded-lg bg-emerald-700 px-3.5 text-sm font-medium text-white hover:bg-emerald-800"
          >
            Search
          </button>
        </form>

        <nav aria-label="Mobile Navigation" class="flex flex-col gap-1">
          {#each data.boards as board (board.id)}
            <a
              href={resolvePublicPath(`/${board.slug}`)}
              class="rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-emerald-700"
              onclick={() => {
                mobileMenuOpen = false;
              }}
            >
              {board.name}
            </a>
          {/each}
          <a
            href={resolvePublicPath("/search")}
            class="rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-emerald-700"
            onclick={() => {
              mobileMenuOpen = false;
            }}
          >
            Search All Materials
          </a>
        </nav>
      </div>
    {/if}
  </header>

  <main class="flex-1">
    {@render children()}
  </main>

  <footer class="mt-16 border-t border-slate-200 bg-slate-50 text-slate-600">
    <div class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div class="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        <div class="flex flex-col gap-3">
          <a href={resolvePublicPath("/")} class="flex items-center gap-2 text-slate-900">
            <span
              class="flex size-8 items-center justify-center rounded-lg bg-emerald-700 text-white"
            >
              <GraduationCapIcon class="size-4" aria-hidden="true" />
            </span>
            <span class="font-bold tracking-tight">{data.siteName}</span>
          </a>
          <p class="text-sm leading-relaxed text-slate-600">
            Structured chapter-wise NCERT solutions, revision notes, downloadable PDF sample papers,
            and interactive MCQ practice tests for board exam preparation.
          </p>
        </div>

        <div>
          <h2 class="text-xs font-semibold tracking-wider text-slate-900 uppercase">
            Education Boards
          </h2>
          <ul class="mt-3 flex flex-col gap-2 text-sm">
            {#if data.boards.length === 0}
              <li class="text-slate-500">Boards coming soon</li>
            {:else}
              {#each data.boards.slice(0, 8) as board (board.id)}
                <li>
                  <a
                    href={resolvePublicPath(`/${board.slug}`)}
                    class="transition-colors hover:text-emerald-700 hover:underline"
                  >
                    {board.name}
                  </a>
                </li>
              {/each}
            {/if}
          </ul>
        </div>

        <div>
          <h2 class="text-xs font-semibold tracking-wider text-slate-900 uppercase">
            Study Materials
          </h2>
          <ul class="mt-3 flex flex-col gap-2 text-sm">
            <li>
              <a
                href={resolvePublicPath("/search?type=article")}
                class="transition-colors hover:text-emerald-700 hover:underline"
              >
                NCERT Solutions &amp; Notes
              </a>
            </li>
            <li>
              <a
                href={resolvePublicPath("/search?type=resource")}
                class="transition-colors hover:text-emerald-700 hover:underline"
              >
                Sample Papers &amp; PDFs
              </a>
            </li>
            <li>
              <a
                href={resolvePublicPath("/search?type=mcq")}
                class="transition-colors hover:text-emerald-700 hover:underline"
              >
                Online MCQ Practice Tests
              </a>
            </li>
            <li>
              <a
                href={resolvePublicPath("/search")}
                class="transition-colors hover:text-emerald-700 hover:underline"
              >
                Search Catalog
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h2 class="text-xs font-semibold tracking-wider text-slate-900 uppercase">Information</h2>
          <ul class="mt-3 flex flex-col gap-2 text-sm">
            <li>
              <a
                href={resolvePublicPath("/about")}
                class="transition-colors hover:text-emerald-700 hover:underline"
              >
                About Us
              </a>
            </li>
            <li>
              <a
                href={resolvePublicPath("/contact")}
                class="transition-colors hover:text-emerald-700 hover:underline"
              >
                Contact Support
              </a>
            </li>
            <li>
              <a
                href={resolvePublicPath("/privacy-policy")}
                class="transition-colors hover:text-emerald-700 hover:underline"
              >
                Privacy Policy
              </a>
            </li>
            <li>
              <a
                href={resolvePublicPath("/terms")}
                class="transition-colors hover:text-emerald-700 hover:underline"
              >
                Terms of Use
              </a>
            </li>
            <li>
              <a
                href={resolvePublicPath("/disclaimer")}
                class="transition-colors hover:text-emerald-700 hover:underline"
              >
                Disclaimer
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div
        class="mt-10 flex flex-col items-center justify-between gap-2 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row"
      >
        <p>&copy; {data.currentYear} {data.siteName}. Free educational study resources.</p>
        <p>Built for fast exam revision — no login required for students.</p>
      </div>
    </div>
  </footer>
</div>
