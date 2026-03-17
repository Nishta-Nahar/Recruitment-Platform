"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import { useParams } from "next/navigation"
import Script from "next/script"

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api"

type Phase = "loading" | "ready" | "generating" | "interview" | "submit_error" | "uploading" | "completed" | "invalid"

interface SessionData {
    candidateName: string
    jobTitle: string
    requiredSkills: string[]
    interviewId: string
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
    const violationCooldowns = useRef<{[key: string]: number}>({})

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

    // New states for Final Enhancements
    const [camError, setCamError] = useState("")
    const [modelsLoaded, setModelsLoaded] = useState(false)
    const [timerSecs, setTimerSecs] = useState(0)

    // Handle cases where the stream is assigned before the component fully mounts
    useEffect(() => {
        if (phase === "interview" && videoRef.current && streamRef.current) {
            videoRef.current.srcObject = streamRef.current
            videoRef.current.play().catch(console.error)
        }
    }, [phase])

    // ── Load session ──────────────────────────────────────────────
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
                setPhase("ready")
            })
            .catch(() => setPhase("invalid"))
    }, [token])

    // ── Tab switch detection ──────────────────────────────────────
    useEffect(() => {
        const handler = () => {
            if (document.hidden && phase === "interview") {
                console.log("📱 Tab switched detected")
                logViolation("tab_switch")
            }
        }
        document.addEventListener("visibilitychange", handler)
        return () => document.removeEventListener("visibilitychange", handler)
    }, [phase])

    // ── Load Face API script dynamically ──────────────────────────
    useEffect(() => {
        const script = document.createElement("script")
        script.src = "https://cdn.jsdelivr.net/npm/face-api.js@0.22.2/dist/face-api.min.js"
        script.async = true
        script.onload = async () => {
            try {
                console.log("✓ Face API script loaded")
                const faceapi = (window as any).faceapi
                if (!faceapi) {
                    console.warn("Face API not available after script load")
                    return
                }

                // Load model weights
                const weightsUrl = "https://justadudewhohacks.github.io/face-api.js/models/"
                console.log("Loading models from:", weightsUrl)

                await Promise.all([
                    faceapi.nets.tinyFaceDetector.loadFromUri(weightsUrl),
                    faceapi.nets.faceLandmark68TinyNet.loadFromUri(weightsUrl)
                ])

                console.log("✓ Models loaded successfully")
                setModelsLoaded(true)
            } catch (err) {
                console.error("❌ Failed to load face detection models:", err)
                // Continue without face detection
            }
        }
        script.onerror = () => {
            console.error("❌ Failed to load Face API script")
        }
        document.head.appendChild(script)

        return () => {
            // Cleanup: remove script tag if component unmounts
            if (document.head.contains(script)) {
                document.head.removeChild(script)
            }
        }
    }, [])

    // ── Log violation to backend ──────────────────────────────────
    const logViolation = useCallback(async (type: string) => {
        try {
            const res = await fetch(`${API}/interview/session/${token}/violation`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ type })
            }).then(r => r.json())

            setWarnings(res.warningCount || (warnings + 1))
            showWarning(getWarningMessage(type))

            if (res.terminated) {
                setTerminated(true)
                stopAll()
            }
        } catch (err) {
            console.error("Violation log failed", err)
        }
    }, [token, warnings])

    const logViolationWithCooldown = useCallback((type: string) => {
        const now = Date.now()
        const last = violationCooldowns.current[type] || 0
        if (now - last < 8000) return // 8 second cooldown per type
        violationCooldowns.current[type] = now
        console.log(`⚠️ Violation detected: ${type}`)
        logViolation(type)
    }, [logViolation])

    // ── Phone detection (orientation change on mobile) ────────────
    useEffect(() => {
        const handler = () => {
            if (phase === "interview") {
                console.log("📱 Orientation changed (mobile device)")
                logViolation("phone_detected")
            }
        }
        window.addEventListener("orientationchange", handler)
        return () => window.removeEventListener("orientationchange", handler)
    }, [phase])

    const getWarningMessage = (type: string) => ({
        tab_switch: "⚠ Tab switching detected!",
        multiple_faces: "⚠ Multiple faces detected!",
        no_face: "⚠ No face detected — please look at the camera",
        head_movement: "⚠ Head turn detected — please look forward",
        eye_movement: "⚠ Eye movement detected — please look at the screen",
        phone_detected: "⚠ Mobile phone detected!"
    }[type] || "⚠ Suspicious activity detected")

    const showWarning = (msg: string) => {
        setWarningMsg(msg)
        setTimeout(() => setWarningMsg(""), 4000)
    }

    // ── Face Detection Loop (3 second intervals) ──────────────────
    useEffect(() => {
        if (phase !== "interview" || !modelsLoaded || !videoRef.current || !canvasRef.current) return

        const faceapi = (window as any).faceapi
        if (!faceapi) {
            console.warn("Face API not available in detection loop")
            return
        }

        let consecutiveNoFaceCount = 0
        let faceWasPresentLastFrame = false

        const interval = setInterval(async () => {
            if (!videoRef.current || videoRef.current.paused || videoRef.current.ended || !canvasRef.current) return

            try {
                // Draw current video frame to canvas
                const ctx = canvasRef.current.getContext("2d")
                if (!ctx) return
                ctx.drawImage(videoRef.current, 0, 0, canvasRef.current.width, canvasRef.current.height)

                // Run face detection with TinyFaceDetector
                const detections = await faceapi
                    .detectAllFaces(canvasRef.current, new faceapi.TinyFaceDetectorOptions({
                        inputSize: 224,
                        scoreThreshold: 0.5
                    }))
                    .withFaceLandmarks()

                // Detection 1: Multiple faces (>= 2)
                if (detections.length >= 2) {
                    console.log("❌ Multiple faces detected:", detections.length)
                    logViolationWithCooldown("multiple_faces")
                    consecutiveNoFaceCount = 0
                    faceWasPresentLastFrame = true
                    return
                }

                // Detection 2: No face (0 faces for 2 consecutive checks)
                if (detections.length === 0) {
                    consecutiveNoFaceCount++
                    console.log("No face count:", consecutiveNoFaceCount)

                    // Detection 5 part: Face disappeared (was present, now gone)
                    if (faceWasPresentLastFrame) {
                        console.log("❌ Face disappeared - possible phone obstruction")
                        logViolationWithCooldown("phone_detected")
                    }

                    if (consecutiveNoFaceCount >= 2) {
                        console.log("❌ No face detected for 2 consecutive checks (6 seconds)")
                        logViolationWithCooldown("no_face")
                        consecutiveNoFaceCount = 0
                    }
                    faceWasPresentLastFrame = false
                    return
                }

                // Face is detected
                consecutiveNoFaceCount = 0
                faceWasPresentLastFrame = true

                const face = detections[0]
                const landmarks = face.landmarks
                const box = face.detection.box
                const videoHeight = videoRef.current.videoHeight || 480

                // Detection 5 part: Phone detection by face size
                const faceHeightPercent = (box.height / videoHeight) * 100
                if (faceHeightPercent < 15) {
                    console.log("❌ Face too small - possible phone held up. Height %:", faceHeightPercent)
                    logViolationWithCooldown("phone_detected")
                }

                // Detection 3: Head movement (nose position)
                // Landmark 30 is nose tip
                const noseLandmarks = landmarks.getNose()
                const noseTip = noseLandmarks[0] // Index 0 is the nose tip

                const faceCenter = box.x + box.width / 2
                const noseX = noseTip.x
                const horizontalOffset = Math.abs(noseX - faceCenter)
                const offsetPercent = (horizontalOffset / (box.width / 2)) * 100

                if (offsetPercent > 28) {
                    console.log("❌ Head movement detected. Nose offset:", offsetPercent.toFixed(1) + "%")
                    logViolationWithCooldown("head_movement")
                }

                // Detection 4: Eye gaze (eye centers shifted horizontally)
                // Left eye landmarks: points 36-41
                const leftEyeLandmarks = landmarks.getLeftEye()
                const leftEyeCenter = {
                    x: leftEyeLandmarks.reduce((sum, p) => sum + p.x, 0) / leftEyeLandmarks.length,
                    y: leftEyeLandmarks.reduce((sum, p) => sum + p.y, 0) / leftEyeLandmarks.length
                }

                // Right eye landmarks: points 42-47
                const rightEyeLandmarks = landmarks.getRightEye()
                const rightEyeCenter = {
                    x: rightEyeLandmarks.reduce((sum, p) => sum + p.x, 0) / rightEyeLandmarks.length,
                    y: rightEyeLandmarks.reduce((sum, p) => sum + p.y, 0) / rightEyeLandmarks.length
                }

                // Average eye center
                const eyeCenterX = (leftEyeCenter.x + rightEyeCenter.x) / 2
                const eyeHorizontalOffset = Math.abs(eyeCenterX - faceCenter)
                const eyeOffsetPercent = (eyeHorizontalOffset / (box.width / 2)) * 100

                if (eyeOffsetPercent > 25) {
                    console.log("❌ Eye movement detected. Eye offset:", eyeOffsetPercent.toFixed(1) + "%")
                    logViolationWithCooldown("eye_movement")
                }
            } catch (err) {
                console.error("Face detection error:", err)
                // Continue silently on error
            }
        }, 3000)

        return () => clearInterval(interval)
    }, [phase, modelsLoaded, logViolationWithCooldown])

    // ── Timer logic ───────────────────────────────────────────────
    useEffect(() => {
        if (phase === "interview") {
            const t = setInterval(() => setTimerSecs(prev => prev + 1), 1000)
            return () => clearInterval(t)
        }
    }, [phase])

    const formatTime = (secs: number) => {
        const m = Math.floor(secs / 60).toString().padStart(2, '0')
        const s = (secs % 60).toString().padStart(2, '0')
        return `${m}:${s}`
    }

    // ── Start interview ───────────────────────────────────────────
    const startInterview = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ 
                video: { width: 1280, height: 720, facingMode: "user" }, 
                audio: true 
            })
            streamRef.current = stream
            
            // Must set srcObject imperatively, not via JSX
            if (videoRef.current) {
                videoRef.current.srcObject = stream
                videoRef.current.onloadedmetadata = () => {
                    videoRef.current?.play().catch(console.error)
                }
            }

            // Start recording
            try {
                // Check supported mimeType with fallback
                let mimeType = ""
                if (MediaRecorder.isTypeSupported("video/webm;codecs=vp9")) {
                    mimeType = "video/webm;codecs=vp9"
                } else if (MediaRecorder.isTypeSupported("video/webm")) {
                    mimeType = "video/webm"
                }

                const mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : {})
                mediaRecorderRef.current = mediaRecorder
                recordedChunksRef.current = []

                mediaRecorder.ondataavailable = (e) => {
                    if (e.data.size > 0) {
                        console.log("Recording chunk received:", e.data.size, "bytes")
                        recordedChunksRef.current.push(e.data)
                    }
                }

                mediaRecorder.start(3000)
                console.log("MediaRecorder started with mimeType:", mimeType || "default")
            } catch (recErr) {
                console.warn("MediaRecorder not supported, recording disabled", recErr)
            }
        } catch (err) {
            alert("Camera and microphone access is required. Please allow access and try again.")
            return
        }

        await fetch(`${API}/interview/session/${token}/start`, { method: "PATCH" })
        setPhase("generating")

        let qs: string[] = []
        try {
            const res = await fetch(`${API}/interview/questions`, {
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
        } catch (err) {
            console.error("Failed to fetch questions", err)
        }

        if (qs.length === 0) {
            qs = (session?.fallbackQuestions && session.fallbackQuestions.length > 0) ? (session.fallbackQuestions as string[]) : [
                "Tell me about yourself.",
                "What are your key technical skills?",
                "Describe a challenging project you worked on.",
                "Why are you interested in this role?",
                "Where do you see yourself in 3 years?",
                "Do you have any questions for us?"
            ]
        }

        setQuestions(qs)
        setPhase("interview")
        synthRef.current = window.speechSynthesis

        setTimeout(() => askQuestion(qs[0]), 1000)
    }

    // ── Text-to-speech: ask question ─────────────────────────────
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

    // ── Speech recognition: listen to answer ─────────────────────
    const startListening = () => {
        const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        if (!SR) return

        const recog = new SR()
        recognRef.current = recog
        recog.continuous = true
        recog.interimResults = true
        recog.lang = "en-US"

        recog.onresult = (e: any) => {
            const text = Array.from(e.results)
                .map((r: any) => r[0].transcript)
                .join("")
            setTranscript(text)
        }

        recog.start()
        setIsListening(true)
    }

    // ── Save answer and move to next question ────────────────────
    const saveAndNext = () => {
        if (recognRef.current) recognRef.current.stop()
        setIsListening(false)

        const newAnswers: { question: string; answer: string }[] = [
            ...answers,
            { question: questions[currentQ], answer: transcript || "(no answer)" }
        ]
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

    // ── Submit to backend ─────────────────────────────────────────
    const submitInterview = async (finalAnswers: { question: string; answer: string }[]) => {
        // Stop only speech recognition and synthesis, NOT the stream yet
        if (recognRef.current) recognRef.current.stop()
        synthRef.current?.cancel()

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
                console.log("Stopping media recorder...")
                mediaRecorderRef.current.stop()

                // Wait for onstop to fire and upload to complete
                await new Promise<void>((resolve) => {
                    mediaRecorderRef.current!.onstop = async () => {
                        try {
                            setPhase("uploading")
                            const totalSize = recordedChunksRef.current.reduce((sum, chunk) => sum + chunk.size, 0)
                            console.log("Total recorded:", totalSize, "bytes")

                            const blob = new Blob(recordedChunksRef.current, { type: "video/webm" })
                            console.log("Blob created, size:", blob.size)

                            const formData = new FormData()
                            formData.append("recording", blob, "interview.webm")

                            console.log("Uploading recording...")
                            const uploadRes = await fetch(`${API}/interview/session/${token}/upload-recording`, {
                                method: "POST",
                                body: formData
                            })

                            if (!uploadRes.ok) throw new Error("Upload failed")
                            console.log("✓ Recording uploaded successfully")
                        } catch (uploadErr) {
                            console.error("❌ Recording upload failed:", uploadErr)
                        } finally {
                            resolve()
                        }
                    }
                })

                // Now stop the stream tracks AFTER upload completes
                console.log("Stopping camera stream...")
                streamRef.current?.getTracks().forEach(t => t.stop())
            } else {
                // No recorder, just stop the stream
                streamRef.current?.getTracks().forEach(t => t.stop())
            }

            setPhase("completed")
        } catch (err) {
            console.error("Submit failed:", err)
            // Stop stream even on error
            streamRef.current?.getTracks().forEach(t => t.stop())
            setPhase("submit_error")
        }
    }

    const stopAll = () => {
        streamRef.current?.getTracks().forEach(t => t.stop())
        synthRef.current?.cancel()
        if (recognRef.current) recognRef.current.stop()
    }

    // ── Render helpers ────────────────────────────────────────────
    const s = {
        page: { fontFamily: "'DM Sans', sans-serif" } as React.CSSProperties,
        heading: { fontFamily: "'Sora', sans-serif" } as React.CSSProperties,
        center: {
            display: "flex", alignItems: "center", justifyContent: "center",
            minHeight: "100vh", background: "#f8f7f4", fontFamily: "'DM Sans', sans-serif"
        } as React.CSSProperties,
        box: {
            background: "#fff", border: "1px solid rgba(0,0,0,0.06)", borderRadius: 16,
            padding: 32, maxWidth: 440, width: "100%", textAlign: "center" as const
        } as React.CSSProperties,
        label: { color: "#9ca3af", fontSize: 14 } as React.CSSProperties,
    }

    // ── Loading ───────────────────────────────────────────────────
    if (phase === "loading") return (
        <div style={s.center}>
            <p style={s.label}>Loading interview session…</p>
        </div>
    )

    // ── Generating ────────────────────────────────────────────────
    if (phase === "generating") return (
        <div style={s.center}>
            <style>{`
                @keyframes spin { to { transform: rotate(360deg); } }
                .spinner { width: 24px; height: 24px; border: 3px solid #e5e7eb; border-top-color: #6366f1; border-radius: 50%; animation: spin 0.7s linear infinite; display: inline-block; margin-bottom: 12px; }
            `}</style>
            <div style={s.box}>
                <div className="spinner"></div>
                <h2 style={s.heading}>Generating AI Questions</h2>
                <p style={{ ...s.label, marginTop: 8 }}>Please wait while we customize your interview...</p>
            </div>
        </div>
    )

    // ── Uploading recording ───────────────────────────────────────
    if (phase === "uploading") return (
        <div style={s.center}>
            <style>{`
                @keyframes spin { to { transform: rotate(360deg); } }
                .spinner { width: 24px; height: 24px; border: 3px solid #e5e7eb; border-top-color: #6366f1; border-radius: 50%; animation: spin 0.7s linear infinite; display: inline-block; margin-bottom: 12px; }
            `}</style>
            <div style={s.box}>
                <div className="spinner"></div>
                <h2 style={s.heading}>Uploading Recording</h2>
                <p style={{ ...s.label, marginTop: 8 }}>Saving your interview recording... Please wait.</p>
            </div>
        </div>
    )

    // ── Invalid ───────────────────────────────────────────────────
    if (phase === "invalid") return (
        <div style={s.center}>
            <div style={s.box}>
                <h2 style={s.heading}>Invalid or expired link</h2>
                <p style={{ ...s.label, marginTop: 8 }}>This interview link is no longer valid.</p>
            </div>
        </div>
    )

    // ── Submit Error ──────────────────────────────────────────────
    if (phase === "submit_error") return (
        <div style={s.center}>
            <div style={s.box}>
                <h2 style={{ ...s.heading, color: "#dc2626" }}>Submission Failed</h2>
                <p style={{ ...s.label, marginTop: 8, marginBottom: 24 }}>There was an error saving your interview. Please try again.</p>
                <button
                    onClick={() => submitInterview(answers)}
                    style={{
                        width: "100%", padding: "12px 0", borderRadius: 10,
                        background: "#0f0f0f", color: "#fff", fontSize: 14, fontWeight: 600,
                        border: "none", cursor: "pointer"
                    }}
                >
                    Retry Submission
                </button>
            </div>
        </div>
    )

    // ── Completed ─────────────────────────────────────────────────
    if (phase === "completed") return (
        <div style={s.center}>
            <div style={s.box}>
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2" style={{ margin: "0 auto 16px" }}>
                    <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <h2 style={s.heading}>Interview Completed</h2>
                <p style={{ ...s.label, marginTop: 8 }}>Your responses have been submitted. The HR team will review your results shortly.</p>
            </div>
        </div>
    )

    // ── Terminated ────────────────────────────────────────────────
    if (terminated) return (
        <div style={s.center}>
            <div style={s.box}>
                <h2 style={{ ...s.heading, color: "#dc2626" }}>Interview Terminated</h2>
                <p style={{ ...s.label, marginTop: 8 }}>Too many violations were detected. This session has been closed.</p>
            </div>
        </div>
    )

    // ── Ready screen ──────────────────────────────────────────────
    if (phase === "ready") return (
        <div style={s.center}>
            <div style={{ ...s.box, textAlign: "left" as const }}>
                <h2 style={{ ...s.heading, marginBottom: 4 }}>AI Interview</h2>
                <p style={{ ...s.label, marginBottom: 2 }}>Role: <strong style={{ color: "#0f0f0f" }}>{session?.jobTitle}</strong></p>
                <p style={{ ...s.label, marginBottom: 20 }}>Candidate: <strong style={{ color: "#0f0f0f" }}>{session?.candidateName}</strong></p>

                {browserWarning && <div style={{ background: "#fffbeb", color: "#d97706", border: "1px solid #fde68a", padding: "10px 14px", borderRadius: 8, fontSize: 13, marginBottom: 16 }}>Your browser may not support voice recognition. Please use Google Chrome for best experience.</div>}
                {camError && <div style={{ background: "#fef2f2", color: "#dc2626", border: "1px solid #fecaca", padding: "10px 14px", borderRadius: 8, fontSize: 13, marginBottom: 16 }}>{camError}</div>}
                
                <div style={{
                    background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 10,
                    padding: "14px 16px", fontSize: 13, color: "#1e40af"
                }}>
                    <p style={{ fontWeight: 600, marginBottom: 6 }}>Before starting:</p>
                    <ul style={{ paddingLeft: 16, margin: 0 }}>
                        <li style={{ marginTop: 3 }}>Allow camera and microphone access</li>
                        <li style={{ marginTop: 3 }}>Stay in a well-lit, quiet room</li>
                        <li style={{ marginTop: 3 }}>Do not switch tabs during the interview</li>
                        <li style={{ marginTop: 3 }}>Keep your phone away (phone detection is active)</li>
                        <li style={{ marginTop: 3 }}>Speak clearly when answering</li>
                    </ul>
                </div>

                <button
                    onClick={startInterview}
                    style={{
                        marginTop: 20, width: "100%", padding: "12px 0", borderRadius: 10,
                        background: "#0f0f0f", color: "#fff", fontSize: 14, fontWeight: 600,
                        border: "none", cursor: "pointer"
                    }}
                >
                    Start Interview
                </button>
                
                {!modelsLoaded && <p style={{ fontSize: 12, color: "#9ca3af", textAlign: "center", marginTop: 12 }}>Loading verification models...</p>}
            </div>
        </div>
    )

    // ── Active interview ──────────────────────────────────────────
    return (
        <div style={{ display: "flex", height: "100vh", width: "100vw", overflow: "hidden", ...s.page }}>

            {/* Warning overlay Toast */}
            {warningMsg && (
                <div style={{
                    position: "absolute", top: 20, left: "50%", transform: "translateX(-50%)", zIndex: 100,
                    background: "#ef4444", color: "#fff", padding: "12px 24px", borderRadius: 10,
                    fontFamily: "'Sora', sans-serif", fontSize: 14, fontWeight: 600, boxShadow: "0 4px 12px rgba(239,68,68,0.4)"
                }}>
                    {warningMsg}
                </div>
            )}

            {/* Left Panel: QA & Transcript (MAIN) */}
            <div style={{ flex: 1, background: "#f8f7f4", padding: "40px 48px", display: "flex", flexDirection: "column", overflow: "auto" }}>
                <p style={{ fontSize: 12, color: "#6366f1", fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase", marginBottom: 12 }}>
                    Question {currentQ + 1} of {questions.length}
                </p>

                <h2 style={{ ...s.heading, fontSize: 28, lineHeight: 1.5, color: "#0f0f0f", margin: 0, marginBottom: 20 }}>
                    {questions[currentQ]}
                </h2>

                <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                        <div style={{
                            width: 12, height: 12, borderRadius: "50%",
                            background: isSpeaking ? "#6366f1" : (isListening ? "#ef4444" : "#94a3b8"),
                            boxShadow: isListening ? "0 0 0 4px rgba(239,68,68,0.2)" : "none",
                            transition: "all 0.3s"
                        }} />
                        <span style={{ fontSize: 14, color: isListening ? "#ef4444" : "#475569", fontWeight: 600 }}>
                            {isSpeaking ? "AI is speaking..." : (isListening ? "● Recording" : "Processing...")}
                        </span>
                    </div>

                    <div style={{
                        flex: 1, background: "#fff", border: "1px solid rgba(0,0,0,0.06)", borderRadius: 16,
                        padding: 24, overflowY: "auto", fontSize: 15, lineHeight: 1.6, color: "#334155",
                        boxShadow: "inset 0 2px 4px rgba(0,0,0,0.02)", minHeight: "200px"
                    }}>
                        {transcript || <span style={{ color: "#94a3b8", fontStyle: "italic" }}>Begin speaking when the AI finishes...</span>}
                    </div>

                    {transcript.length > 0 && (
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
                            <span style={{ fontSize: 12, color: "#64748b", fontWeight: 500 }}>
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
                                    padding: "6px 12px", borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: isSpeaking ? "not-allowed" : "pointer",
                                    transition: "all 0.2s"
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
                        transition: "background 0.2s"
                    }}
                >
                    {currentQ < questions.length - 1 ? "Next Question" : "Submit Interview"}
                </button>
            </div>

            {/* Right Panel: Camera (SMALLER) */}
            <div style={{
                position: "relative",
                background: "#111",
                width: "380px",
                height: "480px",
                marginTop: "auto",
                marginBottom: "40px",
                marginRight: "24px",
                overflow: "hidden",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: "16px",
                border: "2px solid rgba(255,255,255,0.1)"
            }}>

                {/* Header overlay for camera */}
                <div style={{
                    position: "absolute", top: 0, left: 0, right: 0, zIndex: 10,
                    background: "linear-gradient(to bottom, rgba(0,0,0,0.6), transparent)",
                    padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "flex-start"
                }}>
                    <div>
                        <h3 style={{ ...s.heading, color: "#fff", margin: 0, fontSize: 13 }}>{session?.candidateName}</h3>
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                        <span style={{ background: "rgba(0,0,0,0.5)", color: "#fff", padding: "4px 8px", borderRadius: 6, fontSize: 12, fontWeight: 600 }}>
                            {formatTime(timerSecs)}
                        </span>
                        <span style={{
                            background: warnings > 0 ? "rgba(239,68,68,0.2)" : "rgba(255,255,255,0.1)",
                            color: warnings > 0 ? "#fca5a5" : "#fff",
                            border: warnings > 0 ? "1px solid rgba(239,68,68,0.5)" : "1px solid rgba(255,255,255,0.2)",
                            padding: "4px 8px", borderRadius: 6, fontSize: 11, fontWeight: 600
                        }}>
                            {warnings}/10
                        </span>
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

                {/* Video Feed */}
                <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        display: "block",
                        transform: "scaleX(-1)",
                        position: "absolute",
                        top: 0,
                        left: 0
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