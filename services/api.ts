const API = "http://localhost:5000/api"

export const registerUser = async (data: any) => {
    const res = await fetch(`${API}/auth/register`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(data)
    })
    const responseData = await res.json()
    if (!res.ok || responseData.error || (responseData.message && responseData.message !== "Registration successful")) {
        throw new Error(responseData.error || responseData.message || "Registration failed")
    }

    return responseData
}

export const loginUser = async (data: any) => {
    const res = await fetch(`${API}/auth/login`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(data)
    })

    return res.json()
}

export const createJobRequirement = async (data: any, token: string) => {
    const res = await fetch(`${API}/jobs`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify(data)
    })
    return res.json()
}

export const getJobsByHR = async (token: string) => {
    const res = await fetch(`${API}/jobs`, {
        headers: {
            "Authorization": `Bearer ${token}`
        }
    })
    return res.json()
}

export const getAllJobs = async (token: string) => {
    const res = await fetch(`${API}/jobs/all`, {
        headers: {
            "Authorization": `Bearer ${token}`
        }
    })
    return res.json()
}

export const applyJobWithResume = async (jobId: string, formData: FormData, token: string) => {
    const res = await fetch(`${API}/resume/apply/${jobId}`, {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${token}`
        },
        body: formData
    })
    return res.json()
}

export const getCandidateApplications = async (token: string) => {
    const res = await fetch(`${API}/applications/candidate`, {
        headers: {
            "Authorization": `Bearer ${token}`
        }
    })
    return res.json()
}

export const getHRApplications = async (jobId: string, token: string) => {
    const res = await fetch(`${API}/applications/hr/${jobId}`, {
        headers: {
            "Authorization": `Bearer ${token}`
        }
    })
    return res.json()
}

export const sendInterviewInvite = async (applicationId: string, token: string) => {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api"}/interview/invite`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ applicationId })
    })
    return res.json()
}

export const getHRInterviews = async (token: string) => {
    const res = await fetch("http://localhost:5000/api/interview/hr/all", {
        headers: { Authorization: `Bearer ${token}` }
    })
    return res.json()
}

export const getInterviewReport = async (id: string, token: string) => {
    const res = await fetch(`${API}/interview/report/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
    })
    return res.json()
}

export const getCandidateInterviews = async (token: string) => {
    const res = await fetch(`${API}/interview/my`, {
        headers: { Authorization: `Bearer ${token}` }
    })
    return res.json()
}
