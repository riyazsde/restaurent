import api from '../api/api';
import { API_ENDPOINTS } from '../utils/constants';

class ReportsService {
  /**
   * Get a period report with optional URL filters and normalize report field names.
   */
  async getReportByPeriod(period, customFilter = null, startDate = null, endDate = null) {
    const endpoints = {
      Today: API_ENDPOINTS.REPORTS_TODAY,
      'This Month': API_ENDPOINTS.REPORTS_MONTH,
      'Six Month': API_ENDPOINTS.REPORTS_SIX_MONTHS,
      'One Year': API_ENDPOINTS.REPORTS_ONE_YEAR
    };
    const endpoint = endpoints[period] || API_ENDPOINTS.REPORTS_TODAY;

    const params = {};
    if (customFilter) params.filter = customFilter;
    if (startDate && endDate) {
      params.start_date = startDate;
      params.end_date = endDate;
    }

    try {
      const response = await api.get(endpoint, { params });
      const body = response?.data;
      const periodData = body?.data && typeof body.data === 'object'
        ? body.data
        : body;
      if (!periodData || typeof periodData !== 'object') {
        throw new Error('The reports endpoint returned an invalid response.');
      }
      const topSellers = Array.isArray(periodData.TopSellers)
        ? periodData.TopSellers
        : Array.isArray(periodData.topSellers)
          ? periodData.topSellers
          : [];
      const payment = periodData.payment ?? periodData.paymentAmounts;

      return {
        ...periodData,
        ...(payment !== undefined ? { payment } : {}),
        TopSellers: topSellers
      };
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async getDashboard(filter = 'week') {
    try {
      const response = await api.get('/restaurant/reports/dashboard', {
        params: { filter }
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async getRestaurantDashboard(filter = 'this_week') {
    try {
      const response = await api.get('/restaurant/reports/restaurant-dashboard', {
        params: { filter }
      });
      return response.data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  async getDailyRestaurantReports() {
    return this.getReportByPeriod('Today');
  }

  handleError(error) {
    if (error.response) {
      return {
        message: error.response.data?.message || 'An error occurred',
        status: error.response.status,
        data: error.response.data
      };
    } else if (error.request) {
      return {
        message: 'No response from server. Please check your connection.',
        status: 0
      };
    } else {
      return {
        message: error.message || 'An unexpected error occurred',
        status: 0
      };
    }
  }
}

export default new ReportsService();