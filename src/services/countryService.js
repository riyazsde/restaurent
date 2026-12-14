import api from '../api/api';

const COUNTRY_ENDPOINT = '/admin/country';

class CountryService {
  async getAll() {
    try {
      const response = await api.get(`${COUNTRY_ENDPOINT}/getall`);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async create(country) {
    try {
      const response = await api.post(`${COUNTRY_ENDPOINT}/create`, country);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async update(country) {
    try {
      const response = await api.put(`${COUNTRY_ENDPOINT}/update`, country);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async delete(id) {
    try {
      const response = await api.delete(`${COUNTRY_ENDPOINT}/delete/${encodeURIComponent(id)}`);
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  handleError(error) {
    if (error.response) {
      return {
        message: error.response.data?.message || 'An error occurred',
        status: error.response.status,
        data: error.response.data
      };
    }
    if (error.request) {
      return { message: 'No response from server. Please check your connection.', status: 0 };
    }
    return { message: error.message || 'An unexpected error occurred', status: 0 };
  }
}

const countryService = new CountryService();
export default countryService;
