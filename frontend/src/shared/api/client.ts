import axios, { AxiosInstance, AxiosRequestConfig } from 'axios'

const API_BASE_URL = 'http://localhost:5000'

const axiosInstance: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
})

// Request interceptor for adding auth token
axiosInstance.interceptors.request.use(
  (config) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor for handling errors
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Handle unauthorized - could redirect to login
      console.error('Unauthorized access', error)
    }
    return Promise.reject(error)
  }
)

export { axiosInstance }
export type { AxiosRequestConfig }

export interface ApiResponse<T = any> {
  success: boolean
  data?: T
  message?: string
  error?: string
}