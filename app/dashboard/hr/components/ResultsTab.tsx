import { useRouter } from "next/navigation"
import { useState } from "react"

export default function ResultsTab({ interviews }: any) {
    const router = useRouter()
    const [searchQuery, setSearchQuery] = useState("")
    const [roleFilter, setRoleFilter] = useState("all")

    const recorded = (interviews || []).filter(
        (iv: any) => iv.recordingPath && iv.status === "completed"
    )

    // Get unique roles
    const uniqueRoles = Array.from(new Set(recorded.map((iv: any) => iv.jobId?.jobTitle).filter(Boolean))) || []

    // Filter recordings
    const filtered = recorded.filter((iv: any) => {
        const matchesSearch = (iv.candidateId?.name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
            (iv.jobId?.jobTitle || "").toLowerCase().includes(searchQuery.toLowerCase())

        if (!matchesSearch) return false
        if (roleFilter !== "all" && iv.jobId?.jobTitle !== roleFilter) return false

        return true
    })

    return (
        <div>
            {/* Filters */}
            <div style={{ background: "white", borderRadius: "16px", border: "1px solid rgba(0,0,0,0.06)", padding: "16px 20px", marginBottom: "20px" }}>
                <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                    {/* Search */}
                    <div style={{ position: "relative", flex: 1, minWidth: "280px" }}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", width: "16px", height: "16px" }}>
                            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
                        </svg>
                        <input
                            placeholder="Search by candidate or job title..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            style={{ width: "100%", padding: "10px 10px 10px 36px", borderRadius: "8px", border: "1px solid #e5e7eb", fontSize: "13.5px", outline: "none", fontFamily: "'DM Sans', sans-serif", background: "#fafafa" }}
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
                            backgroundColor: "#fafafa",
                            minWidth: "160px",
                            flexShrink: 0
                        }}
                    >
                        <option value="all">All Roles</option>
                        {uniqueRoles.map((role: any) => (
                            <option key={role} value={role}>{role}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Recordings Grid */}
            {filtered.length === 0 ? (
                <div style={{ background: "white", borderRadius: "16px", border: "1px solid rgba(0,0,0,0.06)", padding: "60px 20px", textAlign: "center" }}>
                    <p style={{ fontSize: "15px", color: "#6b7280", fontWeight: 500 }}>No recordings match your filters.</p>
                </div>
            ) : (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
                    {filtered.map((iv: any) => {
                        const score = iv.report?.overallScore ?? 0
                        return (
                            <div key={iv._id} style={{ background: "white", border: "1px solid rgba(0,0,0,0.06)", borderRadius: "16px", overflow: "hidden" }}>
                                <div style={{ padding: "16px 20px" }}>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "12px" }}>
                                        <div>
                                            <div style={{ fontSize: "15px", fontWeight: 600, color: "#111827" }}>{iv.candidateId?.name || "Candidate"}</div>
                                            <div style={{ fontSize: "12px", color: "#6b7280", marginTop: "2px" }}>{iv.jobId?.jobTitle || "Job"}</div>
                                        </div>
                                        <span style={{
                                            fontSize: "13px", fontWeight: 700, padding: "4px 12px", borderRadius: "12px",
                                            background: score >= 70 ? "#dcfce7" : score >= 50 ? "#fef3c7" : "#fee2e2",
                                            color: score >= 70 ? "#166534" : score >= 50 ? "#92400e" : "#dc2626"
                                        }}>
                                            {score}%
                                        </span>
                                    </div>

                                    <video
                                        controls
                                        style={{ width: "100%", borderRadius: 8, marginTop: 4, background: "#000" }}
                                        src={`http://localhost:5000${iv.recordingPath}`}
                                    />

                                    <button
                                        onClick={() => router.push(`/dashboard/hr/reports/${iv._id}`)}
                                        style={{
                                            marginTop: 12, width: "100%", padding: "10px 0", borderRadius: 8,
                                            background: "#0f0f0f", color: "white", border: "none", fontSize: 13,
                                            fontWeight: 500, cursor: "pointer", fontFamily: "inherit"
                                        }}
                                    >
                                        View Full Report
                                    </button>
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
