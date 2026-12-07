import React, { useState } from 'react';
import { X, Copy, Check, FileText } from 'lucide-react';

export default function SchemaViewerModal({ isOpen, onClose, connectionName, schemaText }) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(schemaText || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const lineCount = (schemaText || '').split('\n').filter(Boolean).length;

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
      <div className="card" style={{ maxWidth: '720px', width: '100%', padding: '1.5rem', maxHeight: '85vh', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <FileText size={20} color="#818cf8" />
            <div>
              <h3 style={{ margin: 0, fontSize: '1.125rem', fontWeight: 600, color: '#f8fafc' }}>
                Extracted Schema: {connectionName}
              </h3>
              <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                {lineCount} tables/views sent to Gemini in the prompt
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '0.25rem' }}
          >
            <X size={20} />
          </button>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.5rem' }}>
          <button
            onClick={handleCopy}
            className="btn-secondary"
            style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem' }}
          >
            {copied ? <Check size={14} color="#34d399" /> : <Copy size={14} />}
            <span>{copied ? 'Copied' : 'Copy Schema'}</span>
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', background: '#090d16', border: '1px solid #1e293b', borderRadius: '0.5rem', padding: '1rem' }}>
          {schemaText ? (
            <pre style={{ margin: 0, fontSize: '0.8rem', color: '#38bdf8', whiteSpace: 'pre-wrap', wordBreak: 'break-word', lineHeight: 1.6 }}>
              {schemaText}
            </pre>
          ) : (
            <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.875rem' }}>
              No schema information found. Click "Refresh Schema" to fetch table structures.
            </p>
          )}
        </div>

        <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'flex-end' }}>
          <button onClick={onClose} className="btn-secondary">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
