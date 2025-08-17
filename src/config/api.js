// API Configuration
const API_CONFIG = {
  // Server configurations
  SERVERS: {
    LOCAL: 'http://localhost:5000',
    REMOTE: 'http://192.168.0.156:5000'
  },
  
  // Change this to switch between local and remote server
  BASE_URL: 'http://192.168.0.156:5000', // Currently set to your remote server
  
  // API endpoints
  ENDPOINTS: {
    EXTRACT_KEYPOINTS: '/api/extract_keypoints'
  }
};

// Helper function to switch server easily
API_CONFIG.useLocal = () => {
  API_CONFIG.BASE_URL = API_CONFIG.SERVERS.LOCAL;
};

API_CONFIG.useRemote = () => {
  API_CONFIG.BASE_URL = API_CONFIG.SERVERS.REMOTE;
};

export default API_CONFIG;
