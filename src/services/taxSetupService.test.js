import api from '../api/api';
import taxSetupService from './taxSetupService';

jest.mock('../api/api', () => ({
  __esModule: true,
  default: {
    get: jest.fn()
  }
}));

describe('taxSetupService.getTaxSetupByAuth', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('returns an empty tax list when the authenticated list endpoint reports not found', async () => {
    api.get.mockRejectedValue({
      response: { status: 404, data: { message: 'Tax data not found' } }
    });

    await expect(taxSetupService.getTaxSetupByAuth()).resolves.toEqual({
      success: true,
      data: []
    });
  });

  test('continues to surface other tax list failures', async () => {
    api.get.mockRejectedValue({
      response: { status: 500, data: { message: 'Service unavailable' } }
    });

    await expect(taxSetupService.getTaxSetupByAuth()).rejects.toMatchObject({
      status: 500,
      message: 'Service unavailable'
    });
  });
});
