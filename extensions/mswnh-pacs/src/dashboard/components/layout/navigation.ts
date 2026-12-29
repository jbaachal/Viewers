export type NavigationItem = {
  id: string;
  label: string;
  to?: string;
  icon: string;
  roles?: Array<'RADIOLOGIST' | 'MANAGEMENT' | 'PACS_ADMIN' | 'READ_ONLY'>;
  disabled?: boolean;
  end?: boolean;
  children?: NavigationItem[];
};

// Worklist shortcuts share one route. Select one shortcut rather than marking
// several links current when a user combines filters.
export function activeNavigationId(pathname: string, search: string): string | null {
  if (pathname !== '/worklist') {
    const direct = navigationItems.find(item => item.to === pathname);
    if (direct) return direct.id;
    return navigationItems.flatMap(item => item.children ?? []).find(item => item.to === pathname)?.id ?? null;
  }
  const params = new URLSearchParams(search);
  const quick = (params.get('quick') ?? '').toUpperCase().split(',');
  if (params.get('assigned')?.toLowerCase() === 'me' || quick.includes('ASSIGNED_TO_ME')) return 'assigned';
  if (params.get('priority')?.toLowerCase() === 'emergency' || quick.includes('EMERGENCY')) return 'emergency';
  if (params.get('status')?.toLowerCase() === 'reported') return 'reporting';
  return 'worklist';
}

export const navigationItems: NavigationItem[] = [
  { id: 'dashboard', label: 'Dashboard', to: '/dashboard', icon: 'LayoutCommon2x2', end: true },
  { id: 'worklist', label: 'Radiologist Worklist', to: '/worklist', icon: 'PatientStudyList' },
  { id: 'assigned', label: 'My Assigned Studies', to: '/worklist?assigned=me', icon: 'Checked' },
  {
    id: 'emergency',
    label: 'Emergency Studies',
    to: '/worklist?priority=emergency',
    icon: 'status-alert',
  },
  { id: 'reporting', label: 'Reporting', to: '/worklist?status=reported', icon: 'Clipboard' },
  {
    id: 'management',
    label: 'Management Reports',
    to: '/dashboard/management',
    icon: 'SortingAscending',
    roles: ['MANAGEMENT', 'PACS_ADMIN'],
  },
  {
    id: 'administration',
    label: 'Administration',
    icon: 'Settings',
    roles: ['PACS_ADMIN'],
    children: [
      {
        id: 'user-management',
        label: 'User Management',
        to: '/dashboard/administration',
        icon: 'MultiplePatients',
        roles: ['PACS_ADMIN'],
      },
      {
        id: 'system',
        label: 'System Monitoring',
        to: '/dashboard/system',
        icon: 'CloudSettings',
        roles: ['PACS_ADMIN'],
      },
      {
        id: 'device-inventory',
        label: 'Device Inventory',
        to: '/dashboard/administration/devices',
        icon: 'PatientStudyList',
        roles: ['PACS_ADMIN'],
      },
      {
        id: 'device-dropdown-lists',
        label: 'Device Dropdown Lists',
        to: '/dashboard/administration/device-lists',
        icon: 'ListView',
        roles: ['PACS_ADMIN'],
      },
      {
        id: 'sla-administration',
        label: 'SLA Configuration',
        to: '/dashboard/administration/sla',
        icon: 'SortingAscending',
        roles: ['PACS_ADMIN'],
      },
      {
        id: 'audit',
        label: 'Audit Log',
        to: '/dashboard/audit',
        icon: 'ListView',
        roles: ['PACS_ADMIN'],
      },
    ],
  },
];
