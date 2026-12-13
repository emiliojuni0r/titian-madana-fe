
import axios from 'axios'
import { useAuthStore } from '../stores/auth'
import { router } from '../router'

const resolveApiBaseUrl = () => {
    const raw = import.meta.env.VITE_API_URL

    if (!raw) return '/api'

    const trimmed = String(raw).replace(/\/+$/, '')

    if (trimmed.endsWith('/api')) return trimmed

    return `${trimmed}/api`
}

const api = axios.create({
    baseURL: resolveApiBaseUrl(),
    headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
    }
})

// Logout handler
const logout = () => {
    useAuthStore.getState().clearAuth()

    if (router.state.location.pathname !== '/login') {
        router.navigate('/login')
    }
}

// Request Interceptor
api.interceptors.request.use(
    (config) => {
        const auth = useAuthStore.getState()
        const token = auth.token

        // Jika token tersedia, validasi sebelum request
        if (token && !auth.isTokenValid()) {
            logout()

            return Promise.reject(
                new Error('Session expired. Please login again.')
            )
        }

        // Sisipkan token jika tersedia
        if (token) {
            config.headers.Authorization = `Bearer ${token}`
        }

        return config
    },
    (error) => Promise.reject(error)
)

// Response Interceptor
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            logout()
        }

        return Promise.reject(error)
    }
)

export default api
