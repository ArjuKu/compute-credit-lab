"use client";

import { ArrowUpRight, Landmark, Plus, RotateCcw, Wallet, X } from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarHeader, SidebarMenu, SidebarMenuAction, SidebarMenuButton, SidebarMenuItem, SidebarRail,
} from "@ccl/ui/components/sidebar";
import { cn } from "@ccl/ui/lib/utils";
import { scenarioName, structureLabel, type Scenario } from "@/lib/model";
import type { Workspace } from "@/lib/types";

const WRITEUP_URL = process.env.NEXT_PUBLIC_WRITEUP_URL || "http://localhost:3001";

// Active items sit as white pills on the grey shell.
const ACTIVE = "data-[active=true]:shadow-xs data-[active=true]:ring-1 data-[active=true]:ring-sidebar-border hover:bg-sidebar-accent/70";

const VIEWS = [
  { value: "borrower", label: "Borrower", icon: Wallet },
  { value: "lender", label: "Lender", icon: Landmark },
] as const;

export function AppSidebar({ mode, scenarios, selectedId, onSelect, onAdd, onRemove, onLoadExample }: {
  mode: Workspace;
  scenarios: Scenario[];
  selectedId: number;
  onSelect: (id: number) => void;
  onAdd: () => void;
  onRemove: (id: number) => void;
  onLoadExample: () => void;
}) {
  return (
    <Sidebar collapsible="offcanvas" variant="inset">
      <SidebarHeader className="h-11 justify-center px-4">
        <span className="font-heading text-sm font-semibold tracking-tight" translate="no">Compute Credit Lab</span>
      </SidebarHeader>

      <SidebarContent className="gap-0 py-2">
        <SidebarGroup>
          <SidebarGroupLabel>View</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {VIEWS.map(({ value, label, icon: Icon }) => (
                <SidebarMenuItem key={value}>
                  <SidebarMenuButton asChild isActive={mode === value} className={ACTIVE}>
                    <a href={`#${value}`} aria-current={mode === value ? "page" : undefined}>
                      <Icon aria-hidden="true" />{label}
                    </a>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Scenarios</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {scenarios.map(({ id, deal, color }) => (
                <SidebarMenuItem key={id}>
                  <SidebarMenuButton isActive={id === selectedId} onClick={() => onSelect(id)} className={cn(ACTIVE, "pr-8")}>
                    <span aria-hidden="true" className="ml-0.5 size-2 shrink-0 rounded-full" style={{ background: color }} />
                    <span className="shrink-0">{scenarioName(id)}</span>
                    <span className="ml-auto min-w-0 truncate text-xs text-muted-foreground group-hover/menu-item:opacity-0">{structureLabel(deal.structure)}</span>
                  </SidebarMenuButton>
                  {id !== 0 && (
                    <SidebarMenuAction showOnHover onClick={() => onRemove(id)} aria-label={`Remove ${scenarioName(id)}`}>
                      <X aria-hidden="true" />
                    </SidebarMenuAction>
                  )}
                </SidebarMenuItem>
              ))}
              <SidebarMenuItem>
                <SidebarMenuButton onClick={onAdd} className="text-muted-foreground">
                  <Plus aria-hidden="true" />Add scenario
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={onLoadExample} className="text-muted-foreground"><RotateCcw aria-hidden="true" />Load example deal</SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton asChild className="text-muted-foreground">
              <a href={WRITEUP_URL} target="_blank" rel="noreferrer"><ArrowUpRight aria-hidden="true" />How the model works</a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
