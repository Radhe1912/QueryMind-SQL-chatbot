import React, { useState } from 'react';
import { Database, Plus, CheckCircle2, AlertCircle, Loader2, ShieldAlert, KeyRound } from 'lucide-react';
import { testConnection, createConnection } from '../api';

const DEFAULT_FORM = {
  name: '',
  host: 'localhost',
  port: 5432,
  database_name: '',
  username: 'postgres',
  password: '',
  ssl_mode: 'prefer',
  ai_notes: '',
};

export default function ConnectionForm({ onConnectionCreated, onOpenSnippetModal }) {
  const [formData, setFormData] = useState(DEFAULT_FORM);
  const [isTesting, setIsTesting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: name === 'port' ? (value ? Number(value) : '') : value
    }));
    setTestResult(null);
    setErrorMessage(null);
  };

  const handleTest = async () => {
    setErrorMessage(null);
    setTestResult(null);
    setIsTesting(true);

    try {
      const res = await testConnection({
        ...formData,
        port: Number(formData.port) || 5432
      });
      setTestResult(res);
    } catch (err) {
      setErrorMessage(err.message || 'Connection test failed');
    } finally {
      setIsTesting(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.database_name.trim() || !formData.username.trim()) {
      setErrorMessage('Please fill in Connection Name, Database Name, and Username.');
      return;
    }

    setErrorMessage(null);
    setIsSaving(true);

    try {
      const created = await createConnection({
        ...formData,
        port: Number(formData.port) || 5432
      });
      setFormData(DEFAULT_FORM);
      setTestResult(null);
      if (onConnectionCreated) {
        onConnectionCreated(created);
      }
    } catch (err) {
      setErrorMessage(err.message || 'Failed to save connection');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="card" style={{ padding: '1.5rem', marginBottom: '2rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div style={{ padding: '0.375rem', background: 'rgba(99, 102, 241, 0.15)', borderRadius: '0.375rem' }}>
            <Plus size={18} color="#818cf8" />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.125rem', fontWeight: 600, color: '#f8fafc' }}>
              Connect a PostgreSQL Database
            </h2>
            <p style={{ margin: 0, fontSize: '0.75rem', color: '#94a3b8' }}>
              Provide details for any local or remote PostgreSQL database
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenSnippetModal}
          className="btn-secondary"
          style={{ fontSize: '0.75rem', padding: '0.4rem 0.75rem', color: '#38bdf8', borderColor: 'rgba(56, 189, 248, 0.3)' }}
        >
          <KeyRound size={14} />
          <span>Create Read-Only User SQL</span>
        </button>
      </div>

      <form onSubmit={handleSave}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
          {/* Connection Name */}
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: '#cbd5e1', marginBottom: '0.375rem' }}>
              Connection Name *
            </label>
            <input
              type="text"
              name="name"
              placeholder="e.g. Local E-commerce DB"
              value={formData.name}
              onChange={handleChange}
              className="input-field"
              required
            />
          </div>

          {/* Host */}
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: '#cbd5e1', marginBottom: '0.375rem' }}>
              Host *
            </label>
            <input
              type="text"
              name="host"
              placeholder="localhost or 127.0.0.1"
              value={formData.host}
              onChange={handleChange}
              className="input-field"
              required
            />
          </div>

          {/* Port */}
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: '#cbd5e1', marginBottom: '0.375rem' }}>
              Port
            </label>
            <input
              type="number"
              name="port"
              placeholder="5432"
              value={formData.port}
              onChange={handleChange}
              className="input-field"
            />
          </div>

          {/* Database Name */}
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: '#cbd5e1', marginBottom: '0.375rem' }}>
              Database Name *
            </label>
            <input
              type="text"
              name="database_name"
              placeholder="e.g. shop, dvdrental, postgres"
              value={formData.database_name}
              onChange={handleChange}
              className="input-field"
              required
            />
          </div>

          {/* Username */}
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: '#cbd5e1', marginBottom: '0.375rem' }}>
              Username *
            </label>
            <input
              type="text"
              name="username"
              placeholder="querymind_ro or postgres"
              value={formData.username}
              onChange={handleChange}
              className="input-field"
              required
            />
          </div>

          {/* Password */}
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: '#cbd5e1', marginBottom: '0.375rem' }}>
              Password (stored encrypted)
            </label>
            <input
              type="password"
              name="password"
              placeholder="••••••••"
              value={formData.password}
              onChange={handleChange}
              className="input-field"
            />
          </div>

          {/* SSL Mode */}
          <div>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 500, color: '#cbd5e1', marginBottom: '0.375rem' }}>
              SSL Mode
            </label>
            <select
              name="ssl_mode"
              value={formData.ssl_mode}
              onChange={handleChange}
              className="input-field"
            >
              <option value="prefer">prefer (default)</option>
              <option value="require">require</option>
              <option value="disable">disable</option>
              <option value="allow">allow</option>
            </select>
          </div>
        </div>

        {/* Notes for the AI */}
        <div style={{ marginBottom: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.375rem' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 500, color: '#cbd5e1' }}>
              Notes for the AI (optional business definitions)
            </label>
            <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
              {formData.ai_notes.length}/2000
            </span>
          </div>
          <textarea
            name="ai_notes"
            rows={3}
            maxLength={2000}
            placeholder="Revenue means total of orders with status paid. status values are Delivered, Cancelled, Pending."
            value={formData.ai_notes}
            onChange={handleChange}
            className="input-field"
            style={{ resize: 'vertical', lineHeight: 1.5 }}
          />
        </div>

        {/* Error Feedback */}
        {errorMessage && (
          <div style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.5rem',
            padding: '0.75rem 1rem',
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.25)',
            borderRadius: '0.5rem',
            color: '#fca5a5',
            fontSize: '0.875rem',
            marginBottom: '1rem'
          }}>
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong>Error:</strong> {errorMessage}
            </div>
          </div>
        )}

        {/* Test Result Feedback */}
        {testResult && (
          <div style={{
            padding: '0.875rem 1rem',
            background: 'rgba(16, 185, 129, 0.1)',
            border: '1px solid rgba(16, 185, 129, 0.25)',
            borderRadius: '0.5rem',
            marginBottom: '1rem',
            fontSize: '0.875rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#34d399', fontWeight: 500, marginBottom: '0.25rem' }}>
              <CheckCircle2 size={18} />
              <span>Connection Successful! ({testResult.latency_ms}ms)</span>
            </div>
            <div style={{ display: 'flex', gap: '1rem', color: '#cbd5e1', fontSize: '0.8rem', marginTop: '0.35rem' }}>
              <span>Tables discovered: <strong>{testResult.table_count}</strong></span>
              <span>Transaction Mode: <strong>{testResult.read_only ? 'Read-Only (Secure)' : 'Read-Write'}</strong></span>
            </div>
            {testResult.warning && (
              <div style={{ marginTop: '0.5rem', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem' }}>
                <ShieldAlert size={14} />
                <span>{testResult.warning}</span>
              </div>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button
            type="button"
            onClick={handleTest}
            disabled={isTesting || isSaving}
            className="btn-secondary"
          >
            {isTesting ? <Loader2 size={16} className="animate-spin" /> : <Database size={16} />}
            <span>{isTesting ? 'Testing Connection...' : 'Test Connection'}</span>
          </button>

          <button
            type="submit"
            disabled={isSaving || isTesting}
            className="btn-primary"
          >
            {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
            <span>{isSaving ? 'Connecting & Reading Schema...' : 'Save & Read Schema'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
