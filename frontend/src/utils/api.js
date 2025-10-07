import axios from 'axios';

const API_BASE_URL = 'http://localhost:8008/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    console.log(`Making ${config.method?.toUpperCase()} request to ${config.url}`);
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    console.error('API Error:', error);
    return Promise.reject(error);
  }
);

export const reviewsAPI = {
  // Get all reviews from both sources
  getReviews: async () => {
    try {
      const [hostawayResponse, googleResponse] = await Promise.all([
        api.get('/reviews/hostaway'),
        api.get('/reviews/google')
      ]);
      
      return {
        data: {
          hostaway: hostawayResponse.data,
          google: googleResponse.data
        }
      };
    } catch (error) {
      console.error('Error fetching reviews:', error);
      throw error;
    }
  },
  
  // Get Hostaway reviews only
  getHostawayReviews: () => api.get('/reviews/hostaway'),
  
  // Get Google reviews only
  getGoogleReviews: () => api.get('/reviews/google'),
  
  // Get specific review by ID
  getReview: (id) => api.get(`/reviews/hostaway/${id}`),
};

export default api;
