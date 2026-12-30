import type { AccountAppearance, AccountService } from './AccountService';

export class MockAccountService implements AccountService {
  private appearance: AccountAppearance | null = null;
  private readNotifications = new Set<string>();
  async getReadNotificationIds(): Promise<string[]> { return [...this.readNotifications]; }
  async markNotificationRead(id: string): Promise<void> { this.readNotifications.add(id); }
  async getAppearance(): Promise<AccountAppearance | null> { return this.appearance; }
  async setAppearance(appearance: AccountAppearance): Promise<void> { this.appearance = appearance; }
  async changePassword(_oldPassword: string, _newPassword: string): Promise<void> {}
}
