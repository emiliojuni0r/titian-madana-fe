
import axios from 'axios'
import { jwtDecode } from 'jwt-decode'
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

// Cek apakah JWT expired
const isTokenExpired = (token) => {
    try {
        const decoded = jwtDecode(token)

        if (!decoded.exp) return true

        return decoded.exp * 1000 <= Date.now()
    } catch {
        return true
    }
}

// Logout handler
let isRedirecting = false

const logout = () => {
    if (isRedirecting) return

    isRedirecting = true

    useAuthStore.getState().clearAuth()

    router.navigate('/login')
}

// Request Interceptor
api.interceptors.request.use(
    (config) => {
        const token = useAuthStore.getState().token

        if (!token) {
            return config
        }

        // Cek expired sebelum request
        if (isTokenExpired(token)) {
            logout()

            return Promise.reject(
                new Error('Session expired. Please login again.')
            )
        }

        // Sisipkan token
        config.headers.Authorization = `Bearer ${token}`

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