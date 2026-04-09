import React, { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router'
import "../auth.form.scss"
import { useAuth } from '../hooks/useAuth'

const Login = () => {

    const { loading, handleLogin, error, clearError } = useAuth()
    const navigate = useNavigate()

    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")
    const [showPassword, setShowPassword] = useState(false)
    const [touched, setTouched] = useState({ email: false, password: false })

    const handleSubmit = async (e) => {
        e.preventDefault()
        const result = await handleLogin({ email, password })
        if (result.success) {
            navigate('/')
        }
    }

    useEffect(() => {
        if (error) {
            const timer = setTimeout(() => {
                clearError()
            }, 5000)
            return () => clearTimeout(timer)
        }
    }, [error, clearError])

    if (loading) {
        return (
            <main>
                <div className="form-container">
                    <div className="loading-spinner">
                        <div className="spinner"></div>
                        <h2>Signing in...</h2>
                    </div>
                </div>
            </main>
        )
    }

    return (
        <main>
            <div className="form-container">
                <div className="form-header">
                    <h2>Welcome Back</h2>
                    <p className="form-subtitle">Sign in to your account to continue</p>
                </div>

                {error && (
                    <div className="error-alert">
                        <svg className="error-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                            <circle cx="12" cy="12" r="10"></circle>
                            <line x1="12" y1="8" x2="12" y2="12"></line>
                            <line x1="12" y1="16" x2="12.01" y2="16"></line>
                        </svg>
                        <span>{error}</span>
                        <button className="error-close" onClick={clearError} type="button">✕</button>
                    </div>
                )}

                <form onSubmit={handleSubmit}>
                    <div className="input-group">
                        <label htmlFor="email">Email Address</label>
                        <input
                            onChange={(e) => { setEmail(e.target.value); clearError() }}
                            onBlur={() => setTouched({ ...touched, email: true })}
                            value={email}
                            type="email"
                            id="email"
                            name='email'
                            placeholder='you@example.com'
                            required
                        />
                    </div>

                    <div className="input-group">
                        <label htmlFor="password">Password</label>
                        <div className="password-input-wrapper">
                            <input
                                onChange={(e) => { setPassword(e.target.value); clearError() }}
                                onBlur={() => setTouched({ ...touched, password: true })}
                                value={password}
                                type={showPassword ? "text" : "password"}
                                id="password"
                                name='password'
                                placeholder='••••••••'
                                required
                            />
                            <button
                                type="button"
                                className="toggle-password"
                                onClick={() => setShowPassword(!showPassword)}
                                tabIndex="-1"
                            >
                                {showPassword ? (
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                                ) : (
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
                                )}
                            </button>
                        </div>
                    </div>

                    <button className='button primary-button' disabled={loading}>
                        {loading ? 'Signing in...' : 'Sign In'}
                    </button>
                </form>

                <div className="form-footer">
                    <p>Don't have an account? <Link to={"/register"}>Create one now</Link></p>
                </div>
            </div>
        </main>
    )
}

export default Login