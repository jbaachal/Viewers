import React, { useEffect, useId, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Icons, Tooltip, TooltipContent, TooltipTrigger } from '@ohif/ui-next';

import type { DemoRole } from '../../context/DashboardProvider';
import { activeNavigationId, navigationItems } from './navigation';
import { getViewerWorklistContext } from '../../utils/viewerWorklistContext';

export function NavigationItems({ role, onNavigate, collapsed = false, onExpand, beforeNavigate, viewer = false }: {
  role: DemoRole; onNavigate?: () => void; collapsed?: boolean; onExpand?: () => void;
  beforeNavigate?: () => boolean; viewer?: boolean;
}) {
  const location = useLocation();
  const navigationId = useId();
  const searchParams = new URLSearchParams(location.search);
  const requestedUid = (searchParams.get('StudyInstanceUIDs') || searchParams.get('studyInstanceUIDs') || '').split(/[;,]/)[0];
  const viewerContext = viewer ? getViewerWorklistContext(requestedUid) : null;
  const activeId = viewer
    ? activeNavigationId('/worklist', viewerContext?.returnSearch ?? '')
    : activeNavigationId(location.pathname, location.search);
  const administration = navigationItems.find(item => item.id === 'administration');
  const administrationActive =
    administration?.children?.some(item => item.id === activeId) ?? false;
  const [expandedItems, setExpandedItems] = useState<Set<string>>(
    () => new Set(administrationActive ? ['administration'] : [])
  );

  useEffect(() => {
    if (administrationActive) {
      setExpandedItems(items => new Set(items).add('administration'));
    }
  }, [administrationActive]);

  return (
    <nav
      aria-label="PACS dashboard navigation"
      className="flex flex-col gap-1"
    >
      {navigationItems
        .filter(item => !item.roles || item.roles.includes(role))
        .map(item => {
          const visibleChildren = item.children?.filter(
            child => !child.roles || child.roles.includes(role)
          );
          const icon = (
            <Icons.ByName
              name={item.icon}
              className="h-5 w-5 shrink-0"
            />
          );
          if (visibleChildren?.length) {
            const expanded = expandedItems.has(item.id);
            const childActive = visibleChildren.some(child => child.id === activeId);
            return (
              <div key={item.id}>
                <button
                  type="button"
                  aria-expanded={expanded && !collapsed}
                  aria-controls={expanded && !collapsed ? `${navigationId}-${item.id}` : undefined}
                  aria-label={collapsed ? item.label : undefined}
                  title={collapsed ? item.label : undefined}
                  onClick={() => {
                    if (collapsed) {
                      onExpand?.();
                      setExpandedItems(items => new Set(items).add(item.id));
                      return;
                    }
                    setExpandedItems(items => {
                      const next = new Set(items);
                      if (next.has(item.id)) next.delete(item.id);
                      else next.add(item.id);
                      return next;
                    });
                  }}
                  className={`mswnh-nav-item focus-visible:ring-ring flex w-full items-center gap-3 rounded-md py-2.5 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 ${collapsed ? 'justify-center px-2' : 'px-3'} ${
                    childActive
                      ? 'mswnh-nav-item-active'
                      : ''
                  }`}
                >
                  {icon}
                  <span className={collapsed ? 'sr-only' : ''}>{item.label}</span>
                  {!collapsed && <Icons.ChevronDown
                    className={`ml-auto h-3.5 w-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`}
                  />}
                </button>
                {expanded && !collapsed && (
                  <div
                    id={`${navigationId}-${item.id}`}
                    className="border-input/60 ml-5 mt-1 flex flex-col gap-1 border-l pl-2"
                  >
                    {visibleChildren.map(child => {
                      const active = child.id === activeId;
                      return (
                        <Link
                          key={child.id}
                          to={child.to!}
                          onClick={event => {
                            if (beforeNavigate && !beforeNavigate()) { event.preventDefault(); return; }
                            onNavigate?.();
                          }}
                          aria-current={active ? 'page' : undefined}
                          className={`mswnh-nav-item focus-visible:ring-ring flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-1 ${
                            active
                              ? 'mswnh-nav-item-active'
                              : ''
                          }`}
                        >
                          <Icons.ByName
                            name={child.icon}
                            className="h-3.5 w-3.5 shrink-0"
                          />
                          <span>{child.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }
          if (item.disabled || !item.to) {
            return (
              <Tooltip key={item.id}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    disabled
                    className="text-muted-foreground opacity-55 flex w-full cursor-not-allowed items-center gap-3 rounded-md px-3 py-2 text-left text-base"
                  >
                    {icon}
                    <span>{item.label}</span>
                    <span className="ml-auto text-[10px] uppercase tracking-wide">Later</span>
                  </button>
                </TooltipTrigger>
                <TooltipContent side="right">
                  Not available in this frontend prototype
                </TooltipContent>
              </Tooltip>
            );
          }

          const isActive = item.id === activeId;
          return (
            <Link
              key={item.id}
              to={item.to}
              onClick={event => {
                if (beforeNavigate && !beforeNavigate()) { event.preventDefault(); return; }
                onNavigate?.();
              }}
              aria-current={isActive ? 'page' : undefined}
              aria-label={collapsed ? item.label : undefined}
              title={collapsed ? item.label : undefined}
              className={`mswnh-nav-item focus-visible:ring-ring flex items-center gap-3 rounded-md py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 ${collapsed ? 'justify-center px-2' : 'px-3'} ${
                isActive
                  ? 'mswnh-nav-item-active'
                  : ''
              }`}
            >
              {icon}
              <span className={collapsed ? 'sr-only' : ''}>{item.label}</span>
            </Link>
          );
        })}
    </nav>
  );
}
