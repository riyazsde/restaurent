import api from '../api/api';

class NewsletterService {
  async subscribe(email) {
    const response = await api.post(
      '/admin/newsletter/create',
      { Email: email },
      { headers: { 'Content-Type': 'application/json' } }
    );
    return response.data;
  }
}

export default new NewsletterService();
