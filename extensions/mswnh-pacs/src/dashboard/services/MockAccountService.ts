import type { AccountAppearance, AccountService } from './AccountService';

export class MockAccountService implements AccountService {
  private appearance: AccountAppearance | null = null;
  async getAppearance(): Promise<AccountAppearance | null> { return this.appearance; }
  async setAppearance(appearance: AccountAppearance): Promise<void> { this.appearance = appearance; }
  async changePassword(_oldPassword: string, _newPassword: string): Promise<void> {}
}
