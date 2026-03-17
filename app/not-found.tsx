import Link from 'next/link';

export default function NotFound() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#f8f7f4', fontFamily: "'DM Sans', sans-serif" }}>
      <h1 style={{ fontSize: '72px', fontWeight: 700, margin: 0, color: '#0f0f0f', fontFamily: "'Sora', sans-serif", letterSpacing: '-2px' }}>404</h1>
      <h2 style={{ fontSize: '24px', fontWeight: 500, margin: '16px 0', color: '#374151' }}>Page Not Found</h2>
      <p style={{ color: '#6b7280', marginBottom: '32px' }}>The page you are looking for does not exist or has been moved.</p>
      <Link href="/login" style={{ background: '#0f0f0f', color: 'white', padding: '12px 24px', borderRadius: '8px', textDecoration: 'none', fontWeight: 500, transition: '0.2s' }}>
        Return to Login
      </Link>
    </div>
  );
}
