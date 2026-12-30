import type { DashboardAlert } from '../../models';

export function unreadNotifications(alerts: DashboardAlert[], readIds: ReadonlySet<string>): DashboardAlert[] {
  return alerts.filter(alert => !alert.acknowledged && !readIds.has(alert.id))
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt));
}
