import { unreadNotifications } from './notifications';

const alert = (id: string, occurredAt: string, acknowledged = false) => ({
  id, occurredAt, acknowledged, severity: 'WARNING' as const, title: id, message: '',
});

it('hides opened notifications and displays the remaining events newest first', () => {
  const alerts = [
    alert('old', '2026-12-29T10:00:00Z'),
    alert('opened', '2026-12-29T11:00:00Z'),
    alert('new', '2026-12-29T12:00:00Z'),
    alert('prototype-read', '2026-12-29T13:00:00Z', true),
  ];
  expect(unreadNotifications(alerts, new Set(['opened'])).map(item => item.id)).toEqual(['new', 'old']);
  expect(unreadNotifications(alerts, new Set(['opened', 'new'])).map(item => item.id)).toEqual(['old']);
});
