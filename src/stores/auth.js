
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { jwtDecode } from 'jwt-decode'
import { decrypt, encrypt } from './encryption'

const secureStorage = {
    getItem: (name) => {
        const encryptedData = localStorage.getItem(name)

        if (!encryptedData) return null

        try {
            return decrypt(encryptedData)
        } catch {
            return null
        }
    },

    setItem: (name, value) => {
        const encryptedValue = encrypt(value)
        localStorage.setItem(name, encryptedValue)
    },

    removeItem: (name) => {
        localStorage.removeItem(name)
    }
}

export const useAuthStore = create(
    persist(
        (set, get) => ({
            token: null,
            user: null,

            setAuth: (data) => set({
                token: data.access_token,
                user: {
                    role: data.role,
                    username: data.username,
                    full_name: data.full_name
                }
            }),

            clearAuth: () => {
                set({
                    token: null,
                    user: null
                })

                useAuthStore.persist.clearStorage()
            },

            // Cek apakah token masih valid
            isTokenValid: () => {
                const token = get().token

                if (!token) return false

                try {
                    const decoded = jwtDecode(token)

                    if (!decoded.exp) return false

                    return decoded.exp * 1000 > Date.now()
                } catch {
                    return false
                }
            },

            // Cek autentikasi sekaligus validitas token
            isAuthenticated: () => {
                return get().isTokenValid()
            }
        }),
        {
            name: 'auth-storage',
            storage: createJSONStorage(() => secureStorage)
        }
    )
)
