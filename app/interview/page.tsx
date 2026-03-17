"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import { useParams } from "next/navigation"

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api"

type Phase = "loading" | "ready" | "interview" | "submitting" | "completed" | "invalid" | "terminated"

interface SessionData {
    candidateName: string
    jobTitle: string
    requiredSkills: string[]
}

export default function InterviewPage() {
    const params = useParams()
    const token = params.token as string

    const videoRef = useRef<HTMLVideoElement>(null)
    const streamRef = useRef<MediaStream | null>(null)
    const synthRef = useRef<SpeechSynthesis | null>(null)
    const recognRef = useRef<any>(null)

    const [phase, setPhase] = useState<Phase>("loading")
    const [session, setSession] = useState<SessionData | null>(null)
    const [questions, setQuestions] = useState<string[]>([])
    const [currentQ, setCurrentQ] = useState(0)
    const [answers, setAnswers] = useState<{ question: string; answer: string }[]>([])
    const [transcript, setTranscript] = useState("")
    const [isListening, setIsListening] = useState(false)
    const [isSpeaking, setIsSpeaking] = useState(false)
    const [warnings, setWarnings] = useState(0)
    const [warningMsg, setWarningMsg] = useState("")
    const [terminated, setTerminated] = useState(false)

    // Load session
    useEffect(() => {
        fetch(`${API}/interview/session/${token}`)
            .then(r => r.json())
            .then(data => {
                if (data.error) { setPhase("invalid"); return }
                if (data.status === "completed") { setPhase("completed"); return }
                if (data.status === "expired") { setPhase("invalid"); return }
                setSession(data)
                setPhase("ready")
            })
            .catch(() => setPhase("invalid"))
    }, [token])

    // Tab switch detection
    useEffect(() => {
        const handler = () => {
            if (document.hidden && phase === "interview") logViolation("tab_switch")
        }
        document.addEventListener("visibilitychange", handler)
        return () => document.removeEventListener("visibilitychange", handler)
    }, [phase])

    const logViolation = useCallback(async (type: string) => {
        try {
            const res = await fetch(`${API}/interview/session/${token}/violation`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ type })
            }).then(r => r.json())

            setWarnings(res.warningCount)
            const msgs: Record<string, string> = {
                tab_switch: "⚠ Tab switching detected!",
                multiple_faces: "⚠ Multiple faces detected!",
                no_face: "⚠ No face detected — look at the camera",
                phone_detected: "⚠ Mobile phone detected!"
            }
            setWarningMsg(msgs[type] || "⚠ Suspicious activity detected")
            setTimeout(() => setWarningMsg(""), 4000)

            if (res.terminated) {
                setTerminated(true)
                stopAll()
                setPhase("terminated")
            }
        } catch { }
    }, [token])

    const startInterview = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
            streamRef.current = stream
            if (videoRef.current) videoRef.current.srcObject = stream
        } catch {
            alert("Camera and microphone access is required to proceed.")
            return
        }

        await fetch(`${API}/interview/session/${token}/start`, { method: "PATCH" })

        const qs: string[] = await fetch(`${API}/interview/questions`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                jobTitle: session!.jobTitle,
                skills: session!.requiredSkills,
                candidateName: session!.candidateName
            })
        }).then(r => r.json())

        setQuestions(qs)
        setPhase("interview")
        synthRef.current = window.speechSynthesis
        setTimeout(() => speakQuestion(qs[0]), 800)
    }

    const speakQuestion = (question: string) => {
        if (!synthRef.current) return
        synthRef.current.cancel()
        const utt = new SpeechSynthesisUtterance(question)
        utt.rate = 0.92
        utt.pitch = 1
        utt.onstart = () => { setIsSpeaking(true); setIsListening(false) }
        utt.onend = () => { setIsSpeaking(false); beginListening() }
        synthRef.current.speak(utt)
    }

    const beginListening = () => {
        const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        if (!SR) return
        if (recognRef.current) recognRef.current.stop()

        const recog = new SR()
        recognRef.current = recog
        recog.continuous = true
        recog.interimResults = true
        recog.lang = "en-US"
        recog.onresult = (e: any) => {
            const text = Array.from(e.results).map((r: any) => r[0].transcript).join("")
            setTranscript(text)
        }
        recog.start()
        setIsListening(true)
    }

    const handleNext = () => {
        if (recognRef.current) recognRef.current.stop()
        setIsListening(false)

        const saved = [...answers, { question: questions[currentQ], answer: transcript || "(no answer)" }]
        setAnswers(saved)
        setTranscript("")

        const next = currentQ + 1
        if (next < questions.length) {
            setCurrentQ(next)
            setTimeout(() => speakQuestion(questions[next]), 600)
        } else {
            submitInterview(saved)
        }
    }

    const submitInterview = async (finalAnswers: typeof answers) => {
        stopAll()
        setPhase("submitting")
        try {
            await fetch(`${API}/interview/session/${token}/complete`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ answers: finalAnswers })
            })
        } catch { }
        setPhase("completed")
    }

    const stopAll = () => {
        streamRef.current?.getTracks().forEach(t => t.stop())
        synthRef.current?.cancel()
        try { recognRef.current?.stop() } catch { }
    }

    // ── Screens ──────────────────────────────────────────────────

    if (phase === "loading") return (
        <div className="flex-center full-height">
            <p className="muted">Loading your interview session…</p>
        </div>
    )

    if (phase === "invalid") return (
        <div className="flex-center full-height">
            <div className="card text-center" style={{ maxWidth: 400 }}>
                <h2>Invalid link</h2>
                <p className="muted" style={{ marginTop: 8 }}>
                    This interview link is invalid or has expired.
                </p>
            </div>
        </div>
    )

    if (phase === "completed") return (
        <div className="flex-center full-height">
            <div className="card text-center" style={{ maxWidth: 440 }}>
                <div style={{ fontSize: 48, marginBottom: 16 }}>✅</div>
                <h2>Interview Submitted</h2>
                <p className="muted" style={{ marginTop: 8 }}>
                    Your responses have been recorded. The HR team will review your results and get back to you shortly.
                </p>
            </div>
        </div>
    )

    if (phase === "submitting") return (
        <div className="flex-center full-height">
            <div className="card text-center" style={{ maxWidth: 400 }}>
                <p className="muted">Analysing your responses with AI…</p>
                <p className="muted" style={{ marginTop: 8, fontSize: 13 }}>Please wait, this may take a moment.</p>
            </div>
        </div>
    )

    if (phase === "terminated") return (
        <div className="flex-center full-height">
            <div className="card text-center" style={{ maxWidth: 440 }}>
                <div style={{ fontSize: 48, marginBottom: 16 }}>🚫</div>
                <h2 style={{ color: "var(--danger, #dc2626)" }}>Interview Terminated</h2>
                <p className="muted" style={{ marginTop: 8 }}>
                    Too many violations were detected. This session has been closed and recorded.
                </p>
            </div>
        </div>
    )

    if (phase === "ready") return (
        <div className="flex-center full-height" style={{ background: "#f8f7f4" }}>
            <div className="card" style={{ maxWidth: 480, width: "100%" }}>
                <h2>AI Interview</h2>
                <p className="muted" style={{ marginTop: 6 }}>
                    Role: <strong>{session?.jobTitle}</strong>
                </p>
                <p className="muted">Candidate: <strong>{session?.candidateName}</strong></p>

                <div style={{
                    marginTop: 20, background: "#eff6ff",
                    border: "1px solid #bfdbfe", borderRadius: 10,
                    padding: "14px 16px", fontSize: 13.5, color: "#1e40af"
                }}>
                    <strong>Before you begin:</strong>
                    <ul style={{ paddingLeft: 18, marginTop: 8, lineHeight: 2 }}>
                        <li>Allow camera and microphone when prompted</li>
                        <li>Stay in a well-lit, quiet environment</li>
                        <li>Do not switch browser tabs during the interview</li>
                        <li>Speak clearly — your voice will be transcribed</li>
                        <li>Click "Next" when you finish each answer</li>
                    </ul>
                </div>

                <button
                    onClick={startInterview}
                    style={{
                        marginTop: 24, width: "100%",
                        background: "#6366f1", color: "white",
                        border: "none", borderRadius: 10,
                        padding: "13px 0", fontSize: 15,
                        fontWeight: 500, cursor: "pointer"
                    }}
                >
                    Start Interview →
                </button>
            </div>
        </div>
    )

    // Active interview
    return (
        <div style={{
            display: "grid", gridTemplateColumns: "1fr 1fr",
            height: "100vh", background: "#0f0f0f", position: "relative"
        }}>
            {/* Warning toast */}
            {warningMsg && (
                <div style={{
                    position: "fixed", top: 24, left: "50%",
                    transform: "translateX(-50%)",
                    background: "#dc2626", color: "white",
                    padding: "12px 28px", borderRadius: 12,
                    fontWeight: 500, zIndex: 9999, fontSize: 14,
                    boxShadow: "0 4px 20px rgba(220,38,38,0.4)"
                }}>
                    {warningMsg}
                </div>
            )}

            {/* Left — camera */}
            <div style={{ position: "relative", background: "#1a1a1a", overflow: "hidden" }}>
                <video
                    ref={videoRef} autoPlay muted playsInline
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />

                {/* Status pill */}
                <div style={{
                    position: "absolute", bottom: 24, left: "50%",
                    transform: "translateX(-50%)",
                    background: "rgba(0,0,0,0.6)", color: "white",
                    padding: "8px 18px", borderRadius: 20, fontSize: 13,
                    display: "flex", alignItems: "center", gap: 8
                }}>
                    <span style={{
                        width: 8, height: 8, borderRadius: "50%",
                        background: isListening ? "#ef4444" : "#555",
                        animation: isListening ? "pulse 1s infinite" : "none"
                    }} />
                    {isSpeaking ? "AI is speaking…" : isListening ? "Listening…" : ""}
                </div>

                {/* Warnings */}
                <div style={{
                    position: "absolute", top: 16, right: 16,
                    background: warnings > 5 ? "rgba(220,38,38,0.8)" : "rgba(0,0,0,0.6)",
                    color: "#fbbf24", fontSize: 12,
                    padding: "4px 12px", borderRadius: 20
                }}>
                    Warnings: {warnings}/10
                </div>
            </div>

            {/* Right — Q&A */}
            <div style={{
                background: "#fff", padding: "48px 40px",
                display: "flex", flexDirection: "column", gap: 24,
                overflowY: "auto"
            }}>
                <div style={{ fontSize: 12, color: "#9ca3af", fontWeight: 500 }}>
                    Question {currentQ + 1} of {questions.length}
                </div>

                {/* Progress bar */}
                <div style={{ height: 4, background: "#f3f4f6", borderRadius: 99 }}>
                    <div style={{
                        height: "100%", borderRadius: 99,
                        background: "#6366f1",
                        width: `${((currentQ + 1) / questions.length) * 100}%`,
                        transition: "width 0.4s ease"
                    }} />
                </div>

                <div style={{ fontSize: 22, fontWeight: 600, color: "#0f0f0f", lineHeight: 1.4 }}>
                    {questions[currentQ]}
                </div>

                <div style={{
                    flex: 1, border: "1.5px solid #e5e7eb", borderRadius: 12,
                    padding: 20, fontSize: 15, lineHeight: 1.7,
                    color: transcript ? "#374151" : "#d1d5db",
                    minHeight: 160, background: "#fafafa"
                }}>
                    {transcript || "Your answer will appear here as you speak…"}
                </div>

                <button
                    onClick={handleNext}
                    disabled={isSpeaking}
                    style={{
                        background: isSpeaking ? "#e5e7eb" : "#0f0f0f",
                        color: isSpeaking ? "#9ca3af" : "white",
                        border: "none", borderRadius: 10,
                        padding: "14px 0", fontSize: 15,
                        fontWeight: 500, cursor: isSpeaking ? "not-allowed" : "pointer",
                        transition: "all 0.2s"
                    }}
                >
                    {currentQ < questions.length - 1 ? "Next Question →" : "Submit Interview ✓"}
                </button>

                <p style={{ fontSize: 12, color: "#d1d5db", textAlign: "center" }}>
                    Do not switch tabs — violations are recorded
                </p>
            </div>

            <style>{`
                @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.3} }
            `}</style>
        </div>
    )
}