"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"

interface StatData {
    users: number
    jobs: number
    applications: number
    interviews: number
}

interface UserData {
    _id: string
    name: string
    email: string
    role: string
    createdAt: string
    isActive?: boolean
}

export default function AdminDashboard() {
    const router = useRouter()
    const [stats, setStats] = useState<StatData | null>(null)
    const [users, setUsers] = useState<UserData[]>([])
    const [settings, setSettings] = useState({ atsKeywordsStrictness: 50, fallbackQuestions: [] as string[] })
    const [filterRole, setFilterRole] = useState("all")
    const [loading, setLoading] = useState(true)
    const [userName, setUserName] = useState("")

    useEffect(() => {
        const token = localStorage.getItem("token")
        const user = JSON.parse(localStorage.getItem("user") || "{}")

        if (!token || user.role !== "admin") {
            router.push("/login")
            return
        }

        setUserName(user.name || "Admin")
        fetchAdminData(token)
    }, [router])

    const fetchAdminData = async (token: string) => {
        try {
            const [statsRes, usersRes, settingsRes] = await Promise.all([
                fetch("http://localhost:5000/api/admin/stats", {
                    headers: { Authorization: `Bearer ${token}` }
                }),
                fetch("http://localhost:5000/api/admin/users", {
                    headers: { Authorization: `Bearer ${token}` }
                }),
                fetch("http://localhost:5000/api/admin/settings", {
                    headers: { Authorization: `Bearer ${token}` }
                })
            ])

            if (statsRes.ok) {
                const s = await statsRes.json()
                setStats(s)
            }
            if (usersRes.ok) {
                const u = await usersRes.json()
                setUsers(u)
            }
            if (settingsRes.ok) {
                const sett = await settingsRes.json()
                if (sett) setSettings({ 
                    atsKeywordsStrictness: sett.atsKeywordsStrictness || 50, 
                    fallbackQuestions: sett.fallbackQuestions || []
                })
            }
        } catch (err) {
            console.error("Failed to fetch admin data", err)
        }
        setLoading(false)
    }

    const logout = () => {
        localStorage.removeItem("token")
        localStorage.removeItem("user")
        router.push("/login")
    }

    const handleRoleChange = async (id: string, newRole: string) => {
        const token = localStorage.getItem("token")
        try {
            const res = await fetch(`http://localhost:5000/api/admin/users/${id}/role`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ role: newRole })
            })
            if (res.ok) {
                setUsers(users.map(u => u._id === id ? { ...u, role: newRole } : u))
            } else {
                alert("Failed to update role")
            }
        } catch (err) {
            console.error(err)
            alert("Error updating role")
        }
    }

    const handleStatusChange = async (id: string, isActive: boolean) => {
        const token = localStorage.getItem("token")
        try {
            const res = await fetch(`http://localhost:5000/api/admin/users/${id}/status`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify({ isActive })
            })
            if (res.ok) {
                setUsers(users.map(u => u._id === id ? { ...u, isActive } : u))
            } else {
                alert("Failed to update status")
            }
        } catch (err) {
            console.error(err)
            alert("Error updating status")
        }
    }

    const handleSaveSettings = async () => {
        const token = localStorage.getItem("token")
        try {
            const res = await fetch("http://localhost:5000/api/admin/settings", {
                method: "PUT",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                body: JSON.stringify(settings)
            })
            if (res.ok) {
                alert("Settings saved successfully!")
            } else {
                alert("Failed to save settings.")
            }
        } catch (err) {
            console.error(err)
            alert("Error saving settings")
        }
    }

    const getRoleBadge = (role: string) => {
        switch (role) {
            case "admin": return { bg: "#fef1f2", color: "#e11d48", label: "Admin" }
            case "hr": return { bg: "#eff6ff", color: "#2563eb", label: "HR" }
            case "candidate": return { bg: "#fdf4ff", color: "#c026d3", label: "Candidate" }
            default: return { bg: "#f1f5f9", color: "#475569", label: role }
        }
    }

    const filteredUsers = filterRole === "all" ? users : users.filter(u => u.role === filterRole)
    const initials = userName.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)

    return (
        <>
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600;700&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;1,9..40,300&display=swap');

                * { box-sizing: border-box; margin: 0; padding: 0; }
                body { font-family: 'DM Sans', sans-serif; background: #f8f7f4; }

                .dash-root { min-height: 100vh; background: #f8f7f4; background-image: radial-gradient(circle at 20% 20%, rgba(225,29,72,0.04) 0%, transparent 50%), radial-gradient(circle at 80% 80%, rgba(99,102,241,0.04) 0%, transparent 50%); }

                .dash-nav {
                    position: sticky; top: 0; z-index: 50; background: rgba(255,255,255,0.85); backdrop-filter: blur(12px);
                    border-bottom: 1px solid rgba(0,0,0,0.06); padding: 0 32px; height: 64px; display: flex; align-items: center; justify-content: space-between;
                }

                .nav-brand { font-family: 'Sora', sans-serif; font-size: 17px; font-weight: 700; color: #0f0f0f; letter-spacing: -0.4px; display: flex; align-items: center; gap: 10px; }
                .nav-brand-dot { width: 8px; height: 8px; border-radius: 50%; background: #e11d48; }

                .nav-right { display: flex; align-items: center; gap: 12px; }
                .avatar { width: 36px; height: 36px; border-radius: 50%; background: #e11d48; color: white; font-family: 'Sora', sans-serif; font-size: 12px; font-weight: 600; display: flex; align-items: center; justify-content: center; }
                .nav-name { font-size: 14px; font-weight: 500; color: #374151; }

                .btn-logout { background: transparent; border: 1px solid #e5e7eb; color: #6b7280; padding: 7px 14px; border-radius: 8px; font-size: 13px; font-family: 'DM Sans', sans-serif; cursor: pointer; transition: 0.15s; display: flex; align-items: center; gap: 6px; }
                .btn-logout:hover { background: #fef2f2; border-color: #fecaca; color: #dc2626; }

                .dash-body { max-width: 1200px; margin: 0 auto; padding: 40px 32px; }
                
                .header { margin-bottom: 30px; }
                .header h1 { font-family: 'Sora', sans-serif; font-size: 28px; font-weight: 700; color: #0f0f0f; letter-spacing: -0.6px; }
                .header p { font-size: 15px; color: #64748b; margin-top: 6px; }

                .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 32px; }
                .stat-card { background: white; border: 1px solid rgba(0,0,0,0.06); border-radius: 16px; padding: 22px; }
                .stat-label { font-size: 12px; color: #64748b; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; margin-bottom: 6px; }
                .stat-val { font-family: 'Sora', sans-serif; font-size: 32px; font-weight: 700; color: #0f0f0f; }

                .table-container { background: white; border: 1px solid rgba(0,0,0,0.06); border-radius: 16px; overflow: hidden; }
                .table-header { padding: 20px 24px; border-bottom: 1px solid #f1f5f9; display: flex; justify-content: space-between; align-items: center; }
                .table-title { font-family: 'Sora', sans-serif; font-size: 16px; font-weight: 600; color: #0f0f0f; }
                
                .filter-select { padding: 8px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-family: 'DM Sans', sans-serif; font-size: 13px; color: #334155; outline: none; }
                
                table { width: 100%; border-collapse: collapse; text-align: left; }
                th { background: #f8fafc; padding: 14px 24px; font-size: 12px; font-family: 'Sora', sans-serif; text-transform: uppercase; color: #64748b; font-weight: 600; border-bottom: 1px solid #e2e8f0; }
                td { padding: 16px 24px; font-size: 14px; color: #334155; border-bottom: 1px solid #f1f5f9; }
                tr:last-child td { border-bottom: none; }
                
                .role-badge { display: inline-block; padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: 600; letter-spacing: 0.3px; }
                .user-name { font-weight: 500; color: #0f0f0f; display: block; margin-bottom: 2px; }
                .user-email { font-size: 12.5px; color: #64748b; }

                .settings-section { background: white; border: 1px solid rgba(0,0,0,0.06); border-radius: 16px; padding: 32px; margin-top: 32px; }
                .settings-title { font-family: 'Sora', sans-serif; font-size: 20px; font-weight: 600; color: #0f0f0f; margin-bottom: 24px; }
                .setting-group { margin-bottom: 24px; }
                .setting-label { display: block; font-weight: 600; font-size: 14px; color: #334155; margin-bottom: 8px; }
                .setting-desc { font-size: 12.5px; color: #64748b; margin-bottom: 12px; }
                .input-range { width: 100%; max-width: 400px; accent-color: #6366f1; }
                .input-textarea { width: 100%; height: 160px; padding: 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-family: 'DM Sans', sans-serif; font-size: 14px; color: #334155; outline: none; resize: vertical; }
                .btn-save { background: #0f0f0f; color: white; border: none; padding: 12px 24px; border-radius: 8px; font-family: 'Sora', sans-serif; font-size: 14px; font-weight: 600; cursor: pointer; transition: 0.2s; }
                .btn-save:hover { background: #27272a; }

            `}</style>
            
            <div className="dash-root">
                <nav className="dash-nav">
                    <div className="nav-brand">
                        <div className="nav-brand-dot" />
                        Admin Portal
                    </div>
                    <div className="nav-right">
                        <div className="avatar">{initials || "A"}</div>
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
                    <div className="header">
                        <h1>Platform Overview</h1>
                        <p>Monitor system statistics and manage user roles.</p>
                    </div>

                    {loading ? (
                        <div style={{ padding: "40px", textAlign: "center", color: "#94a3b8" }}>Loading dashboard...</div>
                    ) : (
                        <>
                            <div className="stats-grid">
                                <div className="stat-card" style={{ borderBottom: "4px solid #e11d48" }}>
                                    <div className="stat-label">Total Users</div>
                                    <div className="stat-val">{stats?.users || 0}</div>
                                </div>
                                <div className="stat-card" style={{ borderBottom: "4px solid #6366f1" }}>
                                    <div className="stat-label">Job Postings</div>
                                    <div className="stat-val">{stats?.jobs || 0}</div>
                                </div>
                                <div className="stat-card" style={{ borderBottom: "4px solid #22c55e" }}>
                                    <div className="stat-label">Applications</div>
                                    <div className="stat-val">{stats?.applications || 0}</div>
                                </div>
                                <div className="stat-card" style={{ borderBottom: "4px solid #f59e0b" }}>
                                    <div className="stat-label">Interviews</div>
                                    <div className="stat-val">{stats?.interviews || 0}</div>
                                </div>
                            </div>

                            <div className="table-container">
                                <div className="table-header">
                                    <span className="table-title">System Users</span>
                                    <select className="filter-select" value={filterRole} onChange={(e) => setFilterRole(e.target.value)}>
                                        <option value="all">All Roles</option>
                                        <option value="candidate">Candidates</option>
                                        <option value="hr">HR Managers</option>
                                        <option value="admin">Administrators</option>
                                    </select>
                                </div>
                                <table>
                                    <thead>
                                        <tr>
                                            <th>User Details</th>
                                            <th>Role</th>
                                            <th>Joined At</th>
                                            <th>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredUsers.length === 0 ? (
                                            <tr>
                                                <td colSpan={3} style={{ textAlign: "center", padding: "40px", color: "#94a3b8" }}>No users found.</td>
                                            </tr>
                                        ) : (
                                            filteredUsers.map(u => {
                                                const roleS = getRoleBadge(u.role)
                                                return (
                                                    <tr key={u._id} style={{ opacity: u.isActive === false ? 0.7 : 1 }}>
                                                        <td>
                                                            <span className="user-name" style={{ textDecoration: u.isActive === false ? "line-through" : "none", color: u.isActive === false ? "#94a3b8" : "#0f0f0f" }}>{u.name}</span>
                                                            <span className="user-email" style={{ textDecoration: u.isActive === false ? "line-through" : "none" }}>{u.email}</span>
                                                        </td>
                                                        <td>
                                                            <select
                                                                className="role-badge" 
                                                                style={{ background: roleS.bg, color: roleS.color, border: "1px solid transparent", cursor: "pointer", outline: "none", appearance: "none", paddingRight: 16 }}
                                                                value={u.role}
                                                                onChange={(e) => handleRoleChange(u._id, e.target.value)}
                                                                disabled={u.isActive === false}
                                                            >
                                                                <option value="candidate">Candidate</option>
                                                                <option value="hr">HR</option>
                                                                <option value="admin">Admin</option>
                                                            </select>
                                                        </td>
                                                        <td style={{ color: "#64748b", fontSize: "13px" }}>
                                                            {new Date(u.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
                                                        </td>
                                                        <td>
                                                            <button 
                                                                onClick={() => handleStatusChange(u._id, u.isActive === false ? true : false)}
                                                                style={{
                                                                    background: u.isActive === false ? "#10b981" : "#ef4444",
                                                                    color: "white", padding: "6px 12px", borderRadius: "6px", fontSize: "11px", border: "none", cursor: "pointer",
                                                                    fontWeight: 600, transition: "0.2s"
                                                                }}
                                                            >
                                                                {u.isActive === false ? "Activate" : "Deactivate"}
                                                            </button>
                                                        </td>
                                                    </tr>
                                                )
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            <div className="settings-section">
                                <h2 className="settings-title">Global Platform Settings</h2>
                                
                                <div className="setting-group">
                                    <label className="setting-label">ATS Strictness Threshold: {settings.atsKeywordsStrictness}%</label>
                                    <p className="setting-desc">Sets the default required keyword match percentage for candidate resumes if the HR manager does not provide one.</p>
                                    <input 
                                        type="range" 
                                        min="0" max="100" 
                                        className="input-range"
                                        value={settings.atsKeywordsStrictness}
                                        onChange={(e) => setSettings({ ...settings, atsKeywordsStrictness: parseInt(e.target.value) })}
                                    />
                                </div>

                                <div className="setting-group">
                                    <label className="setting-label">AI Interview Fallback Questions</label>
                                    <p className="setting-desc">If the resume parsing or AI question generation fails during the interview, the candidate will be asked these fallback questions. One question per line.</p>
                                    <textarea 
                                        className="input-textarea"
                                        value={settings.fallbackQuestions.join("\n")}
                                        onChange={(e) => setSettings({...settings, fallbackQuestions: e.target.value.split("\n").filter(q => q.trim() !== "") })}
                                    />
                                </div>

                                <button onClick={handleSaveSettings} className="btn-save">Save Settings</button>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </>
    )
}
