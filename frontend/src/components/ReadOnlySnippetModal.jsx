import React, { useState } from 'react';
import { X, Copy, Check, ShieldCheck } from 'lucide-react';

const SQL_SNIPPET = `-- Run this in your PostgreSQL database (replace 'your_db' and 'change_me'):
CREATE ROLE querymind_ro LOGIN PASSWORD 'change_me';
GRANT CONNECT ON DATABASE your_db TO querymind_ro;
GRANT USAGE ON SCHEMA public TO querymind_ro;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO querymind_ro;
ALTER ROLE querymind_ro SET default_transaction_read_only = on;
ALTER ROLE querymind_ro SET statement_timeout = '10s';
`;

export default function ReadOnlySnippetModal({ isOpen, onClose }) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(SQL_SNIPPET);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.75)',
      backdropFilter: 'blur(4px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 50,
      padding: '1rem'
    }}>
      <div className="card" style={{ maxWidth: '600px', width: '100%', padding: '1.5rem', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ShieldCheck size={20} color="#34d399" />
            <h3 style={{ margin: 0, fontSize: '1.125rem', fontWeight: 600, color: '#f8fafc' }}>
              Create Read-Only PostgreSQL User
            </h3>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '0.25rem' }}
          >
            <X size={20} />
          </button>
        </div>

        <p style={{ fontSize: '0.875rem', color: '#94a3b8', lineHeight: 1.5, marginBottom: '1rem' }}>
          QueryMind only runs SELECT queries. For the best security, run the following SQL inside your target database to create a dedicated read-only user with a strict 10s timeout:
        </p>

        <div style={{ position: 'relative', background: '#090d16', border: '1px solid #1e293b', borderRadius: '0.5rem', padding: '1rem', marginBottom: '1rem' }}>
          <button
            onClick={handleCopy}
            className="btn-secondary"
            style={{ position: 'absolute', top: '0.5rem', right: '0.5rem', padding: '0.35rem 0.65rem', fontSize: '0.75rem' }}
          >
            {copied ? <Check size={14} color="#34d399" /> : <Copy size={14} />}
            <span>{copied ? 'Copied' : 'Copy SQL'}</span>
          </button>
          <pre style={{ margin: 0, fontSize: '0.8rem', color: '#38bdf8', overflowX: 'auto', lineHeight: 1.6 }}>
            {SQL_SNIPPET}
          </pre>
        </div>

        <div style={{ background: 'rgba(99, 102, 241, 0.1)', border: '1px solid rgba(99, 102, 241, 0.2)', borderRadius: '0.5rem', padding: '0.75rem', marginBottom: '1.25rem', fontSize: '0.8rem', color: '#cbd5e1' }}>
          💡 <strong>Tip:</strong> If you only want the AI to see certain tables, grant SELECT only on those specific tables instead of <code>ALL TABLES</code>.
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button onClick={onClose} className="btn-secondary">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
