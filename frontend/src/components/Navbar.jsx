import React from 'react';
import { Database, MessageSquare, Shield, Activity } from 'lucide-react';

export default function Navbar({ activeTab, setActiveTab, connectionCount = 0, serverOnline = true }) {
  return (
    <header className="card" style={{ borderTop: 0, borderLeft: 0, borderRight: 0, borderRadius: 0, padding: '0.875rem 1.5rem' }}>
      <div style={{ maxWidth: '1280px', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        {/* Brand */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{
            width: '36px',
            height: '36px',
            borderRadius: '8px',
            background: 'linear-gradient(135deg, #4f46e5 0%, #06b6d4 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 2px 10px rgba(99, 102, 241, 0.4)'
          }}>
            <Database size={20} color="#ffffff" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontWeight: 700, fontSize: '1.125rem', letterSpacing: '-0.02em', color: '#f8fafc' }}>
                QueryMind
              </span>
              <span className="badge badge-info" style={{ fontSize: '0.65rem', padding: '0.1rem 0.4rem' }}>
                MVP v1.0
              </span>
            </div>
            <p style={{ margin: 0, fontSize: '0.75rem', color: '#94a3b8' }}>
              Text-to-SQL for any PostgreSQL database
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#090d16', padding: '0.25rem', borderRadius: '0.5rem', border: '1px solid #1e293b' }}>
          <button
            onClick={() => setActiveTab('connections')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.5rem 1rem',
              borderRadius: '0.375rem',
              fontSize: '0.875rem',
              fontWeight: 500,
              border: 'none',
              cursor: 'pointer',
              background: activeTab === 'connections' ? '#1e293b' : 'transparent',
              color: activeTab === 'connections' ? '#f8fafc' : '#94a3b8',
              transition: 'all 0.15s ease'
            }}
          >
            <Database size={16} />
            <span>Connections</span>
            {connectionCount > 0 && (
              <span style={{
                background: activeTab === 'connections' ? '#4f46e5' : '#334155',
                color: '#fff',
                fontSize: '0.7rem',
                padding: '0.1rem 0.4rem',
                borderRadius: '9999px',
                fontWeight: 600
              }}>
                {connectionCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('chat')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.5rem 1rem',
              borderRadius: '0.375rem',
              fontSize: '0.875rem',
              fontWeight: 500,
              border: 'none',
              cursor: 'pointer',
              background: activeTab === 'chat' ? '#1e293b' : 'transparent',
              color: activeTab === 'chat' ? '#f8fafc' : '#94a3b8',
              transition: 'all 0.15s ease'
            }}
          >
            <MessageSquare size={16} />
            <span>Ask Questions</span>
          </button>
        </nav>

        {/* Server & Safety Status */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div className="badge badge-info" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Shield size={13} />
            <span>Read-Only SELECT</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.75rem', color: serverOnline ? '#34d399' : '#f87171' }}>
            <span style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              backgroundColor: serverOnline ? '#10b981' : '#ef4444',
              display: 'inline-block',
              boxShadow: serverOnline ? '0 0 8px #10b981' : 'none'
            }} />
            <span>{serverOnline ? 'FastAPI Online' : 'Connecting...'}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
