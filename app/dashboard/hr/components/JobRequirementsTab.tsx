import { useState } from "react"
import { createJobRequirement, getHRApplications, sendInterviewInvite } from "../../../../services/api"

export default function JobRequirementsTab({ jobs, setJobs, inviteLinks, setInviteLinks }: any) {
    const [applications, setApplications] = useState<{ [key: string]: any[] }>({})
    const [expandedJobId, setExpandedJobId] = useState<string | null>(null)
    const [form, setForm] = useState({ jobTitle: "", requiredSkills: "", requiredEducation: "", atsThreshold: "70", interviewDuration: "30" })
    const [error, setError] = useState("")
    const [creating, setCreating] = useState(false)
    const [appsLoading, setAppsLoading] = useState<{ [key: string]: boolean }>({})
    const [appsError, setAppsError] = useState<{ [key: string]: boolean }>({})
    const [inviteLoading, setInviteLoading] = useState<string | null>(null)

    const handleChange = (e: any) => setForm({ ...form, [e.target.name]: e.target.value })

    const handleSubmit = async (e: any) => {
        e.preventDefault()
        const token = localStorage.getItem("token")
        if (!token) return
        setCreating(true)
        setError("")
        try {
            const payload = {
                ...form,
                requiredSkills: form.requiredSkills.split(",").map((s: string) => s.trim()).filter(Boolean),
                atsThreshold: parseInt(form.atsThreshold),
                interviewDuration: parseInt(form.interviewDuration)
            }
            const data = await createJobRequirement(payload, token)
            if (data.error) setError(data.error)
            else {
                setJobs([data, ...jobs])
                setForm({ jobTitle: "", requiredSkills: "", requiredEducation: "", atsThreshold: "70", interviewDuration: "30" })
            }
        } catch (err: any) {
            setError(err.message || "Failed to create job")
        }
        setCreating(false)
    }

    const handleViewApplications = async (jobId: string) => {
        if (expandedJobId === jobId) { setExpandedJobId(null); return }
        const token = localStorage.getItem("token")
        if (!token) return
        setAppsLoading(prev => ({ ...prev, [jobId]: true }))
        setAppsError(prev => ({ ...prev, [jobId]: false }))
        setExpandedJobId(jobId)
        try {
            const apps = await getHRApplications(jobId, token)
            if (apps.error) throw new Error()
            const appList = apps.message ? [] : apps
            setApplications(prev => ({ ...prev, [jobId]: appList }))
            
            const links: any = {}
            appList.forEach((app: any) => {
                if (app.interviewLink) links[app._id] = app.interviewLink
            })
            if (Object.keys(links).length > 0) setInviteLinks((prev: any) => ({ ...prev, ...links }))
        } catch {
            setAppsError(prev => ({ ...prev, [jobId]: true }))
        }
        setAppsLoading(prev => ({ ...prev, [jobId]: false }))
    }

    const handleSendInvite = async (applicationId: string) => {
        const token = localStorage.getItem("token")
        if (!token) return
        setInviteLoading(applicationId)
        try {
            const data = await sendInterviewInvite(applicationId, token)
            if (data.link) setInviteLinks((prev: any) => ({ ...prev, [applicationId]: data.link }))
            else alert(data.error || "Failed to send invite")
        } catch {
            alert("Failed to generate invite link")
        }
        setInviteLoading(null)
    }

    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text)
        alert("Link copied!")
    }

    return (
        <div className="main-layout" style={{ display: "grid", gridTemplateColumns: "340px 1fr", gap: "24px", alignItems: "start" }}>
            <div className="card" style={{ position: "sticky", top: "80px", background: "white", border: "1px solid rgba(0,0,0,0.06)", borderRadius: "16px" }}>
                <div style={{ padding: "20px", borderBottom: "1px solid #f3f4f6" }}>
                    <h2 style={{ fontFamily: "'Sora', sans-serif", fontSize: "15px", fontWeight: 600 }}>Post a Job</h2>
                </div>
                <div style={{ padding: "20px" }}>
                    <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                        {error && <div style={{ background: "#fef2f2", color: "#dc2626", padding: "12px", borderRadius: "8px", fontSize: "13px", fontWeight: 500 }}>{error}</div>}

                        {/* Job Title */}
                        <div>
                            <label style={{ fontSize: "13px", fontWeight: 500, color: "#374151", marginBottom: "6px", display: "block" }}>Job Title</label>
                            <input name="jobTitle" value={form.jobTitle} onChange={handleChange} required style={{ width: "100%", padding: "11px 14px", border: "1px solid #e5e7eb", borderRadius: "8px", fontSize: "14px", fontFamily: "'DM Sans', sans-serif" }} />
                        </div>

                        {/* Required Skills */}
                        <div>
                            <label style={{ fontSize: "13px", fontWeight: 500, color: "#374151", marginBottom: "6px", display: "block" }}>Required Skills (comma-separated)</label>
                            <input name="requiredSkills" value={form.requiredSkills} onChange={handleChange} required style={{ width: "100%", padding: "11px 14px", border: "1px solid #e5e7eb", borderRadius: "8px", fontSize: "14px", fontFamily: "'DM Sans', sans-serif" }} />
                        </div>

                        {/* Education */}
                        <div>
                            <label style={{ fontSize: "13px", fontWeight: 500, color: "#374151", marginBottom: "6px", display: "block" }}>Education</label>
                            <input name="requiredEducation" value={form.requiredEducation} onChange={handleChange} required style={{ width: "100%", padding: "11px 14px", border: "1px solid #e5e7eb", borderRadius: "8px", fontSize: "14px", fontFamily: "'DM Sans', sans-serif" }} />
                        </div>

                        {/* ATS Threshold */}
                        <div>
                            <label style={{ fontSize: "13px", fontWeight: 500, color: "#374151", marginBottom: "6px", display: "block" }}>ATS Threshold (%)</label>
                            <input name="atsThreshold" type="number" value={form.atsThreshold} onChange={handleChange} min="0" max="100" required style={{ width: "100%", padding: "11px 14px", border: "1px solid #e5e7eb", borderRadius: "8px", fontSize: "14px", fontFamily: "'DM Sans', sans-serif" }} />
                        </div>

                        {/* Interview Duration */}
                        <div>
                            <label style={{ fontSize: "13px", fontWeight: 500, color: "#374151", marginBottom: "6px", display: "block" }}>Interview Duration (minutes)</label>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                <input
                                    name="interviewDuration"
                                    type="number"
                                    placeholder="30"
                                    value={form.interviewDuration}
                                    onChange={handleChange}
                                    min="10"
                                    max="120"
                                    required
                                    style={{ flex: 1, padding: "11px 14px", border: "1px solid #e5e7eb", borderRadius: "8px", fontSize: "14px", fontFamily: "'DM Sans', sans-serif" }}
                                />
                                <span style={{ fontSize: "13px", color: "#6b7280", fontWeight: 500 }}>min</span>
                            </div>
                            <span style={{ fontSize: "11px", color: "#9ca3af", marginTop: "4px", display: "block" }}>Recommended: 30–60 minutes</span>
                        </div>

                        {/* Publish Button */}
                        <button disabled={creating} style={{ background: "#0f0f0f", color: "white", padding: "12px", borderRadius: "8px", border: "none", cursor: "pointer", fontSize: "13px", fontWeight: 500, display: "flex", justifyContent: "center", transition: "background 0.2s", opacity: creating ? 0.7 : 1 }}>
                            {creating ? "Publishing..." : "Publish Job"}
                        </button>
                    </form>
                </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                {jobs.map((job: any) => (
                    <div key={job._id} style={{ background: "white", border: "1px solid rgba(0,0,0,0.06)", borderRadius: "16px", overflow: "hidden" }}>
                        <div style={{ padding: "16px" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "8px" }}>
                                <h3 style={{ fontSize: "14px", fontWeight: 500, color: "#111827" }}>{job.jobTitle}</h3>
                                <span style={{ fontSize: "11px", fontWeight: 600, padding: "3px 8px", borderRadius: "12px", border: "1px solid", 
                                    color: job.atsThreshold >= 80 ? "#dc2626" : job.atsThreshold >= 60 ? "#2563eb" : "#16a34a",
                                    borderColor: job.atsThreshold >= 80 ? "#fecaca" : job.atsThreshold >= 60 ? "#bfdbfe" : "#bbf7d0",
                                    background: job.atsThreshold >= 80 ? "#fef2f2" : job.atsThreshold >= 60 ? "#eff6ff" : "#f0fdf4" }}>
                                    {job.atsThreshold}% ATS
                                </span>
                            </div>
                            <div style={{ fontSize: "12px", color: "#6b7280", marginBottom: "12px" }}>{job.requiredEducation}</div>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                                {job.requiredSkills.map((s: string, i: number) => (
                                    <span key={i} style={{ fontSize: "10px", background: "#f3f4f6", color: "#4b5563", padding: "3px 8px", borderRadius: "6px" }}>
                                        {s}
                                    </span>
                                ))}
                            </div>
                        </div>
                        <div style={{ borderTop: "1px solid #f3f4f6" }}>
                            <button onClick={() => handleViewApplications(job._id)} style={{ width: "100%", padding: "12px", background: "transparent", border: "none", cursor: "pointer", fontSize: "12.5px", color: "#6366f1", fontWeight: 500, display: "flex", justifyContent: "center", alignItems: "center" }}>
                                {expandedJobId === job._id ? "Hide Applications ▲" : "View Applications ▼"}
                            </button>
                        </div>
                        {expandedJobId === job._id && (
                            <div style={{ borderTop: "1px solid #f3f4f6", background: "#fafafa", padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
                                {appsLoading[job._id] ? <div style={{ fontSize: "12px", color: "#6b7280", textAlign: "center" }}>Loading...</div> : 
                                 (!applications[job._id] || applications[job._id].length === 0) ? <div style={{ fontSize: "12px", color: "#6b7280", textAlign: "center" }}>No applications found</div> : 
                                 applications[job._id].map((app: any) => {
                                     const initials = (app.candidateId?.name || "U").substring(0,2).toUpperCase()
                                     const statusColor = app.status === "Shortlisted" ? "#16a34a" : app.status === "Rejected" ? "#dc2626" : app.status === "Interview Invited" ? "#a855f7" : "#3b82f6"
                                     const statusBg = app.status === "Shortlisted" ? "#dcfce7" : app.status === "Rejected" ? "#fee2e2" : app.status === "Interview Invited" ? "#f3e8ff" : "#eff6ff"
                                     const score = app.atsScore || 0
                                     
                                     return (
                                         <div key={app._id} style={{ background: "white", padding: "12px", borderRadius: "12px", border: "1px solid #e5e7eb" }}>
                                             <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px" }}>
                                                 <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                                    <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: "#f3f4f6", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "11px", fontWeight: 600, color: "#374151" }}>{initials}</div>
                                                    <div>
                                                        <div style={{ fontSize: "13px", fontWeight: 500, color: "#111827" }}>{app.candidateId?.name || "Unknown"}</div>
                                                        <div style={{ fontSize: "11px", color: "#6b7280" }}>{app.candidateId?.email}</div>
                                                    </div>
                                                 </div>
                                                 <span style={{ fontSize: "10px", fontWeight: 600, padding: "3px 8px", borderRadius: "12px", backgroundColor: statusBg, color: statusColor }}>{app.status}</span>
                                             </div>
                                             
                                             <div style={{ marginBottom: "12px" }}>
                                                 <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", marginBottom: "4px" }}>
                                                     <span style={{ color: "#6b7280" }}>ATS Score</span>
                                                     <span style={{ fontWeight: 600, color: "#111827" }}>{score}%</span>
                                                 </div>
                                                 <div style={{ height: "4px", background: "#f3f4f6", borderRadius: "4px", overflow: "hidden" }}>
                                                     <div style={{ height: "100%", width: `${score}%`, background: score >= job.atsThreshold ? "#16a34a" : "#dc2626" }} />
                                                 </div>
                                             </div>
                                             
                                             <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", marginBottom: "12px" }}>
                                                {app.matchedSkills?.map((s: string, i: number) => <span key={i} style={{ fontSize: "10px", color: "#16a34a", background: "#dcfce7", padding: "2px 6px", borderRadius: "4px" }}>✓ {s}</span>)}
                                                {app.missingSkills?.map((s: string, i: number) => <span key={i} style={{ fontSize: "10px", color: "#dc2626", background: "#fee2e2", padding: "2px 6px", borderRadius: "4px" }}>✗ {s}</span>)}
                                             </div>

                                             {app.status === "Shortlisted" && !inviteLinks[app._id] && (
                                                <button onClick={() => handleSendInvite(app._id)} disabled={inviteLoading === app._id} style={{ width: "100%", background: "linear-gradient(135deg, #a855f7, #6366f1)", color: "white", padding: "8px", borderRadius: "8px", border: "none", fontSize: "12px", cursor: "pointer", fontWeight: 500 }}>
                                                    {inviteLoading === app._id ? "Sending..." : "Send Interview Invite"}
                                                </button>
                                             )}

                                             {inviteLinks[app._id] && (
                                                <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", padding: "10px", borderRadius: "8px" }}>
                                                    <div style={{ fontSize: "12px", color: "#15803d", fontWeight: 500, marginBottom: "4px", display: "flex", alignItems: "center", gap: "4px" }}>
                                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"></polyline></svg>
                                                        Invite sent
                                                    </div>
                                                    <div style={{ fontSize: "11px", color: "#6b7280", wordBreak: "break-all", background: "white", padding: "6px", borderRadius: "6px", border: "1px solid #d1fae5", marginBottom: "6px" }}>
                                                        {inviteLinks[app._id]}
                                                    </div>
                                                    <button onClick={() => copyToClipboard(inviteLinks[app._id])} style={{ width: "100%", background: "transparent", color: "#15803d", border: "1px solid #bbf7d0", padding: "6px", borderRadius: "6px", fontSize: "11px", cursor: "pointer", fontWeight: 500 }}>
                                                        Copy Link
                                                    </button>
                                                </div>
                                             )}
                                         </div>
                                     )
                                 })}
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    )
}
