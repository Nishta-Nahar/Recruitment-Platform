"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api"

interface InterviewReport {
    _id: string
    candidateId: { name: string; email: string }
    jobId: { jobTitle: string }
    status: string
    createdAt: string
    completedAt?: string
    warningCount: number
    violations: { type: string; count: number }[]
    report?: {
        overallScore: number
        communicationScore: number
        confidenceLevel: number
        stressLevel: number
        speakingQuality: number
        summary: string
        emotionAnalysis: { confident: number; nervous: number; neutral: number }
        questionsAnswered: { question: string; answer: string; score: number }[]
    }
}

export default function HRReportDetailPage() {
    const { id } = useParams()
    const router = useRouter()
    const [data, setData] = useState<InterviewReport | null>(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        const fetchReport = async () => {
            const token = localStorage.getItem("token")
            const user = JSON.parse(localStorage.getItem("user") || "{}")

            if (!token || user.role !== "hr" && user.role !== "admin") {
                router.push("/login")
                return
            }

            try {
                const res = await fetch(`${API}/interview/report/${id}`, {
                    headers: { Authorization: `Bearer ${token}` }
                })
                if (res.ok) {
                    setData(await res.json())
                }
            } catch (err) {
                console.error("Failed to load report", err)
            } finally {
                setLoading(false)
            }
        }
        fetchReport()
    }, [id, router])

    const printReport = () => {
        window.print()
    }

    if (loading) return (
        <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: "'DM Sans', sans-serif", background: "#f8f7f4" }}>
            <style>{`
                @keyframes spin { to { transform: rotate(360deg); } }
                .spinner { width: 32px; height: 32px; border: 3px solid #e5e7eb; border-top-color: #6366f1; border-radius: 50%; animation: spin 0.7s linear infinite; margin-bottom: 16px; }
            `}</style>
            <div className="spinner"></div>
            <p style={{ color: "#64748b", fontWeight: 500 }}>Loading Report...</p>
        </div>
    )
    if (!data) return <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'DM Sans', sans-serif" }}>Report not found.</div>

    const rep = data.report

    return (
        <>
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600;700&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;1,9..40,600;1,9..40,700&display=swap');

                * { box-sizing: border-box; margin: 0; padding: 0; }
                body { font-family: 'DM Sans', sans-serif; background: #f8f7f4; color: #0f0f0f; }

                .dash-root { min-height: 100vh; background: #f8f7f4; padding: 40px 32px; max-width: 1000px; margin: 0 auto; }
                
                .header-actions { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; }
                .btn-icon { background: white; border: 1px solid rgba(0,0,0,0.06); padding: 8px 16px; border-radius: 8px; font-weight: 500; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; font-size: 14px; transition: all 0.2s; }
                .btn-icon:hover { background: #f1f5f9; }
                
                .btn-primary { background: #0f0f0f; color: white; border: none; padding: 10px 20px; border-radius: 8px; font-weight: 600; cursor: pointer; font-size: 14px; transition: 0.2s; }
                .btn-primary:hover { opacity: 0.9; }

                .card { background: white; border: 1px solid rgba(0,0,0,0.06); border-radius: 16px; padding: 32px; margin-bottom: 24px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.02); }
                
                .title-font { font-family: 'Sora', sans-serif; letter-spacing: -0.02em; }
                
                .candidate-header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid #f1f5f9; padding-bottom: 24px; margin-bottom: 24px; }
                .cand-name { font-size: 28px; font-weight: 700; margin-bottom: 4px; }
                .cand-email { color: #64748b; font-size: 15px; margin-bottom: 12px; }
                .badge { padding: 4px 10px; border-radius: 20px; font-size: 12px; font-weight: 600; letter-spacing: 0.02em; display: inline-block; }
                .badge.completed { background: #dcfce7; color: #166534; }
                .badge.terminated { background: #fee2e2; color: #991b1b; }

                .meta-table { display: flex; gap: 40px; margin-top: 16px; }
                .meta-item { display: flex; flexDirection: column; }
                .meta-lbl { font-size: 12px; color: #94a3b8; text-transform: uppercase; font-weight: 700; letter-spacing: 0.05em; margin-bottom: 4px; }
                .meta-val { font-size: 15px; font-weight: 600; color: #334155; }

                .scores-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 16px; margin-bottom: 32px; }
                .score-box { text-align: center; padding: 20px; border: 1px solid #f1f5f9; border-radius: 12px; background: #fafaf9; }
                .score-val { font-size: 36px; font-weight: 700; font-family: 'Sora', sans-serif; margin-bottom: 4px; }
                .score-lbl { font-size: 13px; color: #64748b; font-weight: 500; }
                
                .bar-container { background: #e2e8f0; height: 6px; border-radius: 4px; overflow: hidden; margin-top: 12px; }
                .bar-fill { height: 100%; border-radius: 4px; transition: width 1s; }

                .section-title { font-size: 18px; font-weight: 600; font-family: 'Sora', sans-serif; margin-bottom: 16px; color: #0f0f0f; display: flex; align-items: center; gap: 8px; }

                .summary-p { font-size: 15px; line-height: 1.7; color: #475569; background: #f8fafc; padding: 20px; border-radius: 12px; border-left: 4px solid #6366f1; }

                .emotion-bar { display: flex; height: 24px; border-radius: 12px; overflow: hidden; margin-bottom: 8px; }
                .emotion-legend { display: flex; gap: 16px; font-size: 13px; color: #64748b; }
                .legend-item { display: flex; align-items: center; gap: 6px; font-weight: 500; }
                
                .qa-item { border-bottom: 1px solid #f1f5f9; padding: 24px 0; }
                .qa-item:last-child { border-bottom: none; padding-bottom: 0; }
                .q-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px; }
                .q-text { font-size: 16px; font-weight: 600; color: #0f0f0f; line-height: 1.5; padding-right: 20px; }
                .q-score { background: #f1f5f9; color: #334155; padding: 4px 10px; border-radius: 8px; font-size: 13px; font-weight: 700; white-space: nowrap; }
                .a-text { font-size: 15px; color: #475569; line-height: 1.6; background: #f8f7f4; padding: 16px; border-radius: 8px; }

                .viol-table { width: 100%; border-collapse: collapse; text-align: left; }
                .viol-table th { font-size: 12px; text-transform: uppercase; color: #64748b; font-weight: 600; padding: 12px 16px; border-bottom: 1px solid #e2e8f0; background: #f8fafc; }
                .viol-table td { padding: 16px; font-size: 14px; border-bottom: 1px solid #f1f5f9; color: #334155; }
                
                @media print {
                    body { background: white; }
                    .dash-root { padding: 0; }
                    .header-actions { display: none; }
                    .card { border: none; box-shadow: none; padding: 0; margin-bottom: 40px; }
                    .qa-item { break-inside: avoid; }
                }
            `}</style>

            <div className="dash-root">
                <div className="header-actions">
                    <button className="btn-icon" onClick={() => router.push("/dashboard/hr")}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>
                        Back to HR Dashboard
                    </button>
                    <button className="btn-primary" onClick={printReport}>
                        Print Report
                    </button>
                </div>

                <div className="card">
                    <div className="candidate-header">
                        <div>
                            <h1 className="cand-name title-font">{data.candidateId?.name}</h1>
                            <p className="cand-email">{data.candidateId?.email}</p>
                            <span className={`badge ${data.status === "completed" ? "completed" : "terminated"}`}>
                                Interview {data.status}
                            </span>
                        </div>
                        <div style={{ textAlign: "right" }}>
                            <div className="meta-lbl">Overall AI Rating</div>
                            <div className="title-font" style={{ fontSize: 42, fontWeight: 700, color: (rep?.overallScore || 0) >= 70 ? "#16a34a" : (rep?.overallScore || 0) >= 50 ? "#d97706" : "#dc2626" }}>
                                {rep?.overallScore || 0}%
                            </div>
                        </div>
                    </div>

                    <div className="meta-table">
                        <div className="meta-item">
                            <span className="meta-lbl">Applied Role</span>
                            <span className="meta-val">{data.jobId?.jobTitle}</span>
                        </div>
                        <div className="meta-item">
                            <span className="meta-lbl">Interview Date</span>
                            <span className="meta-val">{new Date(data.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</span>
                        </div>
                        <div className="meta-item">
                            <span className="meta-lbl">System Warnings</span>
                            <span className="meta-val" style={{ color: data.warningCount > 0 ? "#ef4444" : "#10b981" }}>{data.warningCount} / 10 limit</span>
                        </div>
                    </div>
                </div>

                {rep ? (
                    <>
                        <div className="scores-grid">
                            {[
                                { lbl: "Communication", val: rep.communicationScore, color: "#3b82f6" },
                                { lbl: "Confidence", val: rep.confidenceLevel, color: "#8b5cf6" },
                                { lbl: "Speaking Quality", val: rep.speakingQuality, color: "#06b6d4" },
                                { lbl: "Technical Fit", val: Math.round((rep.communicationScore + rep.speakingQuality)/2), color: "#14b8a6" },
                                { lbl: "Stress Level", val: rep.stressLevel, color: rep.stressLevel > 60 ? "#ef4444" : "#f59e0b", invert: true }
                            ].map((s, i) => (
                                <div key={i} className="score-box">
                                    <div className="score-val" style={{ color: s.color }}>{s.val}</div>
                                    <div className="score-lbl">{s.lbl}</div>
                                    <div className="bar-container">
                                        <div className="bar-fill" style={{ width: `${s.val}%`, background: s.color }} />
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="card" style={{ display: "flex", gap: 32 }}>
                            <div style={{ flex: 1 }}>
                                <h3 className="section-title">AI Summary Analysis</h3>
                                <p className="summary-p">{rep.summary}</p>
                            </div>
                            <div style={{ width: 300 }}>
                                <h3 className="section-title">Emotion Analysis</h3>
                                <div className="emotion-bar">
                                    <div style={{ width: `${rep.emotionAnalysis.confident}%`, background: "#22c55e" }} />
                                    <div style={{ width: `${rep.emotionAnalysis.neutral}%`, background: "#94a3b8" }} />
                                    <div style={{ width: `${rep.emotionAnalysis.nervous}%`, background: "#ef4444" }} />
                                </div>
                                <div className="emotion-legend">
                                    <div className="legend-item"><div style={{ width: 8, height: 8, borderRadius: "50%", background: "#22c55e" }}/> Confident ({rep.emotionAnalysis.confident}%)</div>
                                    <div className="legend-item"><div style={{ width: 8, height: 8, borderRadius: "50%", background: "#94a3b8" }}/> Neutral ({rep.emotionAnalysis.neutral}%)</div>
                                    <div className="legend-item"><div style={{ width: 8, height: 8, borderRadius: "50%", background: "#ef4444" }}/> Nervous ({rep.emotionAnalysis.nervous}%)</div>
                                </div>
                            </div>
                        </div>

                        {data.warningCount > 0 && (
                            <div className="card" style={{ border: "1px solid #fecaca", background: "#fef2f2" }}>
                                <h3 className="section-title" style={{ color: "#991b1b" }}>
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                                    Integrity Violations Detected
                                </h3>
                                <table className="viol-table" style={{ background: "white", borderRadius: 8, overflow: "hidden" }}>
                                    <thead>
                                        <tr>
                                            <th>Violation Type</th>
                                            <th>Occurrences</th>
                                            <th>Severity</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {data.violations.map((v, i) => (
                                            <tr key={i}>
                                                <td style={{ fontWeight: 500 }}>{v.type.replace("_", " ").toUpperCase()}</td>
                                                <td>{v.count} times</td>
                                                <td>
                                                    <span style={{ 
                                                        background: v.type === "multiple_faces" || v.type === "phone_detected" ? "#fee2e2" : "#fef3c7", 
                                                        color: v.type === "multiple_faces" || v.type === "phone_detected" ? "#991b1b" : "#b45309",
                                                        padding: "4px 8px", borderRadius: 4, fontSize: 12, fontWeight: 700
                                                    }}>
                                                        {v.type === "multiple_faces" || v.type === "phone_detected" ? "HIGH" : "MEDIUM"}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        <div className="card">
                            <h3 className="section-title">Interview Transcript & Scoring</h3>
                            <div style={{ marginTop: 24 }}>
                                {rep.questionsAnswered.map((qa, index) => (
                                    <div key={index} className="qa-item">
                                        <div className="q-header">
                                            <div className="q-text">
                                                <span style={{ color: "#6366f1", marginRight: 8 }}>Q{index + 1}.</span>
                                                {qa.question}
                                            </div>
                                            <div className="q-score">{qa.score} / 10</div>
                                        </div>
                                        <div className="a-text">
                                            {qa.answer}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="card" style={{ textAlign: "center", padding: "60px 20px" }}>
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" strokeWidth="1.5" style={{ margin: "0 auto 16px" }}><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                        <h3 className="title-font" style={{ fontSize: 20, color: "#0f0f0f", marginBottom: 8 }}>No AI Report Available</h3>
                        <p style={{ color: "#64748b" }}>This interview was terminated before completion or the AI analysis failed to generate.</p>
                    </div>
                )}
            </div>
        </>
    )
}
