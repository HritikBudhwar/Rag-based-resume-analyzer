import axios from "axios"


const api = axios.create({
    baseURL: "http://localhost:3000",
    withCredentials: true
})

export async function register({ username, email, password }) {

    try {
        const response = await api.post('/api/auth/register', {
            username, email, password
        })

        return response.data

    } catch (err) {
        const errorMessage = err.response?.data?.message || err.message || 'Registration failed. Please try again.'
        throw new Error(errorMessage)
    }

}

export async function login({ email, password }) {

    try {

        const response = await api.post("/api/auth/login", {
            email, password
        })

        return response.data

    } catch (err) {
        const errorMessage = err.response?.data?.message || err.message || 'Invalid email or password. Please try again.'
        throw new Error(errorMessage)
    }

}

export async function logout() {
    try {

        const response = await api.get("/api/auth/logout")

        return response.data

    } catch (err) {
        const errorMessage = err.response?.data?.message || err.message || 'Logout failed'
        throw new Error(errorMessage)
    }
}

export async function getMe() {
    try {
        const response = await api.get("/api/auth/me")

        return response.data

    } catch (err) {
        const errorMessage = err.response?.data?.message || err.message || 'Failed to fetch user'
        throw new Error(errorMessage)
    }
}