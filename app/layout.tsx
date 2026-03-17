import "./globals.css"

export const metadata = {
  title: "AI Recruitment Platform",
  description: "ATS + AI Interview System",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="flex items-center justify-center min-h-screen">
        {children}
      </body>
    </html>
  )
}