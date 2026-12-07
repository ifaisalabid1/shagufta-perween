<script lang="ts">
  import { enhance } from "$app/forms";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import BookOpenIcon from "@lucide/svelte/icons/book-open";
  import ExternalLinkIcon from "@lucide/svelte/icons/external-link";
  import FileTextIcon from "@lucide/svelte/icons/file-text";
  import FolderTreeIcon from "@lucide/svelte/icons/folder-tree";
  import GraduationCapIcon from "@lucide/svelte/icons/graduation-cap";
  import HelpCircleIcon from "@lucide/svelte/icons/help-circle";
  import ImageIcon from "@lucide/svelte/icons/image";
  import LayoutDashboardIcon from "@lucide/svelte/icons/layout-dashboard";
  import LogOutIcon from "@lucide/svelte/icons/log-out";
  import MailIcon from "@lucide/svelte/icons/mail";
  import RouteIcon from "@lucide/svelte/icons/route";
  import UserCogIcon from "@lucide/svelte/icons/user-cog";
  import UsersIcon from "@lucide/svelte/icons/users";
  import * as Avatar from "#lib/components/ui/avatar/index.js";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Sidebar from "#lib/components/ui/sidebar/index.js";

  interface Props {
    user: {
      name: string;
      email: string;
      role?: string | null;
    };
    siteName: string;
  }

  let { user, siteName }: Props = $props();

  function isActivePath(href: string): boolean {
    if (href === "/admin") {
      return page.url.pathname === "/admin";
    }
    return page.url.pathname === href || page.url.pathname.startsWith(`${href}/`);
  }

  function getInitials(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("");
  }
</script>

<Sidebar.Root collapsible="icon">
  <Sidebar.Header>
    <Sidebar.Menu>
      <Sidebar.MenuItem>
        <Sidebar.MenuButton size="lg">
          {#snippet child({ props })}
            <a href={resolve("/(admin)/admin")} {...props}>
              <div
                class="flex size-8 shrink-0 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground"
              >
                <GraduationCapIcon class="size-4" />
              </div>
              <div class="flex min-w-0 flex-col gap-0.5 leading-none">
                <span class="truncate font-semibold">{siteName}</span>
                <span class="truncate text-xs text-muted-foreground">Editorial CMS</span>
              </div>
            </a>
          {/snippet}
        </Sidebar.MenuButton>
      </Sidebar.MenuItem>
    </Sidebar.Menu>
  </Sidebar.Header>

  <Sidebar.Content>
    <Sidebar.Group>
      <Sidebar.GroupLabel>Overview</Sidebar.GroupLabel>
      <Sidebar.GroupContent>
        <Sidebar.Menu>
          <Sidebar.MenuItem>
            <Sidebar.MenuButton isActive={isActivePath("/admin")} tooltipContent="Dashboard">
              {#snippet child({ props })}
                <a href={resolve("/(admin)/admin")} {...props}>
                  <LayoutDashboardIcon />
                  <span>Dashboard</span>
                </a>
              {/snippet}
            </Sidebar.MenuButton>
          </Sidebar.MenuItem>
        </Sidebar.Menu>
      </Sidebar.GroupContent>
    </Sidebar.Group>

    <Sidebar.Group>
      <Sidebar.GroupLabel>Content</Sidebar.GroupLabel>
      <Sidebar.GroupContent>
        <Sidebar.Menu>
          <Sidebar.MenuItem>
            <Sidebar.MenuButton
              isActive={isActivePath("/admin/taxonomy")}
              tooltipContent="Taxonomy"
            >
              {#snippet child({ props })}
                <a href={resolve("/(admin)/admin/taxonomy")} {...props}>
                  <FolderTreeIcon />
                  <span>Taxonomy</span>
                </a>
              {/snippet}
            </Sidebar.MenuButton>
          </Sidebar.MenuItem>

          <Sidebar.MenuItem>
            <Sidebar.MenuButton
              isActive={isActivePath("/admin/articles")}
              tooltipContent="Articles"
            >
              {#snippet child({ props })}
                <a href={resolve("/(admin)/admin/articles")} {...props}>
                  <BookOpenIcon />
                  <span>Articles</span>
                </a>
              {/snippet}
            </Sidebar.MenuButton>
          </Sidebar.MenuItem>

          <Sidebar.MenuItem>
            <Sidebar.MenuButton
              isActive={isActivePath("/admin/resources")}
              tooltipContent="PDF Resources"
            >
              {#snippet child({ props })}
                <a href={resolve("/(admin)/admin/resources")} {...props}>
                  <FileTextIcon />
                  <span>PDF Resources</span>
                </a>
              {/snippet}
            </Sidebar.MenuButton>
          </Sidebar.MenuItem>

          <Sidebar.MenuItem>
            <Sidebar.MenuButton isActive={isActivePath("/admin/mcq")} tooltipContent="MCQ Tests">
              {#snippet child({ props })}
                <a href={resolve("/(admin)/admin/mcq")} {...props}>
                  <HelpCircleIcon />
                  <span>MCQ Tests</span>
                </a>
              {/snippet}
            </Sidebar.MenuButton>
          </Sidebar.MenuItem>

          <Sidebar.MenuItem>
            <Sidebar.MenuButton
              isActive={isActivePath("/admin/media")}
              tooltipContent="Media Library"
            >
              {#snippet child({ props })}
                <a href={resolve("/(admin)/admin/media")} {...props}>
                  <ImageIcon />
                  <span>Media Library</span>
                </a>
              {/snippet}
            </Sidebar.MenuButton>
          </Sidebar.MenuItem>
        </Sidebar.Menu>
      </Sidebar.GroupContent>
    </Sidebar.Group>

    <Sidebar.Group>
      <Sidebar.GroupLabel>Operations</Sidebar.GroupLabel>
      <Sidebar.GroupContent>
        <Sidebar.Menu>
          <Sidebar.MenuItem>
            <Sidebar.MenuButton
              isActive={isActivePath("/admin/inbox")}
              tooltipContent="Contact Inbox"
            >
              {#snippet child({ props })}
                <a href={resolve("/(admin)/admin/inbox")} {...props}>
                  <MailIcon />
                  <span>Contact Inbox</span>
                </a>
              {/snippet}
            </Sidebar.MenuButton>
          </Sidebar.MenuItem>
        </Sidebar.Menu>
      </Sidebar.GroupContent>
    </Sidebar.Group>

    {#if user.role === "admin"}
      <Sidebar.Group>
        <Sidebar.GroupLabel>Administration</Sidebar.GroupLabel>
        <Sidebar.GroupContent>
          <Sidebar.Menu>
            <Sidebar.MenuItem>
              <Sidebar.MenuButton
                isActive={isActivePath("/admin/redirects")}
                tooltipContent="Redirects"
              >
                {#snippet child({ props })}
                  <a href={resolve("/(admin)/admin/redirects")} {...props}>
                    <RouteIcon />
                    <span>Redirects</span>
                  </a>
                {/snippet}
              </Sidebar.MenuButton>
            </Sidebar.MenuItem>

            <Sidebar.MenuItem>
              <Sidebar.MenuButton
                isActive={isActivePath("/admin/users")}
                tooltipContent="Team & Invites"
              >
                {#snippet child({ props })}
                  <a href={resolve("/(admin)/admin/users")} {...props}>
                    <UsersIcon />
                    <span>Team &amp; Invites</span>
                  </a>
                {/snippet}
              </Sidebar.MenuButton>
            </Sidebar.MenuItem>
          </Sidebar.Menu>
        </Sidebar.GroupContent>
      </Sidebar.Group>
    {/if}
  </Sidebar.Content>

  <Sidebar.Separator />

  <Sidebar.Footer>
    <div class="flex flex-col gap-3 p-2">
      <div class="flex items-center gap-2.5">
        <Avatar.Root class="size-8 shrink-0">
          <Avatar.Fallback>{getInitials(user.name) || "ED"}</Avatar.Fallback>
        </Avatar.Root>
        <div class="flex min-w-0 flex-1 flex-col">
          <div class="flex items-center gap-1.5">
            <span class="truncate text-sm font-medium">{user.name}</span>
            <Badge variant="secondary" class="text-[10px] capitalize">
              {user.role ?? "editor"}
            </Badge>
          </div>
          <span class="truncate text-xs text-muted-foreground">{user.email}</span>
        </div>
      </div>

      <div class="flex items-center gap-2">
        <Button variant="outline" size="sm" class="flex-1" href={resolve("/(public)")}>
          <ExternalLinkIcon data-icon="inline-start" />
          Public Site
        </Button>
        <Button
          variant="ghost"
          size="sm"
          href={resolve("/(admin)/admin/account")}
          title="Account & password"
        >
          <UserCogIcon />
          <span class="sr-only">Account &amp; password</span>
        </Button>
        <form method="POST" action={`${resolve("/(admin)/admin")}?/logout`} use:enhance>
          <Button type="submit" variant="ghost" size="sm" title="Sign out">
            <LogOutIcon />
            <span class="sr-only">Sign out</span>
          </Button>
        </form>
      </div>
    </div>
  </Sidebar.Footer>
</Sidebar.Root>
