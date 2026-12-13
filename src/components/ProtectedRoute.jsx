
import { useEffect } from 'react'
import { Navigate, Outlet } from 'react-router'
import { useAuthStore } from '@/stores/auth'

const ProtectedRoute = () => {
    const isAuthenticated = useAuthStore(
        (state) => state.isAuthenticated()
    )

    const clearAuth = useAuthStore(
        (state) => state.clearAuth
    )

    useEffect(() => {
        if (!isAuthenticated) {
            clearAuth()
        }
    }, [isAuthenticated, clearAuth])

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />
    }

    return <Outlet />
}

export default ProtectedRoute
