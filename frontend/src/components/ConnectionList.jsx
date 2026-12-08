import React, { useState } from 'react';
import { Database, RefreshCw, Trash2, Eye, Play, Layers, Loader2, Sparkles } from 'lucide-react';
import { deleteConnection, refreshSchema, getSchema } from '../api';

export default function ConnectionList({
  connections,
  onRefreshList,
  onSelectForQuery,
  onOpenSchemaModal,
  onOpenNotesModal
}) {
  const [refreshingId, setRefreshingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const handleRefresh = async (conn) => {
    setRefreshingId(conn.id);
    try {
      await refreshSchema(conn.id);
      if (onRefreshList) onRefreshList();
    } catch (err) {
      alert(`Schema refresh failed: ${err.message}`);
    } finally {
      setRefreshingId(null);
    }
  };

  const handleDelete = async (conn) => {
    if (!window.confirm(`Are you sure you want to delete connection '${conn.name}'?`)) {
      return;
    }
    setDeletingId(conn.id);
    try {
      await deleteConnection(conn.id);
      if (onRefreshList) onRefreshList();
    } catch (err) {
      alert(`Delete failed: ${err.message}`);
    } finally {
      setDeletingId(null);
    }
  };

  const handleViewSchema = async (conn) => {
    try {
      const data = await getSchema(conn.id);
      onOpenSchemaModal(conn.name, data.schema_text);
    } catch (err) {
      alert(`Could not load schema: ${err.message}`);
    }
  };

  if (!connections || connections.length === 0) {
    return (
      <div className="card" style={{ padding: '3rem 1.5rem', textAlign: 'center' }}>
        <Database size={40} color="#475569" style={{ margin: '0 auto 1rem auto' }} />
        <h3 style={{ margin: 0, fontSize: '1.125rem', color: '#e2e8f0', fontWeight: 600 }}>
          No Databases Connected Yet
        </h3>
        <p style={{ margin: '0.5rem auto 0 auto', maxWidth: '420px', color: '#94a3b8', fontSize: '0.875rem' }}>
          Add your local or cloud PostgreSQL database connection above. QueryMind will read its schema so you can ask natural language questions.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
        <h3 style={{ margin: 0, fontSize: '1.125rem', fontWeight: 600, color: '#f8fafc' }}>
          Saved Database Connections ({connections.length})
        </h3>
        <button
          onClick={onRefreshList}
          className="btn-secondary"
          style={{ fontSize: '0.75rem', padding: '0.35rem 0.65rem' }}
        >
          <RefreshCw size={13} />
          <span>Refresh List</span>
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '1rem' }}>
        {connections.map((conn) => {
          const isRefreshing = refreshingId === conn.id;
          const isDeleting = deletingId === conn.id;

          const updatedTime = conn.schema_updated_at
            ? new Date(conn.schema_updated_at).toLocaleString()
            : 'Never';

          return (
            <div key={conn.id} className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#10b981' }} />
                    <span style={{ fontWeight: 600, fontSize: '1rem', color: '#f8fafc' }}>
                      {conn.name}
                    </span>
                  </div>
                  <span className="badge badge-info" style={{ fontSize: '0.7rem' }}>
                    <Layers size={11} />
                    <span>{conn.table_count || 0} tables</span>
                  </span>
                </div>

                <div style={{ background: '#090d16', border: '1px solid #1e293b', borderRadius: '0.375rem', padding: '0.625rem 0.75rem', fontSize: '0.775rem', color: '#94a3b8', marginBottom: '0.875rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                    <span>Target:</span>
                    <strong style={{ color: '#e2e8f0' }}>{conn.host}:{conn.port}/{conn.database_name}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                    <span>User:</span>
                    <strong style={{ color: '#e2e8f0' }}>{conn.username}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Schema synced:</span>
                    <span style={{ color: '#64748b' }}>{updatedTime}</span>
                  </div>
                  {conn.ai_notes && (
                    <div style={{ marginTop: '0.4rem', paddingTop: '0.4rem', borderTop: '1px solid #1e293b', color: '#a5b4fc', fontSize: '0.73rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={conn.ai_notes}>
                      AI Notes: {conn.ai_notes}
                    </div>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', paddingTop: '0.5rem', borderTop: '1px solid #1e293b' }}>
                <div style={{ display: 'flex', gap: '0.35rem' }}>
                  <button
                    onClick={() => handleViewSchema(conn)}
                    className="btn-secondary"
                    title="View Extracted Schema"
                    style={{ padding: '0.35rem 0.5rem', fontSize: '0.75rem' }}
                  >
                    <Eye size={14} />
                    <span>Schema</span>
                  </button>

                  <button
                    onClick={() => handleRefresh(conn)}
                    disabled={isRefreshing}
                    className="btn-secondary"
                    title="Refresh Schema from Database"
                    style={{ padding: '0.35rem 0.5rem', fontSize: '0.75rem' }}
                  >
                    {isRefreshing ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                    <span>{isRefreshing ? 'Syncing...' : 'Sync'}</span>
                  </button>

                  <button
                    onClick={() => onOpenNotesModal(conn)}
                    className="btn-secondary"
                    title="Edit Notes for the AI"
                    style={{
                      padding: '0.35rem 0.5rem',
                      fontSize: '0.75rem',
                      color: conn.ai_notes ? '#a5b4fc' : '#e2e8f0',
                      borderColor: conn.ai_notes ? 'rgba(129, 140, 248, 0.4)' : undefined
                    }}
                  >
                    <Sparkles size={14} />
                    <span>Notes</span>
                  </button>

                  <button
                    onClick={() => handleDelete(conn)}
                    disabled={isDeleting}
                    className="btn-secondary"
                    title="Delete Connection"
                    style={{ padding: '0.35rem 0.5rem', fontSize: '0.75rem', color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.3)' }}
                  >
                    {isDeleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                  </button>
                </div>

                <button
                  onClick={() => onSelectForQuery(conn)}
                  className="btn-primary"
                  style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
                >
                  <Play size={12} fill="#ffffff" />
                  <span>Ask DB</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
