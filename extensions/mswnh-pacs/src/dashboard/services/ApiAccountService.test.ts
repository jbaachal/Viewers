import { ApiAccountService } from './ApiAccountService';

const fetchMock = jest.fn();

function response(status = 204): Response {
  return { status, ok: status >= 200 && status < 300, json: async () => ({}) } as Response;
}

describe('ApiAccountService', () => {
  beforeAll(() => Object.defineProperty(globalThis, 'fetch', { value: fetchMock }));
  afterEach(() => fetchMock.mockReset());

  it('changes the authenticated user password without accepting a user identifier', async () => {
    fetchMock.mockResolvedValue(response());
    const service = new ApiAccountService('http://localhost:5255', () => ({
      Authorization: 'Bearer token',
    }));

    await service.changePassword('old-password', 'new-secure-passphrase');

    expect(fetchMock).toHaveBeenCalledWith('http://localhost:5255/api/account/password', {
      method: 'PUT',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: 'Bearer token',
      },
      body: JSON.stringify({
        oldPassword: 'old-password',
        newPassword: 'new-secure-passphrase',
      }),
    });
  });

  it('loads and saves appearance for the authenticated account', async () => {
    fetchMock.mockResolvedValueOnce({ ...response(200), json: async () => ({ appearance: 'light' }) });
    fetchMock.mockResolvedValueOnce(response());
    const service = new ApiAccountService('http://localhost:5255', () => ({ Authorization: 'Bearer token' }));
    expect(await service.getAppearance()).toBe('light');
    await service.setAppearance('dark');
    expect(fetchMock).toHaveBeenLastCalledWith('http://localhost:5255/api/account/appearance', {
      method: 'PUT',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: 'Bearer token' },
      body: JSON.stringify({ appearance: 'dark' }),
    });
  });

  it('waits for an in-flight save before loading after navigation', async () => {
    let finishSave: (value: Response) => void;
    fetchMock.mockImplementationOnce(() => new Promise(resolve => { finishSave = resolve; }));
    fetchMock.mockResolvedValueOnce({ ...response(200), json: async () => ({ appearance: 'light' }) });
    const service = new ApiAccountService('', () => ({}));
    const saving = service.setAppearance('light');
    const loading = service.getAppearance();
    await Promise.resolve();
    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    finishSave!(response());
    await saving;
    expect(await loading).toBe('light');
  });

  it('loads and records read notifications for the signed-in account', async () => {
    fetchMock.mockResolvedValueOnce({ ...response(200), json: async () => ['dicom-device:1'] });
    fetchMock.mockResolvedValueOnce(response());
    const service = new ApiAccountService('http://localhost:5255', () => ({ Authorization: 'Bearer token' }));
    expect(await service.getReadNotificationIds()).toEqual(['dicom-device:1']);
    await service.markNotificationRead('dicom-device:2');
    expect(fetchMock).toHaveBeenLastCalledWith('http://localhost:5255/api/account/notifications/read', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: 'Bearer token' },
      body: JSON.stringify({ id: 'dicom-device:2' }),
    });
  });

  it('reports a failed notification acknowledgement', async () => {
    fetchMock.mockResolvedValue(response(503));
    const service = new ApiAccountService('', () => ({}));
    await expect(service.markNotificationRead('dicom-device:2')).rejects.toThrow('Could not mark notification as read.');
  });
});
