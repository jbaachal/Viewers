export type AccountAppearance = 'light' | 'dark' | 'system';

export interface AccountService {
  changePassword(oldPassword: string, newPassword: string): Promise<void>;
  getAppearance(): Promise<AccountAppearance | null>;
  setAppearance(appearance: AccountAppearance): Promise<void>;
  getReadNotificationIds(): Promise<string[]>;
  markNotificationRead(id: string): Promise<void>;
}
