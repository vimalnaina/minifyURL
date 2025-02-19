import axios from "axios";

// Create an Axios instance with a dynamic base URL
const axiosInstance = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  headers: {"Content-Type": "application/json"},
});

const handle403Error = () => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('isLoggedIn', 'false');
      window.location.href = '/';
    }
  };

// Response interceptor
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 403) {
        handle403Error();
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;
