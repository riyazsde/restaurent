import api from '../api/api';
import newsletterService from './newsletterService';

jest.mock('../api/api', () => ({
  __esModule: true,
  default: {
    post: jest.fn()
  }
}));

describe('newsletterService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('subscribes with the API contract email field', async () => {
    const result = { success: true, message: 'Subscribed' };
    api.post.mockResolvedValue({ data: result });

    await expect(newsletterService.subscribe('subscriber@example.com')).resolves.toEqual(result);
    expect(api.post).toHaveBeenCalledWith(
      '/admin/newsletter/create',
      { Email: 'subscriber@example.com' },
      { headers: { 'Content-Type': 'application/json' } }
    );
  });
});
