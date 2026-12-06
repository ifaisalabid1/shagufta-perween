<script lang="ts">
  import "../admin.css";
  import { page } from "$app/state";
  import { ModeWatcher } from "mode-watcher";
  import AdminSidebar from "#lib/components/admin/AdminSidebar.svelte";
  import { Separator } from "#lib/components/ui/separator/index.js";
  import * as Sidebar from "#lib/components/ui/sidebar/index.js";
  import { Toaster } from "#lib/components/ui/sonner/index.js";
  import type { LayoutProps } from "./$types";

  let { data, children }: LayoutProps = $props();

  const isAuthRoute = $derived(
    page.url.pathname.startsWith("/admin/login") || page.url.pathname.startsWith("/admin/setup-2fa")
  );

  const sectionLabel = $derived.by(() => {
    const path = page.url.pathname;
    if (path === "/admin") return "Dashboard";
    const segment = path.replace(/^\/admin\/?/, "").split("/")[0] ?? "";
    if (!segment) return "Dashboard";
    return segment.charAt(0).toUpperCase() + segment.slice(1);
  });
</script>

<ModeWatcher />
<Toaster richColors position="top-right" />

{#if data.user?.twoFactorEnabled && !isAuthRoute}
  <Sidebar.Provider>
    <AdminSidebar user={data.user} siteName={data.siteName} />
    <Sidebar.Inset>
      <header class="flex h-14 shrink-0 items-center gap-3 border-b px-4">
        <Sidebar.Trigger />
        <Separator orientation="vertical" class="h-4" />
        <span class="text-sm font-medium text-muted-foreground">{sectionLabel}</span>
      </header>
      <div class="flex flex-1 flex-col gap-6 p-6">
        {@render children()}
      </div>
    </Sidebar.Inset>
  </Sidebar.Provider>
{:else}
  <div class="flex min-h-svh flex-col items-center justify-center bg-muted/40 p-4 md:p-8">
    {@render children()}
  </div>
{/if}
