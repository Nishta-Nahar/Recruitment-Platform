"use client"

import { useState } from "react"
import { loginUser } from "../../services/api"
import { useRouter } from "next/navigation"

export default function Login() {
    const router = useRouter()

    const [form, setForm] = useState({
        email: "",
        password: ""
    })

    const [error, setError] = useState("") // For showing validation errors

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setForm({ ...form, [e.target.name]: e.target.value })
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        // ✅ Validation
        if (!form.email || !form.password) {
            setError("Please enter both email and password")
            return
        }

        try {
            const data = await loginUser(form)

            if (!data.token) {
                setError("Invalid login credentials")
                return
            }

            localStorage.setItem("token", data.token)
            localStorage.setItem("user", JSON.stringify(data.user))
            
            if (data.user.role === "admin") {
                router.push("/dashboard/admin")
            } else if (data.user.role === "hr") {
                router.push("/dashboard/hr")
            } else {
                router.push("/dashboard")
            }
        } catch (err: any) {
            setError(err.message || "Login failed")
        }
    }

    return (
        <div className="flex-center" style={{ height: "100vh" }}>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <h1>Login</h1>

                {error && <p style={{ color: "red" }}>{error}</p>}

                <input
                    name="email"
                    placeholder="Email"
                    value={form.email}
                    onChange={handleChange}
                />

                <input
                    name="password"
                    type="password"
                    placeholder="Password"
                    value={form.password}
                    onChange={handleChange}
                />

                <button type="submit" className="btn-primary">
                    Login
                </button>
            </form>
        </div>
    )
}