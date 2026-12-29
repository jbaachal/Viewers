import React from 'react';
import { TooltipProvider } from '@ohif/ui-next';

import { useDashboardContext } from '../../context/DashboardProvider';
import { NavigationItems } from './NavigationItems';

export function DashboardSidebar({ collapsed, onExpand, beforeNavigate, viewer = false }: {
  collapsed: boolean; onExpand: () => void; beforeNavigate?: () => boolean; viewer?: boolean;
}) {
  const { demoRole } = useDashboardContext();

  return (
    <aside
      id="dashboard-sidebar"
      aria-label="PACS side menu"
      className={`mswnh-dashboard-sidebar hidden shrink-0 border-r transition-[width] lg:flex lg:flex-col ${collapsed ? 'w-16' : 'w-60'}`}
    >
      <div className={`min-h-0 flex-1 overflow-y-auto py-4 ${collapsed ? 'px-2' : 'px-2.5'}`}>
        <TooltipProvider delayDuration={250}>
          <NavigationItems role={demoRole} collapsed={collapsed} onExpand={onExpand} beforeNavigate={beforeNavigate} viewer={viewer} />
        </TooltipProvider>
      </div>
    </aside>
  );
}
