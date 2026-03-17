"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import { useParams } from "next/navigation"

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api"

type Phase = "loading" | "ready" | "generating" | "interview" | "submit_error" | "uploading" | "completed" | "invalid"

interface SessionData {
    candidateName: string
    jobTitle: string
    requiredSkills: string[]
    interviewId: string
    interviewDuration?: number
    fallbackQuestions?: string[]
}

export default function InterviewPage() {
    const { token } = useParams()
    const videoRef = useRef<HTMLVideoElement>(null)
    const streamRef = useRef<MediaStream | null>(null)
    const synthRef = useRef<SpeechSynthesis | null>(null)
    const recognRef = useRef<any>(null)
    const mediaRecorderRef = useRef<MediaRecorder | null>(null)
    const recordedChunksRef = useRef<Blob[]>([])
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const violationCooldowns = useRef<{ [key: string]: number }>({})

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
    const [browserWarning, setBrowserWarning] = useState(false)
    const [modelsLoaded, setModelsLoaded] = useState(false)
    const [timeLeft, setTimeLeft] = useState(0)

    // Re-attach stream when phase changes to interview
    useEffect(() => {
        if (phase === "interview" && videoRef.current && streamRef.current) {
            videoRef.current.srcObject = streamRef.current
            videoRef.current.play().catch(console.error)
        }
    }, [phase])

    // Load session
    useEffect(() => {
        if (!token) return
        const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        if (!SR) setBrowserWarning(true)

        fetch(`${API}/interview/session/${token}`)
            .then(r => r.json())
            .then(data => {
                if (data.error || data.status === "expired") { setPhase("invalid"); return }
                if (data.status === "completed") { setPhase("completed"); return }
                setSession(data)
                setTimeLeft((data.interviewDuration || 30) * 60)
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

    // Load face-api.js from CDN
    useEffect(() => {
        const script = document.createElement("script")
        script.src = "https://cdn.jsdelivr.net/npm/face-api.js@0.22.2/dist/face-api.min.js"
        script.async = true
        script.onload = async () => {
            try {
                const faceapi = (window as any).faceapi
                if (!faceapi) return
                const weightsUrl = "https://justadudewhohacks.github.io/face-api.js/models/"
                await Promise.all([
                    faceapi.nets.tinyFaceDetector.loadFromUri(weightsUrl),
                    faceapi.nets.faceLandmark68TinyNet.loadFromUri(weightsUrl)
                ])
                console.log("✓ Face detection models loaded")
                setModelsLoaded(true)
            } catch (err) {
                console.error("Face detection models failed to load:", err)
            }
        }
        document.head.appendChild(script)
        return () => { if (document.head.contains(script)) document.head.removeChild(script) }
    }, [])

    // Log violation
    const logViolation = useCallback(async (type: string) => {
        try {
            const res = await fetch(`${API}/interview/session/${token}/violation`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ type })
            }).then(r => r.json())

            setWarnings(res.warningCount || 0)
            const messages: Record<string, string> = {
                tab_switch: "⚠ Tab switching detected!",
                multiple_faces: "⚠ Multiple faces detected!",
                no_face: "⚠ No face detected — please look at the camera",
                head_movement: "⚠ Head turn detected — please look forward",
                eye_movement: "⚠ Eye movement detected — please look at the screen",
                phone_detected: "⚠ Mobile phone detected!"
            }
            setWarningMsg(messages[type] || "⚠ Suspicious activity detected")
            setTimeout(() => setWarningMsg(""), 4000)

            if (res.terminated) {
                setTerminated(true)
                stopAll()
            }
        } catch (err) {
            console.error("Violation log failed", err)
        }
    }, [token])

    const logViolationWithCooldown = useCallback((type: string) => {
        const now = Date.now()
        const last = violationCooldowns.current[type] || 0
        if (now - last < 8000) return
        violationCooldowns.current[type] = now
        logViolation(type)
    }, [logViolation])

    // Phone detection via orientation change
    useEffect(() => {
        const handler = () => {
            if (phase === "interview") logViolation("phone_detected")
        }
        window.addEventListener("orientationchange", handler)
        return () => window.removeEventListener("orientationchange", handler)
    }, [phase])

    // Face detection loop
    useEffect(() => {
        if (phase !== "interview" || !modelsLoaded || !videoRef.current || !canvasRef.current) return
        const faceapi = (window as any).faceapi
        if (!faceapi) return

        let consecutiveNoFaceCount = 0
        let faceWasPresentLastFrame = false

        const interval = setInterval(async () => {
            if (!videoRef.current || videoRef.current.paused || !canvasRef.current) return
            try {
                const ctx = canvasRef.current.getContext("2d")
                if (!ctx) return
                ctx.drawImage(videoRef.current, 0, 0, canvasRef.current.width, canvasRef.current.height)

                const detections = await faceapi
                    .detectAllFaces(canvasRef.current, new faceapi.TinyFaceDetectorOptions({
                        inputSize: 224,
                        scoreThreshold: 0.4
                    }))
                    .withFaceLandmarks()

                if (detections.length >= 2) {
                    logViolationWithCooldown("multiple_faces")
                    consecutiveNoFaceCount = 0
                    faceWasPresentLastFrame = true
                    return
                }

                if (detections.length === 0) {
                    consecutiveNoFaceCount++
                    if (faceWasPresentLastFrame) logViolationWithCooldown("phone_detected")
                    if (consecutiveNoFaceCount >= 2) {
                        logViolationWithCooldown("no_face")
                        consecutiveNoFaceCount = 0
                    }
                    faceWasPresentLastFrame = false
                    return
                }

                consecutiveNoFaceCount = 0
                faceWasPresentLastFrame = true

                const face = detections[0]
                const landmarks = face.landmarks
                const box = face.detection.box
                const videoHeight = videoRef.current.videoHeight || 480

                if ((box.height / videoHeight) * 100 < 15) logViolationWithCooldown("phone_detected")

                const noseTip = landmarks.getNose()[0]
                const faceCenter = box.x + box.width / 2
                const noseOffsetPercent = (Math.abs(noseTip.x - faceCenter) / (box.width / 2)) * 100
                if (noseOffsetPercent > 28) logViolationWithCooldown("head_movement")

                const leftEye = landmarks.getLeftEye()
                const rightEye = landmarks.getRightEye()
                const leftEyeX = leftEye.reduce((s: number, p: any) => s + p.x, 0) / leftEye.length
                const rightEyeX = rightEye.reduce((s: number, p: any) => s + p.x, 0) / rightEye.length
                const eyeCenterX = (leftEyeX + rightEyeX) / 2
                const eyeOffsetPercent = (Math.abs(eyeCenterX - faceCenter) / (box.width / 2)) * 100
                if (eyeOffsetPercent > 25) logViolationWithCooldown("eye_movement")

            } catch (err) {
                // Silent fail — never crash the interview
            }
        }, 3000)

        return () => clearInterval(interval)
    }, [phase, modelsLoaded, logViolationWithCooldown])

    // Countdown timer
    useEffect(() => {
        if (phase !== "interview" || timeLeft <= 0) return

        const timer = setInterval(() => {
            setTimeLeft(prev => {
                if (prev === 300) {
                    setWarningMsg("⚠ 5 minutes remaining!")
                    setTimeout(() => setWarningMsg(""), 5000)
                }
                if (prev <= 1) {
                    clearInterval(timer)
                    setWarningMsg("⚠ Time is up! Submitting interview...")
                    setTimeout(() => submitInterview(answers), 2000)
                    return 0
                }
                return prev - 1
            })
        }, 1000)

        return () => clearInterval(timer)
    }, [phase])

    const formatTime = (secs: number) => {
        const m = Math.floor(secs / 60).toString().padStart(2, "0")
        const s = (secs % 60).toString().padStart(2, "0")
        return `${m}:${s}`
    }

    const isLow = timeLeft < 300
    const isCritical = timeLeft < 60

    // Start interview
    const startInterview = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { width: 1280, height: 720, facingMode: "user" },
                audio: true
            })
            streamRef.current = stream
            if (videoRef.current) {
                videoRef.current.srcObject = stream
                videoRef.current.onloadedmetadata = () => {
                    videoRef.current?.play().catch(console.error)
                }
            }

            // Start recording
            try {
                const mediaRecorder = new MediaRecorder(stream, { mimeType: "video/webm" })
                mediaRecorderRef.current = mediaRecorder
                recordedChunksRef.current = []
                mediaRecorder.ondataavailable = (e) => {
                    if (e.data.size > 0) recordedChunksRef.current.push(e.data)
                }
                mediaRecorder.start(10000)
            } catch (recErr) {
                console.warn("MediaRecorder not supported, recording disabled", recErr)
            }
        } catch {
            alert("Camera and microphone access is required. Please allow access and try again.")
            return
        }

        await fetch(`${API}/interview/session/${token}/start`, { method: "PATCH" })
        setPhase("generating")

        // Fetch AI questions — now passes token so backend can read resume
        let qs: string[] = []
        try {
            const res = await fetch(`${API}/interview/questions/${token}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    jobTitle: session!.jobTitle,
                    skills: session!.requiredSkills,
                    candidateName: session!.candidateName
                })
            })
            const data = await res.json()
            qs = Array.isArray(data) ? data : (data.questions || [])
            console.log("Questions received:", qs.length)
        } catch (err) {
            console.error("Failed to fetch questions:", err)
        }

        // Fallback questions if AI fails
        if (qs.length === 0) {
            qs = [
                `Tell me about yourself and your background in ${session?.jobTitle}.`,
                `What experience do you have with ${session?.requiredSkills?.[0] || "your core skills"}?`,
                `Describe a project where you applied your skills to solve a real problem.`,
                `What is your strongest technical skill and how have you developed it?`,
                `Tell me about a time you faced a difficult challenge and how you handled it.`,
                `Why are you interested in this ${session?.jobTitle} role?`
            ]
        }

        setQuestions(qs)
        setPhase("interview")
        synthRef.current = window.speechSynthesis
        setTimeout(() => askQuestion(qs[0]), 1000)
    }

    const askQuestion = (question: string) => {
        if (!synthRef.current) return
        synthRef.current.cancel()
        const utt = new SpeechSynthesisUtterance(question)
        utt.rate = 0.95
        utt.pitch = 1
        utt.onstart = () => setIsSpeaking(true)
        utt.onend = () => { setIsSpeaking(false); startListening() }
        synthRef.current.speak(utt)
    }

    const startListening = () => {
        const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        if (!SR) return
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

    const saveAndNext = () => {
        if (recognRef.current) recognRef.current.stop()
        setIsListening(false)

        const newAnswers = [...answers, { question: questions[currentQ], answer: transcript || "(no answer)" }]
        setAnswers(newAnswers)
        setTranscript("")

        const next = currentQ + 1
        if (next < questions.length) {
            setCurrentQ(next)
            setTimeout(() => askQuestion(questions[next]), 800)
        } else {
            submitInterview(newAnswers)
        }
    }

    const submitInterview = async (finalAnswers: { question: string; answer: string }[]) => {
        stopAll()
        setPhase("loading")
        try {
            const res = await fetch(`${API}/interview/session/${token}/complete`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ answers: finalAnswers })
            })
            if (!res.ok) throw new Error("Submit failed")

            // Upload recording if available
            if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
                mediaRecorderRef.current.stop()
                await new Promise<void>((resolve) => {
                    mediaRecorderRef.current!.onstop = async () => {
                        try {
                            setPhase("uploading")
                            const blob = new Blob(recordedChunksRef.current, { type: "video/webm" })
                            const formData = new FormData()
                            formData.append("recording", blob, "interview.webm")
                            await fetch(`${API}/interview/session/${token}/upload-recording`, {
                                method: "POST",
                                body: formData
                            })
                        } catch (uploadErr) {
                            console.warn("Recording upload failed", uploadErr)
                        }
                        resolve()
                    }
                })
            }
            setPhase("completed")
        } catch (err) {
            console.error("Submit failed", err)
            setPhase("submit_error")
        }
    }

    const stopAll = () => {
        streamRef.current?.getTracks().forEach(t => t.stop())
        synthRef.current?.cancel()
        try { recognRef.current?.stop() } catch {}
    }

    const s = {
        center: {
            display: "flex", alignItems: "center", justifyContent: "center",
            minHeight: "100vh", background: "#f8f7f4", fontFamily: "'DM Sans', sans-serif"
        } as React.CSSProperties,
        box: {
            background: "#fff", border: "1px solid rgba(0,0,0,0.06)", borderRadius: 16,
            padding: 32, maxWidth: 440, width: "100%"
        } as React.CSSProperties,
        heading: { fontFamily: "'Sora', sans-serif" } as React.CSSProperties,
        muted: { color: "#9ca3af", fontSize: 14 } as React.CSSProperties,
    }

    const spinnerStyle = `
        @keyframes spin { to { transform: rotate(360deg); } }
        .spinner { width: 24px; height: 24px; border: 3px solid #e5e7eb; border-top-color: #6366f1; border-radius: 50%; animation: spin 0.7s linear infinite; display: inline-block; margin-bottom: 12px; }
    `

    if (phase === "loading") return (
        <div style={s.center}><p style={s.muted}>Loading interview session…</p></div>
    )

    if (phase === "generating") return (
        <div style={s.center}>
            <style>{spinnerStyle}</style>
            <div style={{ ...s.box, textAlign: "center" }}>
                <div className="spinner" />
                <h2 style={s.heading}>Generating Your Questions</h2>
                <p style={{ ...s.muted, marginTop: 8 }}>AI is reading your resume and preparing questions…</p>
            </div>
        </div>
    )

    if (phase === "uploading") return (
        <div style={s.center}>
            <style>{spinnerStyle}</style>
            <div style={{ ...s.box, textAlign: "center" }}>
                <div className="spinner" />
                <h2 style={s.heading}>Saving Recording</h2>
                <p style={{ ...s.muted, marginTop: 8 }}>Please wait while we upload your interview recording…</p>
            </div>
        </div>
    )

    if (phase === "invalid") return (
        <div style={s.center}>
            <div style={{ ...s.box, textAlign: "center" }}>
                <h2 style={s.heading}>Invalid Link</h2>
                <p style={{ ...s.muted, marginTop: 8 }}>This interview link is invalid or has expired.</p>
            </div>
        </div>
    )

    if (phase === "submit_error") return (
        <div style={s.center}>
            <div style={{ ...s.box, textAlign: "center" }}>
                <h2 style={{ ...s.heading, color: "#dc2626" }}>Submission Failed</h2>
                <p style={{ ...s.muted, marginTop: 8, marginBottom: 24 }}>There was an error saving your interview.</p>
                <button
                    onClick={() => submitInterview(answers)}
                    style={{
                        width: "100%", padding: "12px 0", borderRadius: 10,
                        background: "#0f0f0f", color: "#fff", fontSize: 14,
                        fontWeight: 600, border: "none", cursor: "pointer"
                    }}
                >
                    Retry Submission
                </button>
            </div>
        </div>
    )

    if (phase === "completed") return (
        <div style={s.center}>
            <div style={{ ...s.box, textAlign: "center" }}>
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2" style={{ margin: "0 auto 16px" }}>
                    <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <h2 style={s.heading}>Interview Completed</h2>
                <p style={{ ...s.muted, marginTop: 8, marginBottom: 24 }}>Your responses have been submitted. HR will review your results shortly.</p>
                <button
                    onClick={() => window.location.href = "/dashboard"}
                    style={{
                        width: "100%", padding: "12px 0", borderRadius: 10,
                        background: "#0f0f0f", color: "#fff", fontSize: 14, fontWeight: 600,
                        border: "none", cursor: "pointer", fontFamily: "inherit"
                    }}
                >
                    Go to Dashboard →
                </button>
            </div>
        </div>
    )

    if (terminated) return (
        <div style={s.center}>
            <div style={{ ...s.box, textAlign: "center" }}>
                <h2 style={{ ...s.heading, color: "#dc2626" }}>Interview Terminated</h2>
                <p style={{ ...s.muted, marginTop: 8 }}>Too many violations were detected. This session has been closed.</p>
            </div>
        </div>
    )

    if (phase === "ready") return (
        <div style={s.center}>
            <div style={{ ...s.box, textAlign: "left" }}>
                <h2 style={{ ...s.heading, marginBottom: 4, fontSize: 22 }}>AI Interview</h2>
                <p style={{ ...s.muted, marginBottom: 2 }}>Role: <strong style={{ color: "#0f0f0f" }}>{session?.jobTitle}</strong></p>
                <p style={{ ...s.muted, marginBottom: 16 }}>Candidate: <strong style={{ color: "#0f0f0f" }}>{session?.candidateName}</strong></p>

                <div style={{
                    display: "flex", alignItems: "center", gap: 8,
                    background: "#fefce8", border: "1px solid #fde68a",
                    borderRadius: 10, padding: "10px 14px", fontSize: 13,
                    color: "#92400e", marginBottom: 16
                }}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                        <circle cx="12" cy="12" r="10" />
                        <polyline points="12 6 12 12 16 14" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    Time limit: <strong>{session?.interviewDuration || 30} minutes</strong>
                </div>

                {browserWarning && (
                    <div style={{ background: "#fffbeb", color: "#d97706", border: "1px solid #fde68a", padding: "10px 14px", borderRadius: 8, fontSize: 13, marginBottom: 16 }}>
                        Please use Google Chrome for best voice recognition support.
                    </div>
                )}

                <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 10, padding: "14px 16px", fontSize: 13, color: "#1e40af" }}>
                    <p style={{ fontWeight: 600, marginBottom: 6 }}>Before starting:</p>
                    <ul style={{ paddingLeft: 16, margin: 0 }}>
                        <li style={{ marginTop: 3 }}>Allow camera and microphone access</li>
                        <li style={{ marginTop: 3 }}>Stay in a well-lit, quiet room</li>
                        <li style={{ marginTop: 3 }}>Do not switch tabs during the interview</li>
                        <li style={{ marginTop: 3 }}>Keep your phone away — phone detection is active</li>
                        <li style={{ marginTop: 3 }}>Speak clearly when answering each question</li>
                    </ul>
                </div>

                <button
                    onClick={startInterview}
                    style={{
                        marginTop: 20, width: "100%", padding: "13px 0", borderRadius: 10,
                        background: "#0f0f0f", color: "#fff", fontSize: 14, fontWeight: 600,
                        border: "none", cursor: "pointer", fontFamily: "inherit"
                    }}
                >
                    Start Interview →
                </button>

                {!modelsLoaded && (
                    <p style={{ fontSize: 12, color: "#9ca3af", textAlign: "center", marginTop: 10 }}>
                        Loading verification models…
                    </p>
                )}
            </div>
        </div>
    )

    // Active interview
    return (
        <div style={{ display: "flex", height: "100vh", width: "100vw", overflow: "hidden", fontFamily: "'DM Sans', sans-serif" }}>

            {/* Warning toast */}
            {warningMsg && (
                <div style={{
                    position: "fixed", top: 20, left: "50%", transform: "translateX(-50%)", zIndex: 100,
                    background: "#ef4444", color: "#fff", padding: "12px 24px", borderRadius: 10,
                    fontSize: 14, fontWeight: 600, boxShadow: "0 4px 12px rgba(239,68,68,0.4)",
                    fontFamily: "'Sora', sans-serif"
                }}>
                    {warningMsg}
                </div>
            )}

            {/* Left panel — question and transcript */}
            <div style={{ flex: 1, background: "#f8f7f4", padding: "40px 48px", display: "flex", flexDirection: "column", overflow: "auto" }}>
                <p style={{ fontSize: 12, color: "#6366f1", fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase", marginBottom: 12 }}>
                    Question {currentQ + 1} of {questions.length}
                </p>

                {/* Progress bar */}
                <div style={{ height: 4, background: "#e5e7eb", borderRadius: 99, marginBottom: 20, overflow: "hidden" }}>
                    <div style={{
                        height: "100%", borderRadius: 99, background: "#6366f1",
                        width: `${((currentQ + 1) / questions.length) * 100}%`,
                        transition: "width 0.4s ease"
                    }} />
                </div>

                <h2 style={{ fontFamily: "'Sora', sans-serif", fontSize: 26, lineHeight: 1.5, color: "#0f0f0f", margin: 0, marginBottom: 20 }}>
                    {questions[currentQ]}
                </h2>

                <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                        <div style={{
                            width: 12, height: 12, borderRadius: "50%",
                            background: isSpeaking ? "#6366f1" : isListening ? "#ef4444" : "#94a3b8",
                            boxShadow: isListening ? "0 0 0 4px rgba(239,68,68,0.2)" : "none",
                            transition: "all 0.3s"
                        }} />
                        <span style={{ fontSize: 14, color: isListening ? "#ef4444" : "#475569", fontWeight: 600 }}>
                            {isSpeaking ? "AI is speaking..." : isListening ? "● Recording" : "Processing..."}
                        </span>
                    </div>

                    <div style={{
                        flex: 1, background: "#fff", border: "1px solid rgba(0,0,0,0.06)", borderRadius: 16,
                        padding: 24, overflowY: "auto", fontSize: 15, lineHeight: 1.6, color: "#334155",
                        minHeight: 200
                    }}>
                        {transcript || <span style={{ color: "#94a3b8", fontStyle: "italic" }}>Begin speaking when the AI finishes...</span>}
                    </div>

                    {transcript.length > 0 && (
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10 }}>
                            <span style={{ fontSize: 12, color: "#64748b" }}>
                                {transcript.trim().split(/\s+/).filter(w => w.length > 0).length} words
                            </span>
                            <button
                                onClick={() => {
                                    if (recognRef.current) recognRef.current.stop()
                                    setTranscript("")
                                    setTimeout(startListening, 300)
                                }}
                                disabled={isSpeaking}
                                style={{
                                    background: "transparent", border: "1px solid #cbd5e1", color: "#475569",
                                    padding: "6px 12px", borderRadius: 6, fontSize: 12, fontWeight: 600,
                                    cursor: isSpeaking ? "not-allowed" : "pointer", fontFamily: "inherit"
                                }}
                            >
                                Retake Answer
                            </button>
                        </div>
                    )}
                </div>

                <button
                    onClick={saveAndNext}
                    disabled={isSpeaking}
                    style={{
                        marginTop: 24, width: "100%", padding: "16px 0", borderRadius: 10,
                        background: isSpeaking ? "#cbd5e1" : "#0f0f0f",
                        color: isSpeaking ? "#94a3b8" : "#fff", fontSize: 15, fontWeight: 600,
                        border: "none", cursor: isSpeaking ? "not-allowed" : "pointer",
                        transition: "background 0.2s", fontFamily: "inherit"
                    }}
                >
                    {currentQ < questions.length - 1 ? "Next Question →" : "Submit Interview ✓"}
                </button>
            </div>

            {/* Right panel — camera */}
            <div style={{
                position: "relative", background: "#111",
                width: 380, height: 480,
                marginTop: "auto", marginBottom: 40, marginRight: 24,
                overflow: "hidden", borderRadius: 16,
                border: "2px solid rgba(255,255,255,0.1)",
                display: "flex", alignItems: "center", justifyContent: "center",
                flexShrink: 0
            }}>
                {/* Camera header overlay */}
                <div style={{
                    position: "absolute", top: 0, left: 0, right: 0, zIndex: 10,
                    background: "linear-gradient(to bottom, rgba(0,0,0,0.6), transparent)",
                    padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "flex-start"
                }}>
                    <div>
                        <h3 style={{ fontFamily: "'Sora', sans-serif", color: "#fff", margin: 0, fontSize: 13 }}>
                            {session?.candidateName}
                        </h3>
                        <p style={{ color: "rgba(255,255,255,0.6)", fontSize: 11, margin: "2px 0 0" }}>
                            {session?.jobTitle}
                        </p>
                    </div>
                    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                        {/* Countdown timer */}
                        <span style={{
                            background: isCritical ? "rgba(220,38,38,0.8)" : isLow ? "rgba(245,158,11,0.8)" : "rgba(0,0,0,0.5)",
                            color: "white", padding: "4px 8px", borderRadius: 6,
                            fontSize: 12, fontWeight: 700, fontFamily: "monospace",
                            transition: "background 0.3s"
                        }}>
                            ⏱ {formatTime(timeLeft)}
                        </span>
                        {/* Warnings */}
                        <span style={{
                            background: warnings > 0 ? "rgba(239,68,68,0.2)" : "rgba(255,255,255,0.1)",
                            color: warnings > 0 ? "#fca5a5" : "#fff",
                            border: `1px solid ${warnings > 0 ? "rgba(239,68,68,0.5)" : "rgba(255,255,255,0.2)"}`,
                            padding: "4px 8px", borderRadius: 6, fontSize: 11, fontWeight: 600
                        }}>
                            {warnings}/10
                        </span>
                        {/* Detection status */}
                        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                            <div style={{
                                width: 6, height: 6, borderRadius: "50%",
                                background: modelsLoaded ? "#22c55e" : "#f59e0b"
                            }} />
                            <span style={{ color: "#fff", fontSize: 10, fontWeight: 500 }}>
                                {modelsLoaded ? "Active" : "Loading"}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Live video feed */}
                <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    style={{
                        width: "100%", height: "100%", objectFit: "cover",
                        display: "block", transform: "scaleX(-1)",
                        position: "absolute", top: 0, left: 0
                    }}
                />

                {/* Hidden canvas for face detection */}
                <canvas
                    ref={canvasRef}
                    style={{ display: "none" }}
                    width={640}
                    height={480}
                />
            </div>
        </div>
    )
}