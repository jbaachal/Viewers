import { activeNavigationId, navigationItems } from './navigation';

describe('dashboard administration navigation', () => {
  it('groups administrator tools beneath Administration', () => {
    const administration = navigationItems.find(item => item.id === 'administration');

    expect(administration?.children?.map(item => [item.label, item.to])).toEqual([
      ['User Management', '/dashboard/administration'],
      ['System Monitoring', '/dashboard/system'],
      ['Device Inventory', '/dashboard/administration/devices'],
      ['Device Dropdown Lists', '/dashboard/administration/device-lists'],
      ['SLA Configuration', '/dashboard/administration/sla'],
      ['Audit Log', '/dashboard/audit'],
    ]);
    expect(navigationItems.some(item => item.id === 'system')).toBe(false);
    expect(navigationItems.some(item => item.id === 'sla-administration')).toBe(false);
    expect(navigationItems.some(item => item.id === 'audit')).toBe(false);
  });
});

describe('active dashboard navigation', () => {
  it.each([
    ['/dashboard', '', 'dashboard'],
    ['/worklist', '', 'worklist'],
    ['/worklist', '?search=example&priority=urgent', 'worklist'],
    ['/worklist', '?assigned=me', 'assigned'],
    ['/worklist', '?quick=ASSIGNED_TO_ME,CT', 'assigned'],
    ['/worklist', '?priority=emergency', 'emergency'],
    ['/worklist', '?quick=EMERGENCY,CT', 'emergency'],
    ['/worklist', '?status=reported', 'reporting'],
    ['/worklist', '?assigned=me&priority=emergency', 'assigned'],
    ['/dashboard/administration/devices', '', 'device-inventory'],
    ['/dashboard/management', '', 'management'],
    ['/', '', null],
    ['/not-a-page', '', null],
  ])('selects one current menu item for %s%s', (path, search, expected) => {
    expect(activeNavigationId(path, search)).toBe(expected);
  });
});
