import { useState } from "react"
import { useRouter } from "next/navigation"

export default function InterviewsTab({ interviews }: any) {
    const router = useRouter()
    const [scoreFilter, setScoreFilter] = useState("all")
    const [statusFilter, setStatusFilter] = useState("all")
    const [expandedIntv, setExpandedIntv] = useState<string | null>(null)

    console.log("interviews:", interviews)

    const filteredInterviews = (interviews || []).filter((iv: any) => {
        const score = iv.report?.overallScore ?? 0

        const scoreMatch =
            scoreFilter === "all" ? true :
            scoreFilter === "high" ? score >= 70 :
            scoreFilter === "medium" ? score >= 50 && score < 70 :
            scoreFilter === "low" ? score < 50 : true

        const statusMatch =
            statusFilter === "all" ? true :
            iv.status === statusFilter

        return scoreMatch && statusMatch
    })

    return (
        <div style={{ background: "white", borderRadius: "16px", border: "1px solid rgba(0,0,0,0.06)", overflow: "hidden" }}>
            <div style={{ padding: "16px 20px", borderBottom: "1px solid #f3f4f6", display: "flex", alignItems: "center", gap: "16px" }}>
                <select value={scoreFilter} onChange={e => setScoreFilter(e.target.value)} style={{ padding: "8px 12px", borderRadius: "8px", border: "1px solid #e5e7eb", fontSize: "13px", outline: "none", background: "#f9fafb" }}>
                    <option value="all">All Scores</option>
                    <option value="high">High (70+)</option>
                    <option value="medium">Medium (50-69)</option>
                    <option value="low">Low (below 50)</option>
                </select>
                <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={{ padding: "8px 12px", borderRadius: "8px", border: "1px solid #e5e7eb", fontSize: "13px", outline: "none", background: "#f9fafb" }}>
                    <option value="all">All Status</option>
                    <option value="completed">Completed</option>
                    <option value="started">Started</option>
                    <option value="pending">Pending</option>
                </select>
                <span style={{ fontSize: "12px", color: "#6b7280", marginLeft: "auto" }}>Showing {filteredInterviews.length} of {(interviews || []).length} interviews</span>
            </div>
            
            <div style={{ padding: "20px", display: "grid", gap: "16px" }}>
                {filteredInterviews.map((intv: any) => {
                    const statusColor = intv.status === "completed" ? "#16a34a" : intv.status === "started" ? "#2563eb" : "#d97706"
                    const statusBg = intv.status === "completed" ? "#dcfce7" : intv.status === "started" ? "#eff6ff" : "#fef3c7"
                    
                    return (
                        <div key={intv._id} style={{ border: "1px solid #e5e7eb", borderRadius: "12px", padding: "16px" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "16px" }}>
                                <div>
                                    <div style={{ fontSize: "15px", fontWeight: 600, color: "#111827" }}>{intv.candidateId?.name}</div>
                                    <div style={{ fontSize: "12px", color: "#6b7280", marginTop: "2px" }}>{intv.candidateId?.email} • {intv.jobId?.jobTitle}</div>
                                </div>
                                <span style={{ fontSize: "11px", fontWeight: 600, padding: "4px 10px", borderRadius: "12px", backgroundColor: statusBg, color: statusColor }}>{intv.status.toUpperCase()}</span>
                            </div>

                            {intv.status === "completed" && intv.report && (
                                <div style={{ background: "#f9fafb", padding: "16px", borderRadius: "8px", marginBottom: "16px" }}>
                                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                                        {[
                                            { label: "Overall", val: intv.report.overallScore },
                                            { label: "Communication", val: intv.report.communicationScore },
                                            { label: "Confidence", val: intv.report.confidenceScore },
                                            { label: "Speaking", val: intv.report.speakingScore },
                                            { label: "Stress", val: intv.report.stressScore }
                                        ].map((s, i) => (
                                            <div key={i}>
                                                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", marginBottom: "4px" }}>
                                                    <span style={{ color: "#4b5563" }}>{s.label}</span>
                                                    <span style={{ fontWeight: 600, color: "#111827" }}>{s.val}%</span>
                                                </div>
                                                <div style={{ height: "6px", background: "#e5e7eb", borderRadius: "4px" }}>
                                                    <div style={{ height: "100%", width: `${s.val}%`, background: s.val >= 70 ? "#16a34a" : s.val >= 50 ? "#eab308" : "#dc2626", borderRadius: "4px" }} />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                    
                                    {intv.violations && intv.violations.length > 0 && (
                                        <div style={{ marginTop: "16px", padding: "10px", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "8px", fontSize: "12px", color: "#dc2626" }}>
                                            <strong>Violations Detected: </strong>
                                            {intv.violations.map((v: any, i: number) => (
                                                <span key={i}>{v.type} ({v.count}){i < intv.violations.length - 1 ? ", " : ""}</span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}

                            <div style={{ display: "flex", gap: "12px" }}>
                                {intv.report && intv.report.qa && (
                                    <button onClick={() => setExpandedIntv(expandedIntv === intv._id ? null : intv._id)} style={{ padding: "8px 16px", borderRadius: "8px", background: "#f3f4f6", color: "#4b5563", border: "none", fontSize: "12px", cursor: "pointer", fontWeight: 500 }}>
                                        {expandedIntv === intv._id ? "Hide Q&A" : "View Q&A Breakdown"}
                                    </button>
                                )}
                                {intv.status === "completed" && (
                                    <button onClick={() => router.push(`/dashboard/hr/reports/${intv._id}`)} style={{ padding: "8px 16px", borderRadius: "8px", background: "#0f0f0f", color: "white", border: "none", fontSize: "12px", cursor: "pointer", fontWeight: 500 }}>
                                        View Full Report
                                    </button>
                                )}
                            </div>

                            {expandedIntv === intv._id && intv.report?.qa && (
                                <div style={{ marginTop: "16px", borderTop: "1px solid #e5e7eb", paddingTop: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
                                    {intv.report.qa.map((item: any, i: number) => (
                                        <div key={i} style={{ background: "#f9fafb", padding: "12px", borderRadius: "8px", border: "1px solid #f3f4f6" }}>
                                            <div style={{ fontSize: "12px", fontWeight: 600, color: "#111827", marginBottom: "4px" }}>Q: {item.question}</div>
                                            <div style={{ fontSize: "12px", color: "#4b5563" }}>A: {item.answer || "No answer provided"}</div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )
                })}
                {filteredInterviews.length === 0 && <div style={{ textAlign: "center", padding: "40px 0", color: "#9ca3af", fontSize: "14px" }}>No interviews match the criteria.</div>}
            </div>
        </div>
    )
}
