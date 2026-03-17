"use client"

import { useState } from "react"
import { registerUser } from "../../services/api"
import { useRouter } from "next/navigation"

export default function Register() {
    const router = useRouter()

    const [form, setForm] = useState({
        name: "",
        email: "",
        password: "",
        role: "candidate"
    })
    const [error, setError] = useState("")

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setForm({ ...form, [e.target.name]: e.target.value })
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        if (!form.name || !form.email || !form.password) {
            setError("Please fill all fields")
            return
        }

        try {
            await registerUser(form)
            alert("Registered Successfully")
            router.push("/login")
        } catch (err: any) {
            setError(err.message || "Registration failed")
        }
    }

    return (
        <div className="flex-center">
            <form className="p-6 border rounded max-w-sm w-full flex flex-col gap-4" onSubmit={handleSubmit}>
                <h1 className="text-xl text-center">Register</h1>

                {error && <p className="text-red-500 text-center">{error}</p>}

                <input
                    name="name"
                    placeholder="Name"
                    value={form.name}
                    onChange={handleChange}
                    className="border p-2 w-full"
                />

                <input
                    name="email"
                    placeholder="Email"
                    value={form.email}
                    onChange={handleChange}
                    className="border p-2 w-full"
                />

                <input
                    name="password"
                    type="password"
                    placeholder="Password"
                    value={form.password}
                    onChange={handleChange}
                    className="border p-2 w-full"
                />

                <div style={{ position: "relative" }}>
                    <select
                        name="role"
                        value={form.role}
                        onChange={(e: any) => handleChange(e)}
                        className="border p-2 w-full"
                        style={{
                            appearance: "none",
                            WebkitAppearance: "none",
                            MozAppearance: "none",
                            paddingRight: "36px",
                            borderColor: "#d1d5db",
                            borderRadius: "6px",
                            fontSize: "14px",
                            outline: "none",
                            cursor: "pointer",
                            background: "white"
                        }}
                        onFocus={(e) => e.currentTarget.style.borderColor = "#2563eb"}
                        onBlur={(e) => e.currentTarget.style.borderColor = "#d1d5db"}
                    >
                        <option value="candidate">Candidate</option>
                        <option value="hr">HR Manager</option>
                    </select>
                    <div style={{ position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)", pointerEvents: "none", color: "#6b7280" }}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9" /></svg>
                    </div>
                </div>

                <button type="submit" style={{ background: "#2563eb", color: "white", borderRadius: "6px", border: "none", fontWeight: 500, fontSize: "14px", cursor: "pointer" }} className="p-2 w-full">
                    Register
                </button>
            </form>
        </div>
    )
}