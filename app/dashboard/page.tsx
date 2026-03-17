"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { getAllJobs, getCandidateApplications, applyJobWithResume, getCandidateInterviews } from "../../services/api"

export default function Dashboard() {
    const router = useRouter()
    const [jobs, setJobs] = useState<any[]>([])
    const [applications, setApplications] = useState<any[]>([])
    const [interviews, setInterviews] = useState<any[]>([])
    const [selectedJob, setSelectedJob] = useState<string | null>(null)
    const [file, setFile] = useState<any>(null)
    const [loading, setLoading] = useState(false)
    const [message, setMessage] = useState<{ type: string, text: string } | null>(null)
    const [userName, setUserName] = useState("")
    const [dataLoading, setDataLoading] = useState(true)
    const [fetchError, setFetchError] = useState(false)

    useEffect(() => {
        const token = localStorage.getItem("token")
        const user = JSON.parse(localStorage.getItem("user") || "{}")

        if (!token || user.role !== "candidate") {
            router.push("/login")
            return
        }

        setUserName(user.name || "Candidate")
        fetchData(token)
    }, [router])

    const fetchData = async (token: string) => {
        setDataLoading(true)
        setFetchError(false)
        try {
            const jobsData = await getAllJobs(token)
            const appsData = await getCandidateApplications(token)
            const interviewsData = await getCandidateInterviews(token)
            
            if (jobsData.error || jobsData.message) {
                setFetchError(true)
            } else {
                setJobs(jobsData)
            }
            if (!appsData.message && !appsData.error) setApplications(appsData)
            if (!interviewsData.error && Array.isArray(interviewsData)) setInterviews(interviewsData)
        } catch (err) {
            console.error("Failed to fetch dashboard data")
            setFetchError(true)
        }
        setDataLoading(false)
    }

    const logout = () => {
        localStorage.removeItem("token")
        localStorage.removeItem("user")
        router.push("/login")
    }

    const handleApply = async (jobId: string) => {
        if (!file || selectedJob !== jobId) {
            setMessage({ type: "error", text: "Please select a resume file first" })
            return
        }
        setLoading(true)
        setMessage(null)
        try {
            const token = localStorage.getItem("token")
            if (!token) return
            const formData = new FormData()
            formData.append("resume", file)
            const data = await applyJobWithResume(jobId, formData, token)
            if (data.error || data.message === "ATS processing failed") {
                setMessage({ type: "error", text: data.error || data.message })
            } else {
                setMessage({ type: "success", text: `Applied successfully! Status: ${data.application.status}` })
                fetchData(token)
                setFile(null)
                setSelectedJob(null)
            }
        } catch (err: any) {
            setMessage({ type: "error", text: err.message && err.message !== "Failed to fetch" ? err.message : "Server Error: Failed to apply" })
        }
        setLoading(false)
    }

    const hasApplied = (jobId: string) => {
        return applications.some(app => app.jobId._id === jobId || app.jobId === jobId)
    }

    const getInterviewForApp = (app: any) => {
        return interviews.find((iv: any) => {
            const ivJobId = String(iv.jobId?._id || iv.jobId)
            const appJobId = String(app.jobId?._id || app.jobId)
            return ivJobId === appJobId
        })
    }

    const getStatusStyle = (status: string) => {
        switch (status) {
            case "Shortlisted": return { bg: "#f0fdf4", text: "#15803d", dot: "#22c55e", border: "#bbf7d0" }
            case "Rejected": return { bg: "#fef2f2", text: "#dc2626", dot: "#ef4444", border: "#fecaca" }
            case "Interview Invited": return { bg: "#e0e7ff", text: "#4338ca", dot: "#6366f1", border: "#c7d2fe" }
            case "Interview Completed": return { bg: "#ccfbf1", text: "#0f766e", dot: "#14b8a6", border: "#99f6e4" }
            default: return { bg: "#eff6ff", text: "#1d4ed8", dot: "#3b82f6", border: "#bfdbfe" }
        }
    }

    const initials = userName.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)

    return (
        <>
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600;700&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;1,9..40,300&display=swap');

                * { box-sizing: border-box; margin: 0; padding: 0; }

                body { font-family: 'DM Sans', sans-serif; }

                @keyframes pulse {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.5; }
                }
                .skeleton {
                    background: #e5e7eb;
                    border-radius: 8px;
                    animation: pulse 1.5s cubic-bezier(0.4, 0, 0.6, 1) infinite;
                }

                .dash-root {
                    min-height: 100vh;
                    background: #f8f7f4;
                    background-image: radial-gradient(circle at 20% 20%, rgba(99,102,241,0.04) 0%, transparent 50%),
                                      radial-gradient(circle at 80% 80%, rgba(16,185,129,0.04) 0%, transparent 50%);
                }

                .dash-nav {
                    position: sticky;
                    top: 0;
                    z-index: 50;
                    background: rgba(255,255,255,0.85);
                    backdrop-filter: blur(12px);
                    border-bottom: 1px solid rgba(0,0,0,0.06);
                    padding: 0 32px;
                    height: 64px;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                }

                .nav-brand {
                    font-family: 'Sora', sans-serif;
                    font-size: 17px;
                    font-weight: 700;
                    color: #0f0f0f;
                    letter-spacing: -0.4px;
                    display: flex;
                    align-items: center;
                    gap: 10px;
                }

                .nav-brand-dot {
                    width: 8px;
                    height: 8px;
                    border-radius: 50%;
                    background: linear-gradient(135deg, #6366f1, #8b5cf6);
                }

                .nav-right {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                }

                .avatar {
                    width: 36px;
                    height: 36px;
                    border-radius: 50%;
                    background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%);
                    color: white;
                    font-family: 'Sora', sans-serif;
                    font-size: 12px;
                    font-weight: 600;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    letter-spacing: 0.5px;
                }

                .nav-name {
                    font-size: 14px;
                    font-weight: 500;
                    color: #374151;
                }

                .btn-logout {
                    background: transparent;
                    border: 1px solid #e5e7eb;
                    color: #6b7280;
                    padding: 7px 14px;
                    border-radius: 8px;
                    font-family: 'DM Sans', sans-serif;
                    font-size: 13px;
                    font-weight: 400;
                    cursor: pointer;
                    transition: all 0.15s ease;
                    display: flex;
                    align-items: center;
                    gap: 6px;
                }

                .btn-logout:hover {
                    background: #fef2f2;
                    border-color: #fecaca;
                    color: #dc2626;
                }

                .dash-body {
                    max-width: 1100px;
                    margin: 0 auto;
                    padding: 40px 32px;
                }

                .dash-greeting {
                    margin-bottom: 36px;
                }

                .dash-greeting h1 {
                    font-family: 'Sora', sans-serif;
                    font-size: 28px;
                    font-weight: 700;
                    color: #0f0f0f;
                    letter-spacing: -0.6px;
                    line-height: 1.2;
                }

                .dash-greeting p {
                    font-size: 15px;
                    color: #9ca3af;
                    margin-top: 6px;
                    font-weight: 300;
                }

                .stats-row {
                    display: grid;
                    grid-template-columns: repeat(3, 1fr);
                    gap: 16px;
                    margin-bottom: 32px;
                }

                .stat-card {
                    background: white;
                    border: 1px solid rgba(0,0,0,0.06);
                    border-radius: 16px;
                    padding: 20px 24px;
                    display: flex;
                    align-items: center;
                    gap: 16px;
                }

                .stat-icon {
                    width: 40px;
                    height: 40px;
                    border-radius: 10px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    flex-shrink: 0;
                }

                .stat-icon svg {
                    width: 18px;
                    height: 18px;
                }

                .stat-num {
                    font-family: 'Sora', sans-serif;
                    font-size: 22px;
                    font-weight: 700;
                    color: #0f0f0f;
                    line-height: 1;
                }

                .stat-label {
                    font-size: 12px;
                    color: #9ca3af;
                    margin-top: 3px;
                    font-weight: 400;
                }

                .alert {
                    margin-bottom: 24px;
                    padding: 13px 16px;
                    border-radius: 12px;
                    font-size: 13.5px;
                    font-weight: 400;
                    display: flex;
                    align-items: center;
                    gap: 10px;
                }

                .alert svg { width: 16px; height: 16px; flex-shrink: 0; }

                .alert-error { background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; }
                .alert-success { background: #f0fdf4; color: #15803d; border: 1px solid #bbf7d0; }

                .cols {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 24px;
                }

                .card {
                    background: white;
                    border: 1px solid rgba(0,0,0,0.06);
                    border-radius: 20px;
                    overflow: hidden;
                }

                .card-header {
                    padding: 22px 24px 0;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                }

                .card-title {
                    font-family: 'Sora', sans-serif;
                    font-size: 15px;
                    font-weight: 600;
                    color: #0f0f0f;
                    letter-spacing: -0.2px;
                }

                .card-count {
                    font-size: 12px;
                    color: #9ca3af;
                    background: #f3f4f6;
                    padding: 3px 10px;
                    border-radius: 20px;
                }

                .card-body {
                    padding: 16px 24px 24px;
                }

                .empty-state {
                    text-align: center;
                    padding: 48px 0;
                    color: #d1d5db;
                }

                .empty-state svg {
                    width: 36px;
                    height: 36px;
                    margin: 0 auto 12px;
                    opacity: 0.4;
                }

                .empty-state p {
                    font-size: 13px;
                    color: #9ca3af;
                }

                .job-item {
                    padding: 16px;
                    border: 1px solid #f3f4f6;
                    border-radius: 12px;
                    margin-bottom: 10px;
                    background: #fafafa;
                    transition: border-color 0.15s, box-shadow 0.15s;
                }

                .job-item:last-child { margin-bottom: 0; }

                .job-item:hover {
                    border-color: #e5e7eb;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.04);
                }

                .job-top {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 8px;
                }

                .job-title {
                    font-size: 14px;
                    font-weight: 500;
                    color: #111827;
                    letter-spacing: -0.1px;
                }

                .badge-applied {
                    display: flex;
                    align-items: center;
                    gap: 4px;
                    background: #f0fdf4;
                    color: #15803d;
                    font-size: 11px;
                    font-weight: 500;
                    padding: 3px 10px;
                    border-radius: 20px;
                    border: 1px solid #bbf7d0;
                    white-space: nowrap;
                    flex-shrink: 0;
                }

                .badge-applied svg { width: 11px; height: 11px; }

                .apply-section {
                    margin-top: 12px;
                    padding-top: 12px;
                    border-top: 1px solid #f3f4f6;
                }

                .btn-apply-now {
                    background: transparent;
                    border: none;
                    color: #6366f1;
                    font-family: 'DM Sans', sans-serif;
                    font-size: 13px;
                    font-weight: 500;
                    cursor: pointer;
                    padding: 0;
                    display: flex;
                    align-items: center;
                    gap: 4px;
                    transition: gap 0.15s;
                }

                .btn-apply-now:hover { gap: 7px; }
                .btn-apply-now svg { width: 14px; height: 14px; }

                .file-upload-area {
                    display: flex;
                    flex-direction: column;
                    gap: 10px;
                }

                .file-input-wrap {
                    position: relative;
                    border: 1.5px dashed #d1d5db;
                    border-radius: 10px;
                    padding: 12px 14px;
                    background: white;
                    cursor: pointer;
                    transition: border-color 0.15s;
                    display: flex;
                    align-items: center;
                    gap: 10px;
                }

                .file-input-wrap:hover { border-color: #a5b4fc; }
                .file-input-wrap svg { width: 15px; height: 15px; color: #9ca3af; flex-shrink: 0; }

                .file-input-wrap input {
                    position: absolute;
                    inset: 0;
                    opacity: 0;
                    cursor: pointer;
                    width: 100%;
                }

                .file-input-text {
                    font-size: 12.5px;
                    color: #9ca3af;
                }

                .file-name {
                    font-size: 12.5px;
                    color: #374151;
                    font-weight: 500;
                }

                .btn-row {
                    display: flex;
                    gap: 8px;
                }

                .btn-submit {
                    background: #6366f1;
                    color: white;
                    border: none;
                    padding: 9px 16px;
                    border-radius: 8px;
                    font-family: 'DM Sans', sans-serif;
                    font-size: 13px;
                    font-weight: 500;
                    cursor: pointer;
                    transition: background 0.15s, opacity 0.15s;
                    display: flex;
                    align-items: center;
                    gap: 6px;
                }

                .btn-submit svg { width: 14px; height: 14px; }
                .btn-submit:hover { background: #4f46e5; }
                .btn-submit:disabled { opacity: 0.5; cursor: not-allowed; }

                .btn-cancel {
                    background: #f3f4f6;
                    color: #6b7280;
                    border: none;
                    padding: 9px 14px;
                    border-radius: 8px;
                    font-family: 'DM Sans', sans-serif;
                    font-size: 13px;
                    font-weight: 400;
                    cursor: pointer;
                    transition: background 0.15s;
                }

                .btn-cancel:hover { background: #e5e7eb; }

                .app-item {
                    padding: 16px;
                    border: 1px solid #f3f4f6;
                    border-radius: 12px;
                    margin-bottom: 10px;
                    background: #fafafa;
                    transition: border-color 0.15s;
                }

                .app-item:last-child { margin-bottom: 0; }
                .app-item:hover { border-color: #e5e7eb; }

                .app-top {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 8px;
                }

                .app-title {
                    font-size: 14px;
                    font-weight: 500;
                    color: #111827;
                }

                .status-badge {
                    display: flex;
                    align-items: center;
                    gap: 5px;
                    font-size: 11px;
                    font-weight: 500;
                    padding: 3px 10px;
                    border-radius: 20px;
                    border: 1px solid transparent;
                    white-space: nowrap;
                    flex-shrink: 0;
                }

                .status-dot {
                    width: 6px;
                    height: 6px;
                    border-radius: 50%;
                    flex-shrink: 0;
                }

                .app-date {
                    font-size: 11.5px;
                    color: #9ca3af;
                    margin-top: 8px;
                    display: flex;
                    align-items: center;
                    gap: 5px;
                }

                .app-date svg { width: 12px; height: 12px; }

                @media (max-width: 768px) {
                    .dash-nav { padding: 0 20px; }
                    .dash-body { padding: 28px 20px; }
                    .stats-row { grid-template-columns: 1fr 1fr; }
                    .cols { grid-template-columns: 1fr; }
                    .dash-greeting h1 { font-size: 22px; }
                }

                @media (max-width: 480px) {
                    .stats-row { grid-template-columns: 1fr; }
                    .nav-name { display: none; }
                }
            `}</style>

            <div className="dash-root">
                {/* Nav */}
                <nav className="dash-nav">
                    <div className="nav-brand">
                        <div className="nav-brand-dot" />
                        RecruitAI
                    </div>
                    <div className="nav-right">
                        <div className="avatar">{initials || "CA"}</div>
                        <span className="nav-name">{userName}</span>
                        <button onClick={logout} className="btn-logout">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" width="14" height="14">
                                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" strokeLinecap="round" strokeLinejoin="round" />
                                <polyline points="16 17 21 12 16 7" strokeLinecap="round" strokeLinejoin="round" />
                                <line x1="21" y1="12" x2="9" y2="12" strokeLinecap="round" />
                            </svg>
                            Sign out
                        </button>
                    </div>
                </nav>

                <div className="dash-body">
                    {/* Greeting */}
                    <div className="dash-greeting">
                        <h1>Good to see you, {userName.split(" ")[0]} 👋</h1>
                        <p>Browse open roles and track the status of your applications.</p>
                    </div>

                    {/* Stats */}
                    <div className="stats-row">
                        <div className="stat-card">
                            <div className="stat-icon" style={{ background: "#eef2ff" }}>
                                <svg viewBox="0 0 24 24" fill="none" stroke="#6366f1" strokeWidth="1.8">
                                    <rect x="2" y="7" width="20" height="14" rx="2" strokeLinecap="round" strokeLinejoin="round" />
                                    <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                            </div>
                            <div>
                                <div className="stat-num">{jobs.length}</div>
                                <div className="stat-label">Open positions</div>
                            </div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-icon" style={{ background: "#f0fdf4" }}>
                                <svg viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="1.8">
                                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" strokeLinecap="round" strokeLinejoin="round" />
                                    <polyline points="14 2 14 8 20 8" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                            </div>
                            <div>
                                <div className="stat-num">{applications.length}</div>
                                <div className="stat-label">Applications sent</div>
                            </div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-icon" style={{ background: "#fefce8" }}>
                                <svg viewBox="0 0 24 24" fill="none" stroke="#eab308" strokeWidth="1.8">
                                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                            </div>
                            <div>
                                <div className="stat-num">
                                    {applications.filter(a => a.status === "Shortlisted").length}
                                </div>
                                <div className="stat-label">Shortlisted</div>
                            </div>
                        </div>
                    </div>

                    {/* Alert */}
                    {message && (
                        <div className={`alert ${message.type === "error" ? "alert-error" : "alert-success"}`}>
                            {message.type === "error" ? (
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <circle cx="12" cy="12" r="10" />
                                    <line x1="12" y1="8" x2="12" y2="12" strokeLinecap="round" />
                                    <line x1="12" y1="16" x2="12.01" y2="16" strokeLinecap="round" />
                                </svg>
                            ) : (
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" strokeLinecap="round" strokeLinejoin="round" />
                                    <polyline points="22 4 12 14.01 9 11.01" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                            )}
                            {message.text}
                        </div>
                    )}

                    {/* Main columns */}
                    <div className="cols">
                        {/* Open Positions */}
                        <div className="card">
                            <div className="card-header">
                                <span className="card-title">Open Positions</span>
                                <span className="card-count">{jobs.length} roles</span>
                            </div>
                            <div className="card-body">
                                {dataLoading ? (
                                    <div style={{ padding: 16 }}>
                                        <div className="skeleton" style={{ height: 28, width: "70%", marginBottom: 12 }} />
                                        <div className="skeleton" style={{ height: 16, width: "40%", marginBottom: 24 }} />
                                        <div className="skeleton" style={{ height: 28, width: "80%", marginBottom: 12 }} />
                                        <div className="skeleton" style={{ height: 16, width: "50%" }} />
                                    </div>
                                ) : fetchError ? (
                                    <div className="empty-state">
                                        <p style={{ color: "#dc2626", fontWeight: 500 }}>Unable to load jobs. Please refresh.</p>
                                    </div>
                                ) : jobs.length === 0 ? (
                                    <div className="empty-state">
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                                            <rect x="2" y="7" width="20" height="14" rx="2" />
                                            <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" strokeLinecap="round" />
                                        </svg>
                                        <p>No open positions right now.</p>
                                    </div>
                                ) : (
                                    jobs.map(job => {
                                        const alreadyApplied = hasApplied(job._id)
                                        return (
                                            <div key={job._id} className="job-item">
                                                <div className="job-top">
                                                    <span className="job-title">{job.jobTitle}</span>
                                                    {alreadyApplied && (
                                                        <span className="badge-applied">
                                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                                                <polyline points="20 6 9 17 4 12" strokeLinecap="round" strokeLinejoin="round" />
                                                            </svg>
                                                            Applied
                                                        </span>
                                                    )}
                                                </div>
                                                {!alreadyApplied && (
                                                    <div className="apply-section">
                                                        {selectedJob === job._id ? (
                                                            <div className="file-upload-area">
                                                                <div className="file-input-wrap">
                                                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                                                                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" strokeLinecap="round" strokeLinejoin="round" />
                                                                        <polyline points="17 8 12 3 7 8" strokeLinecap="round" strokeLinejoin="round" />
                                                                        <line x1="12" y1="3" x2="12" y2="15" strokeLinecap="round" />
                                                                    </svg>
                                                                    <input
                                                                        type="file"
                                                                        accept=".pdf,.doc,.docx"
                                                                        onChange={(e: any) => setFile(e.target.files[0])}
                                                                    />
                                                                    {file
                                                                        ? <span className="file-name">{file.name}</span>
                                                                        : <span className="file-input-text">Upload resume — PDF, DOC, DOCX</span>
                                                                    }
                                                                </div>
                                                                <div className="btn-row">
                                                                    <button
                                                                        onClick={() => handleApply(job._id)}
                                                                        disabled={loading}
                                                                        className="btn-submit"
                                                                    >
                                                                        {loading ? (
                                                                            <>Submitting…</>
                                                                        ) : (
                                                                            <>
                                                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                                                    <line x1="22" y1="2" x2="11" y2="13" strokeLinecap="round" />
                                                                                    <polygon points="22 2 15 22 11 13 2 9 22 2" strokeLinecap="round" strokeLinejoin="round" />
                                                                                </svg>
                                                                                Submit Resume
                                                                            </>
                                                                        )}
                                                                    </button>
                                                                    <button
                                                                        onClick={() => { setSelectedJob(null); setFile(null) }}
                                                                        className="btn-cancel"
                                                                    >
                                                                        Cancel
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <button
                                                                onClick={() => setSelectedJob(job._id)}
                                                                className="btn-apply-now"
                                                            >
                                                                Apply now
                                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                                    <line x1="5" y1="12" x2="19" y2="12" strokeLinecap="round" />
                                                                    <polyline points="12 5 19 12 12 19" strokeLinecap="round" strokeLinejoin="round" />
                                                                </svg>
                                                            </button>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        )
                                    })
                                )}
                            </div>
                        </div>

                        {/* My Applications */}
                        <div className="card">
                            <div className="card-header">
                                <span className="card-title">My Applications</span>
                                <span className="card-count">{applications.length} total</span>
                            </div>
                            <div className="card-body">
                                {dataLoading ? (
                                    <div style={{ padding: 16 }}>
                                        <div className="skeleton" style={{ height: 60, width: "100%", marginBottom: 16 }} />
                                        <div className="skeleton" style={{ height: 60, width: "100%" }} />
                                    </div>
                                ) : applications.length === 0 ? (
                                    <div className="empty-state">
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" strokeLinecap="round" strokeLinejoin="round" />
                                            <polyline points="14 2 14 8 20 8" strokeLinecap="round" strokeLinejoin="round" />
                                        </svg>
                                        <p>No applications yet. Apply to a role!</p>
                                    </div>
                                ) : (
                                    applications.map(app => {
                                        const s = getStatusStyle(app.status)

                                        return (
                                            <div key={app._id} className="app-item">
                                                <div className="app-top">
                                                    <span className="app-title">{app.jobId?.jobTitle || "Job"}</span>
                                                    <span
                                                        className="status-badge"
                                                        style={{
                                                            background: s.bg,
                                                            color: s.text,
                                                            borderColor: s.border
                                                        }}
                                                    >
                                                        <span className="status-dot" style={{ background: s.dot }} />
                                                        {app.status}
                                                    </span>
                                                </div>
                                                <div className="app-date">
                                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                                                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" strokeLinecap="round" strokeLinejoin="round" />
                                                        <line x1="16" y1="2" x2="16" y2="6" strokeLinecap="round" />
                                                        <line x1="8" y1="2" x2="8" y2="6" strokeLinecap="round" />
                                                        <line x1="3" y1="10" x2="21" y2="10" strokeLinecap="round" />
                                                    </svg>
                                                    {new Date(app.appliedAt).toLocaleDateString("en-US", {
                                                        month: "short", day: "numeric", year: "numeric"
                                                    })}
                                                </div>

                                                {(() => {
                                                    const interview = getInterviewForApp(app)

                                                    if (app.status === "Interview Invited" && interview?.token) {
                                                        return (
                                                            <button
                                                                onClick={() => router.push(`/interview/${interview.token}`)}
                                                                style={{
                                                                    marginTop: 10,
                                                                    width: "100%",
                                                                    background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
                                                                    color: "white",
                                                                    border: "none",
                                                                    borderRadius: 8,
                                                                    padding: "10px 16px",
                                                                    fontSize: 13,
                                                                    fontWeight: 500,
                                                                    cursor: "pointer",
                                                                    fontFamily: "inherit",
                                                                    display: "flex",
                                                                    alignItems: "center",
                                                                    justifyContent: "center",
                                                                    gap: 6
                                                                }}
                                                            >
                                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                                                                    <polygon points="5 3 19 12 5 21 5 3" fill="white" stroke="none"/>
                                                                </svg>
                                                                Take Interview Now
                                                            </button>
                                                        )
                                                    }

                                                    if (app.status === "Interview Completed" && interview?.report?.overallScore !== undefined) {
                                                        const score = interview.report.overallScore
                                                        return (
                                                            <div style={{
                                                                marginTop: 10,
                                                                padding: "8px 12px",
                                                                borderRadius: 8,
                                                                textAlign: "center" as const,
                                                                fontSize: 13,
                                                                fontWeight: 500,
                                                                background: score >= 70 ? "#f0fdf4" : score >= 50 ? "#fefce8" : "#fef2f2",
                                                                color: score >= 70 ? "#15803d" : score >= 50 ? "#92400e" : "#dc2626",
                                                                border: `1px solid ${score >= 70 ? "#bbf7d0" : score >= 50 ? "#fde68a" : "#fecaca"}`
                                                            }}>
                                                                Interview Score: {score}%
                                                            </div>
                                                        )
                                                    }

                                                    return null
                                                })()}
                                            </div>
                                        )
                                    })
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    )
}