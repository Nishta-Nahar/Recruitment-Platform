import { useState } from "react"
import { useRouter } from "next/navigation"

export default function CandidatesTab({ candidates, interviews }: any) {
    const router = useRouter()
    const [searchQuery, setSearchQuery] = useState("")
    const [scoreFilter, setScoreFilter] = useState("all")
    const [roleFilter, setRoleFilter] = useState("all")
    const [statusFilter, setStatusFilter] = useState("all")

    // Get unique roles for dropdown
    const uniqueRoles = Array.from(new Set(candidates?.map((c: any) => c.jobId?.jobTitle).filter(Boolean))) || []

    // Get unique statuses
    const uniqueStatuses = Array.from(new Set(candidates?.map((c: any) => c.status).filter(Boolean))) || []

    // Sort by ATS score descending by default, then filter
    const filtered = (candidates || [])
        .sort((a: any, b: any) => (b.atsScore || 0) - (a.atsScore || 0))
        .filter((c: any) => {
            const matchesSearch = (c.candidateId?.name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
                (c.candidateId?.email || "").toLowerCase().includes(searchQuery.toLowerCase())

            if (!matchesSearch) return false

            // Filter by role
            if (roleFilter !== "all" && c.jobId?.jobTitle !== roleFilter) return false

            // Filter by status
            if (statusFilter !== "all" && c.status !== statusFilter) return false

            // Filter by score
            if (scoreFilter !== "all") {
                const relatedInterview = (interviews || []).find((i: any) => i.applicationId === c._id && i.status === "completed")
                const interviewScore = relatedInterview?.report?.overallScore

                if (scoreFilter === "completed_only" && interviewScore === undefined) return false
                if (scoreFilter === "70_plus" && (!interviewScore || interviewScore < 70)) return false
                if (scoreFilter === "50_70" && (!interviewScore || interviewScore < 50 || interviewScore >= 70)) return false
                if (scoreFilter === "below_50" && (!interviewScore || interviewScore >= 50)) return false
            }

            return true
        })

    return (
        <div style={{ background: "white", borderRadius: "16px", border: "1px solid rgba(0,0,0,0.06)", overflow: "hidden" }}>
            <div style={{ padding: "16px 20px", borderBottom: "1px solid #f3f4f6" }}>
                <div style={{ display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap" }}>
                    {/* Search */}
                    <div style={{ position: "relative", flex: 1, minWidth: "250px" }}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", width: "16px", height: "16px" }}>
                            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                        </svg>
                        <input
                            placeholder="Search by name or email..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            style={{ width: "100%", padding: "10px 10px 10px 36px", borderRadius: "8px", border: "1px solid #e5e7eb", fontSize: "13.5px", outline: "none", fontFamily: "'DM Sans', sans-serif" }}
                        />
                    </div>

                    {/* Role Filter */}
                    <select
                        value={roleFilter}
                        onChange={(e) => setRoleFilter(e.target.value)}
                        style={{
                            padding: "10px 12px",
                            borderRadius: "8px",
                            border: "1px solid #e5e7eb",
                            fontSize: "13.5px",
                            outline: "none",
                            fontFamily: "'DM Sans', sans-serif",
                            cursor: "pointer",
                            backgroundColor: "white"
                        }}
                    >
                        <option value="all">All Roles</option>
                        {uniqueRoles.map((role: any) => (
                            <option key={role} value={role}>{role}</option>
                        ))}
                    </select>

                    {/* Status Filter */}
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        style={{
                            padding: "10px 12px",
                            borderRadius: "8px",
                            border: "1px solid #e5e7eb",
                            fontSize: "13.5px",
                            outline: "none",
                            fontFamily: "'DM Sans', sans-serif",
                            cursor: "pointer",
                            backgroundColor: "white"
                        }}
                    >
                        <option value="all">All Status</option>
                        {uniqueStatuses.map((status: any) => (
                            <option key={status} value={status}>{status}</option>
                        ))}
                    </select>

                    {/* Score Filter */}
                    <select
                        value={scoreFilter}
                        onChange={(e) => setScoreFilter(e.target.value)}
                        style={{
                            padding: "10px 12px",
                            borderRadius: "8px",
                            border: "1px solid #e5e7eb",
                            fontSize: "13.5px",
                            outline: "none",
                            fontFamily: "'DM Sans', sans-serif",
                            cursor: "pointer",
                            backgroundColor: "white"
                        }}
                    >
                        <option value="all">All Scores</option>
                        <option value="completed_only">Has Interview Score</option>
                        <option value="70_plus">Score ≥ 70</option>
                        <option value="50_70">Score 50-70</option>
                        <option value="below_50">Score &lt; 50</option>
                    </select>
                </div>
            </div>

            <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                    <thead>
                        <tr style={{ background: "#f9fafb", borderBottom: "1px solid #e5e7eb" }}>
                            <th style={{ padding: "14px 20px", fontSize: "12px", fontWeight: 600, color: "#6b7280" }}>Candidate</th>
                            <th style={{ padding: "14px 20px", fontSize: "12px", fontWeight: 600, color: "#6b7280" }}>Job Applied</th>
                            <th style={{ padding: "14px 20px", fontSize: "12px", fontWeight: 600, color: "#6b7280" }}>ATS Score</th>
                            <th style={{ padding: "14px 20px", fontSize: "12px", fontWeight: 600, color: "#6b7280" }}>Status</th>
                            <th style={{ padding: "14px 20px", fontSize: "12px", fontWeight: 600, color: "#6b7280" }}>Interview Score</th>
                            <th style={{ padding: "14px 20px", fontSize: "12px", fontWeight: 600, color: "#6b7280" }}>Interview Date</th>
                            <th style={{ padding: "14px 20px", fontSize: "12px", fontWeight: 600, color: "#6b7280" }}>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.map((c: any, index: number) => {
                            const bg = index % 2 === 0 ? "white" : "#fafafa"
                            const score = c.atsScore || 0
                            const statusColor = c.status === "Shortlisted" ? "#16a34a" : c.status === "Rejected" ? "#dc2626" : c.status === "Interview Invited" ? "#a855f7" : "#3b82f6"
                            const statusBg = c.status === "Shortlisted" ? "#dcfce7" : c.status === "Rejected" ? "#fee2e2" : c.status === "Interview Invited" ? "#f3e8ff" : "#eff6ff"

                            // Find related interview if exists
                            const relatedInterview = (interviews || []).find((i: any) => i.applicationId === c._id && i.status === "completed")
                            const interviewScore = relatedInterview?.report?.overallScore

                            // Format completion date
                            const completionDate = relatedInterview?.completedAt
                                ? new Date(relatedInterview.completedAt).toLocaleDateString("en-US", {
                                    year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
                                })
                                : relatedInterview ? "In Progress" : "Not Attempted"

                            return (
                                <tr key={c._id} style={{ background: bg, borderBottom: "1px solid #f3f4f6" }}>
                                    <td style={{ padding: "14px 20px" }}>
                                        <div style={{ fontSize: "13.5px", fontWeight: 500, color: "#111827" }}>{c.candidateId?.name || "Unknown"}</div>
                                        <div style={{ fontSize: "11.5px", color: "#6b7280" }}>{c.candidateId?.email}</div>
                                    </td>
                                    <td style={{ padding: "14px 20px", fontSize: "13px", color: "#374151" }}>{c.jobId?.jobTitle || "—"}</td>
                                    <td style={{ padding: "14px 20px" }}>
                                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                            <div style={{ fontSize: "12px", fontWeight: 600, width: "30px" }}>{score}%</div>
                                            <div style={{ height: "6px", width: "60px", background: "#f3f4f6", borderRadius: "4px" }}>
                                                <div style={{ height: "100%", width: `${score}%`, background: score >= (c.jobId?.atsThreshold || 70) ? "#16a34a" : "#dc2626", borderRadius: "4px" }} />
                                            </div>
                                        </div>
                                    </td>
                                    <td style={{ padding: "14px 20px" }}>
                                        <span style={{ fontSize: "11px", fontWeight: 600, padding: "4px 10px", borderRadius: "12px", backgroundColor: statusBg, color: statusColor }}>{c.status}</span>
                                    </td>
                                    <td style={{ padding: "14px 20px" }}>
                                        {interviewScore !== undefined ? (
                                            <span style={{ fontSize: "13px", fontWeight: 600, color: interviewScore >= 70 ? "#16a34a" : interviewScore >= 50 ? "#eab308" : "#dc2626" }}>
                                                {interviewScore}%
                                            </span>
                                        ) : (
                                            <span style={{ fontSize: "12px", color: "#9ca3af" }}>—</span>
                                        )}
                                    </td>
                                    <td style={{ padding: "14px 20px", fontSize: "12px", color: "#6b7280" }}>
                                        {completionDate}
                                    </td>
                                    <td style={{ padding: "14px 20px" }}>
                                        {(c.interviewId && c.status === "Interview Completed") || relatedInterview ? (
                                            <button
                                                onClick={() => router.push(`/dashboard/hr/reports/${c.interviewId || relatedInterview._id}`)}
                                                style={{
                                                    background: "#eff6ff",
                                                    color: "#1d4ed8",
                                                    border: "1px solid #bfdbfe",
                                                    borderRadius: 6,
                                                    padding: "4px 12px",
                                                    fontSize: 12,
                                                    fontWeight: 500,
                                                    cursor: "pointer",
                                                    fontFamily: "inherit"
                                                }}
                                            >
                                                View Report
                                            </button>
                                        ) : c.status === "Interview Invited" ? (
                                            <span style={{ fontSize: "11px", fontWeight: 600, padding: "4px 10px", borderRadius: "6px", backgroundColor: "#f3e8ff", color: "#a855f7" }}>
                                                Invite Sent
                                            </span>
                                        ) : (
                                            <span style={{ fontSize: "11px", fontWeight: 600, padding: "4px 10px", borderRadius: "6px", backgroundColor: "#f3f4f6", color: "#6b7280" }}>
                                                Not Invited
                                            </span>
                                        )}
                                    </td>
                                </tr>
                            )
                        })}
                        {filtered.length === 0 && (
                            <tr>
                                <td colSpan={7} style={{ textAlign: "center", padding: "40px", color: "#9ca3af", fontSize: "14px" }}>No candidates found.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    )
}
