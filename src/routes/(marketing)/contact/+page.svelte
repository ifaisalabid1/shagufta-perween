<script lang="ts">
  import BookOpenIcon from "@lucide/svelte/icons/book-open";
  import CircleAlertIcon from "@lucide/svelte/icons/circle-alert";
  import CircleCheckIcon from "@lucide/svelte/icons/circle-check";
  import ClockIcon from "@lucide/svelte/icons/clock";
  import MailIcon from "@lucide/svelte/icons/mail";
  import MessageSquareIcon from "@lucide/svelte/icons/message-square";
  import SendIcon from "@lucide/svelte/icons/send";
  import { enhance } from "$app/forms";
  import Breadcrumbs from "#lib/components/public/Breadcrumbs.svelte";
  import SeoHead from "#lib/components/public/SeoHead.svelte";
  import { resolvePublicPath } from "#lib/utils/paths.ts";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();

  let isSubmitting = $state(false);
  let showFormAgain = $state(false);

  const isSubmitted = $derived(
    !showFormAgain && Boolean(form && "submitted" in form && form.submitted)
  );
  const formError = $derived(
    !showFormAgain && form && "error" in form && form.error ? form.error : null
  );
  const fieldErrors = $derived(
    !showFormAgain && form && "fieldErrors" in form ? form.fieldErrors : undefined
  );
  const preservedValues = $derived(
    !showFormAgain && form && "values" in form ? form.values : undefined
  );
</script>

<SeoHead meta={data.seo} siteName={data.siteName} />

<div class="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
  <Breadcrumbs items={data.breadcrumbs} />

  <header
    class="from-brand-50/75 shadow-soft dark:from-brand-950/60 rounded-3xl border border-slate-200 bg-gradient-to-br via-white to-slate-50 p-6 sm:p-8 dark:border-slate-800
        dark:via-slate-900 dark:to-slate-900"
  >
    <span
      class="bg-brand-100 text-brand-700 dark:bg-brand-900/60 dark:text-brand-300 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold"
    >
      <MailIcon class="size-3.5" aria-hidden="true" />
      <span>Editorial Support</span>
    </span>

    <h1
      class="font-display mt-4 text-3xl leading-tight font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white"
    >
      Contact {data.siteName}
    </h1>

    <p class="mt-2 max-w-3xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
      Request missing chapters or sample papers, report an error in a solution or MCQ key, or reach
      our editorial team with general feedback.
    </p>
  </header>

  <div class="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
    <section
      aria-labelledby="contact-form-heading"
      class="shadow-soft rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900"
    >
      {#if isSubmitted}
        <div class="py-8 text-center">
          <div
            class="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-400"
          >
            <CircleCheckIcon class="size-7" aria-hidden="true" />
          </div>
          <h2
            id="contact-form-heading"
            class="font-display mt-4 text-2xl font-extrabold text-slate-900 dark:text-white"
          >
            Message Received
          </h2>
          <p
            class="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-400"
          >
            Thank you for writing to {data.siteName}. Our editorial team has logged your message and
            will review it shortly.
          </p>
          <div class="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onclick={() => {
                showFormAgain = true;
              }}
              class="bg-brand-600 hover:bg-brand-700 rounded-2xl px-5 py-2.5 text-sm font-semibold text-white transition-colors"
            >
              Send Another Message
            </button>
            <a
              href={resolvePublicPath("/")}
              class="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700
                  dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Browse Study Portal
            </a>
          </div>
        </div>
      {:else}
        <h2
          id="contact-form-heading"
          class="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white"
        >
          Send Us a Message
        </h2>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Fields marked with * are required. Please include the page link if reporting an answer
          correction.
        </p>

        {#if formError}
          <div
            role="alert"
            class="mt-5 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
          >
            <CircleAlertIcon class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>{formError}</p>
          </div>
        {/if}

        <form
          method="POST"
          use:enhance={() => {
            isSubmitting = true;
            showFormAgain = false;
            return async ({ update }) => {
              await update();
              isSubmitting = false;
            };
          }}
          class="mt-6 space-y-5"
        >
          <div class="sr-only" aria-hidden="true">
            <label for="contact-website">Website</label>
            <input
              id="contact-website"
              name="website"
              type="text"
              tabindex="-1"
              autocomplete="off"
            />
          </div>

          <div class="grid gap-5 sm:grid-cols-2">
            <div>
              <label
                for="contact-name"
                class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Your Name *
              </label>
              <input
                id="contact-name"
                name="name"
                type="text"
                required
                value={preservedValues?.name ?? ""}
                placeholder="e.g., Ananya Verma"
                aria-invalid={Boolean(fieldErrors?.name?.length)}
                class="focus:ring-brand-600 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:ring-2 focus:outline-none
                    dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              {#if fieldErrors?.name?.[0]}
                <p class="mt-1 text-xs text-rose-600 dark:text-rose-400">{fieldErrors.name[0]}</p>
              {/if}
            </div>

            <div>
              <label
                for="contact-email"
                class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Email Address *
              </label>
              <input
                id="contact-email"
                name="email"
                type="email"
                required
                value={preservedValues?.email ?? ""}
                placeholder="student@example.com"
                aria-invalid={Boolean(fieldErrors?.email?.length)}
                class="focus:ring-brand-600 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:ring-2 focus:outline-none
                    dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              {#if fieldErrors?.email?.[0]}
                <p class="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {fieldErrors.email[0]}
                </p>
              {/if}
            </div>
          </div>

          <div>
            <label
              for="contact-subject"
              class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Subject *
            </label>
            <input
              id="contact-subject"
              name="subject"
              type="text"
              required
              value={preservedValues?.subject ?? ""}
              placeholder="e.g., Class 10 Science Chapter 6 Revision Notes Request"
              aria-invalid={Boolean(fieldErrors?.subject?.length)}
              class="focus:ring-brand-600 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:ring-2 focus:outline-none
                  dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            {#if fieldErrors?.subject?.[0]}
              <p class="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.subject[0]}
              </p>
            {/if}
          </div>

          <div>
            <label
              for="contact-message"
              class="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Message *
            </label>
            <textarea
              id="contact-message"
              name="message"
              rows={5}
              required
              placeholder="Share board, class, subject, chapter details, or the page URL..."
              aria-invalid={Boolean(fieldErrors?.message?.length)}
              class="focus:ring-brand-600 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:ring-2 focus:outline-none
                  dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >{preservedValues?.message ?? ""}</textarea
            >
            {#if fieldErrors?.message?.[0]}
              <p class="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.message[0]}
              </p>
            {/if}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            class="bg-brand-600 hover:bg-brand-700 shadow-glow inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3 text-sm font-bold text-white transition-colors
                disabled:cursor-not-allowed disabled:opacity-60"
          >
            <SendIcon class="size-4" aria-hidden="true" />
            <span>{isSubmitting ? "Sending Message..." : "Send Message"}</span>
          </button>
        </form>
      {/if}
    </section>

    <aside class="space-y-5">
      <div
        class="shadow-soft rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div
          class="bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-400 flex size-10 items-center justify-center rounded-xl"
        >
          <BookOpenIcon class="size-5" aria-hidden="true" />
        </div>
        <h2 class="font-display mt-4 text-base font-bold text-slate-900 dark:text-white">
          Missing Sample Papers?
        </h2>
        <p class="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Mention your Board (e.g., CBSE), Class, Subject, and Academic Year so our content team can
          prioritize uploading the PDF set.
        </p>
      </div>

      <div
        class="shadow-soft rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div
          class="flex size-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400"
        >
          <MessageSquareIcon class="size-5" aria-hidden="true" />
        </div>
        <h2 class="font-display mt-4 text-base font-bold text-slate-900 dark:text-white">
          Report Answer Corrections
        </h2>
        <p class="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Spotted a typo in a formula or MCQ explanation? Paste the exact page URL and question
          number so we can verify and fix it fast.
        </p>
      </div>

      <div
        class="shadow-soft rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div
          class="flex size-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400"
        >
          <ClockIcon class="size-5" aria-hidden="true" />
        </div>
        <h2 class="font-display mt-4 text-base font-bold text-slate-900 dark:text-white">
          Response &amp; Review Window
        </h2>
        <p class="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Submissions are reviewed regularly by subject editors. Before sending, check our
          <a
            href={resolvePublicPath("/search")}
            class="text-brand-600 dark:text-brand-400 font-semibold hover:underline"
          >
            catalog search
          </a>
          to see if your topic is already published.
        </p>
      </div>
    </aside>
  </div>
</div>
