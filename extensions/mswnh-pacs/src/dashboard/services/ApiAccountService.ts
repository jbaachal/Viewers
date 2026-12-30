import type { AccountAppearance, AccountService } from './AccountService';

export class AccountApiError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = 'AccountApiError';
  }
}

export class ApiAccountService implements AccountService {
  private appearanceWrites: Promise<void> = Promise.resolve();
  constructor(
    private readonly baseUrl: string,
    private readonly getAuthorizationHeaders: () => Record<string, string>,
    private readonly handleUnauthenticated?: () => void
  ) {}

  async getReadNotificationIds(): Promise<string[]> {
    const response = await fetch(`${this.baseUrl.replace(/\/$/, '')}/api/account/notifications/read`, {
      headers: { Accept: 'application/json', ...this.getAuthorizationHeaders() },
    });
    if (response.status === 401) this.handleUnauthenticated?.();
    if (!response.ok) throw new AccountApiError(response.status, 'Could not load notification read status.');
    return response.json();
  }

  async markNotificationRead(id: string): Promise<void> {
    const response = await fetch(`${this.baseUrl.replace(/\/$/, '')}/api/account/notifications/read`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...this.getAuthorizationHeaders() },
      body: JSON.stringify({ id }),
    });
    if (response.status === 401) this.handleUnauthenticated?.();
    if (!response.ok) throw new AccountApiError(response.status, 'Could not mark notification as read.');
  }

  async getAppearance(): Promise<AccountAppearance | null> {
    await this.appearanceWrites.catch(() => undefined);
    const response = await fetch(`${this.baseUrl.replace(/\/$/, '')}/api/account/appearance`, {
      headers: { Accept: 'application/json', ...this.getAuthorizationHeaders() },
    });
    if (response.status === 401) this.handleUnauthenticated?.();
    if (!response.ok) throw new AccountApiError(response.status, 'Could not load your appearance preference.');
    const data = await response.json();
    return ['light', 'dark', 'system'].includes(data.appearance) ? data.appearance : null;
  }

  setAppearance(appearance: AccountAppearance): Promise<void> {
    const write = this.appearanceWrites.catch(() => undefined).then(() => this.saveAppearance(appearance));
    this.appearanceWrites = write;
    return write;
  }

  private async saveAppearance(appearance: AccountAppearance): Promise<void> {
    const response = await fetch(`${this.baseUrl.replace(/\/$/, '')}/api/account/appearance`, {
      method: 'PUT',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...this.getAuthorizationHeaders() },
      body: JSON.stringify({ appearance }),
    });
    if (response.status === 401) this.handleUnauthenticated?.();
    if (!response.ok) throw new AccountApiError(response.status, 'Could not save your appearance preference.');
  }

  async changePassword(oldPassword: string, newPassword: string): Promise<void> {
    const response = await fetch(`${this.baseUrl.replace(/\/$/, '')}/api/account/password`, {
      method: 'PUT',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...this.getAuthorizationHeaders(),
      },
      body: JSON.stringify({ oldPassword, newPassword }),
    });

    if (response.status === 401) this.handleUnauthenticated?.();
    if (!response.ok) {
      const problem = await response.json().catch(() => ({}));
      throw new AccountApiError(
        response.status,
        problem.detail || problem.title || `Password change failed (${response.status}).`
      );
    }
  }
}
