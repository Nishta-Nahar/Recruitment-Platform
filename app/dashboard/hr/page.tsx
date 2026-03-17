"use client"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { getJobsByHR } from "../../../services/api"
import JobRequirementsTab from "./components/JobRequirementsTab"
import CandidatesTab from "./components/CandidatesTab"
import ResultsTab from "./components/ResultsTab"

export default function HRDashboard() {
    const router = useRouter()
    const [jobs, setJobs] = useState<any[]>([])
    const [allCandidates, setAllCandidates] = useState<any[]>([])
    const [interviews, setInterviews] = useState<any[]>([])
    const [inviteLinks, setInviteLinks] = useState<{ [key: string]: string }>({})
    
    const [userName, setUserName] = useState("")
    const [activeTab, setActiveTab] = useState<"jobs" | "all_candidates" | "recordings">("jobs")
    const [dataLoading, setDataLoading] = useState(true)

    useEffect(() => {
        const token = localStorage.getItem("token")
        const user = JSON.parse(localStorage.getItem("user") || "{}")
        if (!token || user.role !== "hr") {
            router.push("/login")
            return
        }
        setUserName(user.name || "HR")
        fetchAllData(token)
    }, [router])

    const fetchAllData = async (token: string) => {
        setDataLoading(true)
        try {
            const [jobsRes, candsRes, intvRes] = await Promise.all([
                getJobsByHR(token),
                fetch("http://localhost:5000/api/applications/hr/all", { headers: { Authorization: `Bearer ${token}` } }),
                fetch("http://localhost:5000/api/interview/hr/all", { headers: { Authorization: `Bearer ${token}` } })
            ])
            
            if (!jobsRes.message) setJobs(jobsRes)
            
            const candsData = await candsRes.json()
            if (!candsData.error) setAllCandidates(candsData)
            
            const intvData = await intvRes.json()
            if (!intvData.error) setInterviews(intvData)
        } catch (err) {
            console.error("Failed to fetch dashboard data", err)
        }
        setDataLoading(false)
    }

    const handleLogout = () => {
        localStorage.removeItem("token")
        localStorage.removeItem("user")
        router.push("/login")
    }

    const totalApps = allCandidates.length
    const totalShortlisted = allCandidates.filter(a => a.status === "Shortlisted" || a.status === "Interview Invited" || a.status === "Interview Completed").length
    const passRate = totalApps > 0 ? Math.round((totalShortlisted / totalApps) * 100) : 0
    const initials = userName.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2)

    return (
        <>
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600;700&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;1,9..40,300&display=swap');
                * { box-sizing: border-box; margin: 0; padding: 0; }
                body { font-family: 'DM Sans', sans-serif; }
                .hr-root { min-height: 100vh; background: #f8f7f4; background-image: radial-gradient(circle at 15% 15%, rgba(16,185,129,0.04) 0%, transparent 50%), radial-gradient(circle at 85% 85%, rgba(99,102,241,0.04) 0%, transparent 50%); }
                .hr-nav { position: sticky; top: 0; z-index: 50; background: rgba(255,255,255,0.85); backdrop-filter: blur(12px); border-bottom: 1px solid rgba(0,0,0,0.06); padding: 0 32px; height: 64px; display: flex; align-items: center; justify-content: space-between; }
                .nav-brand { font-family: 'Sora', sans-serif; font-size: 17px; font-weight: 700; color: #0f0f0f; letter-spacing: -0.4px; display: flex; align-items: center; gap: 10px; }
                .nav-brand-dot { width: 8px; height: 8px; border-radius: 50%; background: linear-gradient(135deg, #10b981, #6366f1); }
                .nav-right { display: flex; align-items: center; gap: 12px; }
                .nav-role-badge { font-size: 11px; font-weight: 500; background: #f0fdf4; color: #15803d; border: 1px solid #bbf7d0; padding: 3px 10px; border-radius: 20px; }
                .avatar { width: 36px; height: 36px; border-radius: 50%; background: linear-gradient(135deg, #10b981 0%, #6366f1 100%); color: white; font-family: 'Sora', sans-serif; font-size: 12px; font-weight: 600; display: flex; align-items: center; justify-content: center; letter-spacing: 0.5px; }
                .nav-name { font-size: 14px; font-weight: 500; color: #374151; }
                .btn-logout { background: transparent; border: 1px solid #e5e7eb; color: #6b7280; padding: 7px 14px; border-radius: 8px; font-family: 'DM Sans', sans-serif; font-size: 13px; cursor: pointer; transition: all 0.15s ease; display: flex; align-items: center; gap: 6px; }
                .btn-logout:hover { background: #fef2f2; border-color: #fecaca; color: #dc2626; }
                .hr-body { max-width: 1200px; margin: 0 auto; padding: 40px 32px; }
                .hr-greeting { margin-bottom: 36px; }
                .hr-greeting h1 { font-family: 'Sora', sans-serif; font-size: 28px; font-weight: 700; color: #0f0f0f; letter-spacing: -0.6px; line-height: 1.2; }
                .hr-greeting p { font-size: 15px; color: #9ca3af; margin-top: 6px; font-weight: 300; }
                .stats-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 32px; }
                .stat-card { background: white; border: 1px solid rgba(0,0,0,0.06); border-radius: 16px; padding: 20px 22px; display: flex; align-items: center; gap: 14px; }
                .stat-icon { width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
                .stat-icon svg { width: 18px; height: 18px; }
                .stat-num { font-family: 'Sora', sans-serif; font-size: 22px; font-weight: 700; color: #0f0f0f; line-height: 1; }
                .stat-label { font-size: 12px; color: #9ca3af; margin-top: 3px; }
                .tab-bar { display: flex; gap: 12px; margin-bottom: 24px; border-bottom: 1px solid #e5e7eb; padding-bottom: 12px; }
                .tab-btn { padding: 10px 20px; border-radius: 10px; font-size: 14px; font-weight: 600; cursor: pointer; font-family: 'DM Sans', sans-serif; border: none; transition: all 0.2s; }
                .tab-active { background: #0f0f0f; color: white; }
                .tab-inactive { background: #f3f4f6; color: #6b7280; }
                .tab-inactive:hover { background: #e5e7eb; color: #374151; }
            `}</style>
            
            <div className="hr-root">
                <nav className="hr-nav">
                    <div className="nav-brand"><div className="nav-brand-dot" />RecruitAI</div>
                    <div className="nav-right">
                        <span className="nav-role-badge">HR Portal</span>
                        <div className="avatar">{initials || "HR"}</div>
                        <span className="nav-name">{userName}</span>
                        <button onClick={handleLogout} className="btn-logout">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" width="14" height="14">
                                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" strokeLinecap="round" strokeLinejoin="round" />
                                <polyline points="16 17 21 12 16 7" strokeLinecap="round" strokeLinejoin="round" />
                                <line x1="21" y1="12" x2="9" y2="12" strokeLinecap="round" />
                            </svg>
                            Sign out
                        </button>
                    </div>
                </nav>

                <div className="hr-body">
                    <div className="hr-greeting">
                        <h1>HR Dashboard</h1>
                        <p>Post job requirements and review candidate applications.</p>
                    </div>

                    <div className="stats-row">
                        <div className="stat-card">
                            <div className="stat-icon" style={{ background: "#eff6ff" }}><svg viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="1.8"><rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" /></svg></div>
                            <div><div className="stat-num">{jobs.length}</div><div className="stat-label">Active Jobs</div></div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-icon" style={{ background: "#faf5ff" }}><svg viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" strokeWidth="1.8"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg></div>
                            <div><div className="stat-num">{totalApps}</div><div className="stat-label">Total Applicants</div></div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-icon" style={{ background: "#f0fdf4" }}><svg viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="1.8"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg></div>
                            <div><div className="stat-num">{totalShortlisted}</div><div className="stat-label">Shortlisted</div></div>
                        </div>
                        <div className="stat-card">
                            <div className="stat-icon" style={{ background: "#fefce8" }}><svg viewBox="0 0 24 24" fill="none" stroke="#eab308" strokeWidth="1.8"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg></div>
                            <div><div className="stat-num">{passRate}%</div><div className="stat-label">Pass Rate</div></div>
                        </div>
                    </div>

                    <div className="tab-bar">
                        <button className={`tab-btn ${activeTab === 'jobs' ? 'tab-active' : 'tab-inactive'}`} onClick={() => setActiveTab('jobs')}>Job Requirements</button>
                        <button className={`tab-btn ${activeTab === 'all_candidates' ? 'tab-active' : 'tab-inactive'}`} onClick={() => setActiveTab('all_candidates')}>All Candidates</button>
                        <button className={`tab-btn ${activeTab === 'recordings' ? 'tab-active' : 'tab-inactive'}`} onClick={() => setActiveTab('recordings')}>Recordings</button>
                    </div>

                    {dataLoading ? (
                        <div style={{ textAlign: "center", padding: "40px", color: "#9ca3af" }}>Loading data from server...</div>
                    ) : (
                        <div>
                            {activeTab === "jobs" && <JobRequirementsTab jobs={jobs} setJobs={setJobs} inviteLinks={inviteLinks} setInviteLinks={setInviteLinks} />}
                            {activeTab === "all_candidates" && <CandidatesTab candidates={allCandidates} interviews={interviews} />}
                            {activeTab === "recordings" && <ResultsTab interviews={interviews} />}
                        </div>
                    )}
                </div>
            </div>
        </>
    )
}