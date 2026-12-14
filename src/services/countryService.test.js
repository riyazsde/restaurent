import api from '../api/api';
import countryService from './countryService';

jest.mock('../api/api', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn()
  }
}));

describe('country API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('uses the country list and create endpoints', async () => {
    api.get.mockResolvedValue({ data: { success: true, data: [] } });
    api.post.mockResolvedValue({ data: { success: true } });
    const newCountry = { Country_name: 'India', code: 'IN', Status: true };

    await countryService.getAll();
    await countryService.create(newCountry);

    expect(api.get).toHaveBeenCalledWith('/admin/country/getall');
    expect(api.post).toHaveBeenCalledWith('/admin/country/create', newCountry);
  });

  test('updates with the required id and deletes by encoded identifier', async () => {
    api.put.mockResolvedValue({ data: { success: true } });
    api.delete.mockResolvedValue({ data: { success: true } });

    await countryService.update({ id: 8, Country_name: 'India', code: 'IN', Status: false });
    await countryService.delete('country/id');

    expect(api.put).toHaveBeenCalledWith('/admin/country/update', {
      id: 8,
      Country_name: 'India',
      code: 'IN',
      Status: false
    });
    expect(api.delete).toHaveBeenCalledWith('/admin/country/delete/country%2Fid');
  });

  test('surfaces API errors instead of returning a successful fallback', async () => {
    api.get.mockRejectedValue({
      response: { status: 403, data: { message: 'Not allowed' } }
    });

    await expect(countryService.getAll()).rejects.toMatchObject({
      status: 403,
      message: 'Not allowed'
    });
  });
});
