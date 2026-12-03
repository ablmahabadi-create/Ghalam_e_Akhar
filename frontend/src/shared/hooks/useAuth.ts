import { useEffect, useState, useCallback } from 'react'
import { axiosInstance } from '../api/client'
import { ApiResponse } from '../api/client'

export interface User {
  id: string
  name: string
  email: string
  role: 'user' | 'admin'
}

export interface AuthState {
  user: User | null
  isLoading: boolean
  isAuthenticated: boolean
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  const login = useCallback(async (email: string, password: string) => {
    try {
      const response = await axiosInstance.post<ApiResponse<User>>('/api/auth/login', { email, password })
      if (response.data.success && response.data.data) {
        localStorage.setItem('token', response.data.data.id)
        setUser(response.data.data)
        setIsAuthenticated(true)
      }
    } catch (error) {
      console.error('Login failed', error)
      throw error
    }
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('token')
    setUser(null)
    setIsAuthenticated(false)
  }, [])

  const fetchUser = useCallback(async () => {
    try {
      const response = await axiosInstance.get<ApiResponse<User>>('/api/auth/me')
      if (response.data.success && response.data.data) {
        setUser(response.data.data)
        setIsAuthenticated(true)
      }
    } catch (error) {
      console.error('Failed to fetch user', error)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchUser()
  }, [fetchUser])

  return { user, isLoading, isAuthenticated, login, logout }
}