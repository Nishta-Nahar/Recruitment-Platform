"use client"
import { useRouter } from "next/navigation"

export default function Home() {
    const router = useRouter()
    return (
        <div style={{
            minHeight: "100vh",
            background: "#f8f7f4",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "'DM Sans', sans-serif"
        }}>
            <div style={{ textAlign: "center", maxWidth: 480, padding: "0 24px" }}>
                <div style={{
                    width: 12, height: 12, borderRadius: "50%",
                    background: "linear-gradient(135deg, #6366f1, #10b981)",
                    margin: "0 auto 24px"
                }} />
                <h1 style={{
                    fontFamily: "'Sora', sans-serif",
                    fontSize: 42, fontWeight: 700,
                    color: "#0f0f0f", letterSpacing: "-1px",
                    lineHeight: 1.1, marginBottom: 16
                }}>
                    RecruitAI
                </h1>
                <p style={{
                    fontSize: 16, color: "#9ca3af",
                    marginBottom: 40, lineHeight: 1.6, fontWeight: 300
                }}>
                    AI-powered recruitment platform with automated ATS screening,
                    intelligent interviews, and real-time candidate evaluation.
                </p>
                <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
                    <button
                        onClick={() => router.push("/login")}
                        style={{
                            background: "#0f0f0f", color: "white",
                            border: "none", borderRadius: 10,
                            padding: "13px 32px", fontSize: 15,
                            fontWeight: 500, cursor: "pointer",
                            fontFamily: "'DM Sans', sans-serif"
                        }}
                    >
                        Login
                    </button>
                    <button
                        onClick={() => router.push("/register")}
                        style={{
                            background: "white", color: "#0f0f0f",
                            border: "1px solid #e5e7eb", borderRadius: 10,
                            padding: "13px 32px", fontSize: 15,
                            fontWeight: 500, cursor: "pointer",
                            fontFamily: "'DM Sans', sans-serif"
                        }}
                    >
                        Register
                    </button>
                </div>
            </div>
        </div>
    )
}