import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Database,
  Code2,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  HelpCircle,
  Clock,
  RotateCcw,
  Copy,
  Check,
  Loader2,
  Sparkles,
  Layers,
  ArrowRight,
  History,
  Trash2,
  PlusCircle,
  X
} from 'lucide-react';
import {
  askQuestion,
  getQuestionHistory,
  deleteQuestionHistoryItem,
  clearQuestionHistory
} from '../api';
import SqlResultTable from '../components/SqlResultTable';
import SqlResultChart from '../components/SqlResultChart';

const SAMPLE_QUESTIONS = [
  "How many total records are there in each table?",
  "Which 5 records have the highest value?",
  "Show the most recent 10 entries created",
  "List all distinct categories or statuses"
];

export default function ChatPage({
  connections = [],
  selectedConnectionId,
  onSelectConnection,
  onGoToConnections
}) {
  const [question, setQuestion] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [savedQuestions, setSavedQuestions] = useState([]);
  const [isHistoryOpen, setIsHistoryOpen] = useState(true);
  const [loadingSavedHistory, setLoadingSavedHistory] = useState(false);
  const [copiedSqlIdx, setCopiedSqlIdx] = useState(null);
  const chatBottomRef = useRef(null);

  const selectedConn = connections.find(c => c.id === Number(selectedConnectionId));

  const fetchSavedQuestions = async (connId) => {
    if (!connId) {
      setSavedQuestions([]);
      return;
    }
    setLoadingSavedHistory(true);
    try {
      const items = await getQuestionHistory(connId, 50);
      setSavedQuestions(items || []);
    } catch (err) {
      console.error('Failed to load question history:', err);
    } finally {
      setLoadingSavedHistory(false);
    }
  };

  useEffect(() => {
    fetchSavedQuestions(selectedConn?.id);
  }, [selectedConn?.id]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history, isLoading]);

  const runQuestion = async (rawQuestion) => {
    const currentQuestion = rawQuestion.trim();
    if (!currentQuestion || isLoading) return;

    if (!selectedConn) {
      alert('Please select a database connection first.');
      return;
    }

    // Build follow-up context from last 3 successful turns in React state only
    const contextHistory = history
      .filter(item => item.status === 'success' && item.sql)
      .slice(-3)
      .map(item => ({
        question: item.question,
        sql: item.sql,
      }));

    setQuestion('');
    setIsLoading(true);

    const tempId = Date.now();
    const queryItem = {
      id: tempId,
      question: currentQuestion,
      connectionName: selectedConn.name,
      timestamp: new Date().toLocaleTimeString(),
      status: 'pending',
    };

    setHistory(prev => [...prev, queryItem]);

    try {
      const response = await askQuestion(selectedConn.id, currentQuestion, contextHistory);
      setHistory(prev => prev.map(item => item.id === tempId ? { ...item, ...response } : item));
      if (response.status === 'success') {
        fetchSavedQuestions(selectedConn.id);
      }
    } catch (err) {
      setHistory(prev => prev.map(item => item.id === tempId ? {
        ...item,
        status: err.code === 'LLM_QUOTA' ? 'llm_quota' : 'error',
        message: err.message || 'An unexpected error occurred.',
        error_code: err.code
      } : item));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    await runQuestion(question);
  };

  const handleNewChat = () => {
    setHistory([]);
    setQuestion('');
  };

  const handleDeleteSavedItem = async (e, historyId) => {
    e.stopPropagation();
    if (!selectedConn) return;
    try {
      await deleteQuestionHistoryItem(selectedConn.id, historyId);
      setSavedQuestions(prev => prev.filter(item => item.id !== historyId));
    } catch (err) {
      alert(`Failed to delete history item: ${err.message}`);
    }
  };

  const handleClearAllSaved = async () => {
    if (!selectedConn || savedQuestions.length === 0) return;
    try {
      await clearQuestionHistory(selectedConn.id);
      setSavedQuestions([]);
    } catch (err) {
      alert(`Failed to clear history: ${err.message}`);
    }
  };

  const handleCopySql = (sqlText, idx) => {
    navigator.clipboard.writeText(sqlText);
    setCopiedSqlIdx(idx);
    setTimeout(() => setCopiedSqlIdx(null), 2000);
  };

  const handleSelectSample = (sample) => {
    setQuestion(sample);
  };

  return (
    <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '1.5rem', display: 'flex', flexDirection: 'column', minHeight: 'calc(100vh - 80px)' }}>
      {/* Top Bar: Connection Selector & Info */}
      <div className="card" style={{ padding: '0.875rem 1.25rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Database size={18} color="#818cf8" />
            <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#e2e8f0' }}>Target Database:</span>
          </div>

          {connections.length > 0 ? (
            <select
              value={selectedConnectionId || ''}
              onChange={(e) => onSelectConnection(e.target.value)}
              className="input-field"
              style={{ width: 'auto', minWidth: '220px', padding: '0.4rem 0.75rem', fontSize: '0.85rem' }}
            >
              {connections.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.host}:{c.port}/{c.database_name})
                </option>
              ))}
            </select>
          ) : (
            <span style={{ fontSize: '0.85rem', color: '#f87171' }}>
              No database connected yet.
            </span>
          )}

          {selectedConn && (
            <span className="badge badge-info" style={{ fontSize: '0.75rem' }}>
              <Layers size={12} />
              <span>{selectedConn.table_count || 0} tables accessible</span>
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          {selectedConn && (
            <button
              onClick={() => setIsHistoryOpen(prev => !prev)}
              className="btn-secondary"
              style={{
                fontSize: '0.75rem',
                padding: '0.35rem 0.65rem',
                borderColor: isHistoryOpen ? 'rgba(99, 102, 241, 0.5)' : undefined,
                color: isHistoryOpen ? '#a5b4fc' : undefined
              }}
            >
              <History size={14} />
              <span>History ({savedQuestions.length})</span>
            </button>
          )}

          {history.length > 0 && (
            <button
              onClick={handleNewChat}
              className="btn-secondary"
              style={{ fontSize: '0.75rem', padding: '0.35rem 0.65rem' }}
            >
              <PlusCircle size={14} />
              <span>New chat</span>
            </button>
          )}

          {connections.length === 0 && (
            <button
              onClick={onGoToConnections}
              className="btn-primary"
              style={{ fontSize: '0.75rem', padding: '0.35rem 0.75rem' }}
            >
              <span>Add Database Connection</span>
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Main Layout: Chat Feed + Optional History Drawer */}
      <div style={{ flex: 1, display: 'flex', gap: '1.25rem', alignItems: 'stretch' }}>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          {/* Main Conversation Feed */}
          <div style={{ flex: 1, overflowY: 'auto', marginBottom: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {history.length === 0 ? (
          <div className="card" style={{ padding: '3rem 2rem', textAlign: 'center', margin: 'auto 0' }}>
            <div style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              background: 'rgba(99, 102, 241, 0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 1rem auto'
            }}>
              <Sparkles size={24} color="#818cf8" />
            </div>

            <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600, color: '#f8fafc' }}>
              Ask Questions in Plain English
            </h3>
            <p style={{ margin: '0.5rem auto 1.5rem auto', maxWidth: '520px', color: '#94a3b8', fontSize: '0.875rem', lineHeight: 1.6 }}>
              QueryMind reads your database schema, calls Gemini to write a safe, single SELECT statement, verifies it with sqlglot, and runs it inside a read-only transaction.
            </p>

            {selectedConn ? (
              <div>
                <p style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.75rem', fontWeight: 500 }}>
                  Try asking one of these:
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'center', maxWidth: '700px', margin: '0 auto' }}>
                  {SAMPLE_QUESTIONS.map((sample, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSelectSample(sample)}
                      className="btn-secondary"
                      style={{ fontSize: '0.8rem', padding: '0.45rem 0.85rem', borderRadius: '9999px', textAlign: 'left' }}
                    >
                      "{sample}"
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <button onClick={onGoToConnections} className="btn-primary" style={{ margin: '0 auto' }}>
                <Database size={16} />
                <span>Configure Your PostgreSQL Connection First</span>
              </button>
            )}
          </div>
        ) : (
          history.map((item, idx) => {
            const isPending = item.status === 'pending';
            const isSuccess = item.status === 'success';
            const isRejected = item.status === 'rejected';
            const isCannotAnswer = item.status === 'cannot_answer';
            const isDbError = item.status === 'db_error';
            const isLlmQuota = item.status === 'llm_quota' || item.error_code === 'LLM_QUOTA';
            const isGenericError = item.status === 'error';

            return (
              <div key={item.id} className="card" style={{ padding: '1.25rem', borderLeft: isSuccess ? '4px solid #10b981' : isRejected ? '4px solid #f59e0b' : isCannotAnswer ? '4px solid #6366f1' : '4px solid #ef4444' }}>
                {/* Header: Question + Status Badge */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem', marginBottom: '0.875rem' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                      <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                        {item.connectionName} • {item.timestamp}
                      </span>
                      {item.retried && (
                        <span className="badge badge-warning" style={{ fontSize: '0.65rem' }}>
                          <RotateCcw size={10} />
                          <span>Self-healed (Retried)</span>
                        </span>
                      )}
                    </div>
                    <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 600, color: '#f8fafc' }}>
                      "{item.question}"
                    </h4>
                  </div>

                  {/* Status Badges */}
                  <div>
                    {isPending && (
                      <span className="badge badge-info">
                        <Loader2 size={12} className="animate-spin" />
                        <span>Generating SQL...</span>
                      </span>
                    )}
                    {isSuccess && (
                      <span className="badge badge-success">
                        <CheckCircle2 size={12} />
                        <span>Success</span>
                      </span>
                    )}
                    {isRejected && (
                      <span className="badge badge-warning">
                        <AlertTriangle size={12} />
                        <span>Query Blocked</span>
                      </span>
                    )}
                    {isCannotAnswer && (
                      <span className="badge badge-info">
                        <HelpCircle size={12} />
                        <span>Cannot Answer</span>
                      </span>
                    )}
                    {(isDbError || isGenericError) && (
                      <span className="badge badge-danger">
                        <AlertCircle size={12} />
                        <span>Execution Error</span>
                      </span>
                    )}
                    {isLlmQuota && (
                      <span className="badge badge-warning">
                        <Clock size={12} />
                        <span>Rate Limit / Quota</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Loading State */}
                {isPending && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '1.25rem', background: '#090d16', borderRadius: '0.5rem', color: '#94a3b8', fontSize: '0.875rem' }}>
                    <Loader2 size={20} className="animate-spin" color="#818cf8" />
                    <span>Analyzing database schema, generating SQL, and executing in read-only transaction...</span>
                  </div>
                )}

                {/* Explanation text */}
                {item.explanation && (
                  <div style={{
                    padding: '0.625rem 0.875rem',
                    background: 'rgba(99, 102, 241, 0.08)',
                    border: '1px solid rgba(99, 102, 241, 0.2)',
                    borderRadius: '0.375rem',
                    fontSize: '0.85rem',
                    color: '#cbd5e1',
                    marginBottom: '0.875rem'
                  }}>
                    💡 {item.explanation}
                  </div>
                )}

                {/* Cannot Answer message */}
                {isCannotAnswer && item.message && (
                  <div style={{
                    padding: '0.875rem',
                    background: 'rgba(99, 102, 241, 0.1)',
                    border: '1px solid rgba(99, 102, 241, 0.25)',
                    borderRadius: '0.5rem',
                    color: '#c7d2fe',
                    fontSize: '0.875rem'
                  }}>
                    <div style={{ fontWeight: 600, marginBottom: '0.25rem' }}>Unable to answer from schema:</div>
                    <div>{item.message}</div>
                  </div>
                )}

                {/* Rejected message */}
                {isRejected && item.message && (
                  <div style={{
                    padding: '0.875rem',
                    background: 'rgba(245, 158, 11, 0.1)',
                    border: '1px solid rgba(245, 158, 11, 0.25)',
                    borderRadius: '0.5rem',
                    color: '#fde68a',
                    fontSize: '0.875rem',
                    marginBottom: '0.875rem'
                  }}>
                    <div style={{ fontWeight: 600, marginBottom: '0.25rem' }}>Safety Violation Detected:</div>
                    <div>{item.message}</div>
                  </div>
                )}

                {/* Error message */}
                {(isDbError || isGenericError || isLlmQuota) && item.message && (
                  <div style={{
                    padding: '0.875rem',
                    background: 'rgba(239, 68, 68, 0.1)',
                    border: '1px solid rgba(239, 68, 68, 0.25)',
                    borderRadius: '0.5rem',
                    color: '#fca5a5',
                    fontSize: '0.875rem',
                    marginBottom: '0.875rem'
                  }}>
                    <div style={{ fontWeight: 600, marginBottom: '0.25rem' }}>
                      {isLlmQuota ? 'Gemini Quota Exceeded' : 'Error Occurred'}:
                    </div>
                    <div>{item.message}</div>
                  </div>
                )}

                {/* SQL Code Block */}
                {item.sql && (
                  <div style={{ position: 'relative', marginBottom: isSuccess ? '0.875rem' : 0 }}>
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: '#0a0f1d',
                      border: '1px solid #1e293b',
                      borderBottom: 'none',
                      borderTopLeftRadius: '0.5rem',
                      borderTopRightRadius: '0.5rem',
                      padding: '0.35rem 0.75rem',
                      fontSize: '0.75rem',
                      color: '#64748b'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <Code2 size={13} />
                        <span>PostgreSQL Query</span>
                      </div>
                      <button
                        onClick={() => handleCopySql(item.sql, idx)}
                        className="btn-secondary"
                        style={{ padding: '0.2rem 0.5rem', fontSize: '0.7rem' }}
                      >
                        {copiedSqlIdx === idx ? <Check size={12} color="#34d399" /> : <Copy size={12} />}
                        <span>{copiedSqlIdx === idx ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                    <pre style={{
                      margin: 0,
                      padding: '0.875rem 1rem',
                      background: '#060911',
                      border: '1px solid #1e293b',
                      borderBottomLeftRadius: '0.5rem',
                      borderBottomRightRadius: '0.5rem',
                      fontSize: '0.825rem',
                      color: '#38bdf8',
                      overflowX: 'auto',
                      lineHeight: 1.5
                    }}>
                      {item.sql}
                    </pre>
                  </div>
                )}

                {/* Results Table & Visual Chart */}
                {isSuccess && (
                  <>
                    <SqlResultTable
                      columns={item.columns}
                      rows={item.rows}
                      rowCount={item.row_count}
                      truncated={item.truncated}
                    />
                    <SqlResultChart
                      columns={item.columns}
                      rows={item.rows}
                    />
                  </>
                )}

                {/* Duration & Execution Footer */}
                {item.duration_ms !== undefined && !isPending && (
                  <div style={{ marginTop: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.75rem', color: '#64748b' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <Clock size={12} />
                      <span>{item.duration_ms} ms</span>
                    </div>
                    {item.row_count !== undefined && (
                      <div>
                        • <span>{item.row_count} {item.row_count === 1 ? 'row' : 'rows'}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
        <div ref={chatBottomRef} />
      </div>

      {/* Input Box Fixed at Bottom */}
      <div className="card" style={{ padding: '1rem', position: 'sticky', bottom: '1rem', background: '#0f172a', border: '1px solid #334155', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.5)' }}>
        <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '0.75rem' }}>
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={
              selectedConn
                ? `Ask anything about ${selectedConn.name} (e.g. "Which products had highest sales last month?")...`
                : "Select or configure a database connection first..."
            }
            disabled={!selectedConn || isLoading}
            className="input-field"
            style={{ fontSize: '0.9rem', padding: '0.75rem 1rem' }}
          />

          <button
            type="submit"
            disabled={!selectedConn || !question.trim() || isLoading}
            className="btn-primary"
            style={{ padding: '0 1.5rem', flexShrink: 0 }}
          >
            {isLoading ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
            <span>{isLoading ? 'Running...' : 'Ask'}</span>
          </button>
        </form>

        {selectedConn && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '0.5rem', fontSize: '0.75rem', color: '#64748b' }}>
            <span>Press Enter to ask. Reads schema &amp; runs in read-only transaction.</span>
            <span>Gemini Flash Free API</span>
          </div>
        )}
      </div>
        </div>

        {/* Question-Only History Drawer / Sidebar */}
        {isHistoryOpen && selectedConn && (
          <aside className="card" style={{
            width: '300px',
            flexShrink: 0,
            padding: '1rem',
            display: 'flex',
            flexDirection: 'column',
            maxHeight: 'calc(100vh - 180px)',
            position: 'sticky',
            top: '1rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', paddingBottom: '0.625rem', borderBottom: '1px solid #1e293b' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <History size={16} color="#818cf8" />
                <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#f8fafc' }}>
                  Question History
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                {savedQuestions.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAllSaved}
                    className="btn-secondary"
                    style={{ fontSize: '0.7rem', padding: '0.2rem 0.45rem', color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.3)' }}
                  >
                    Clear all
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsHistoryOpen(false)}
                  style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', padding: '0.15rem' }}
                  title="Close history"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {loadingSavedHistory ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#64748b', fontSize: '0.8rem', padding: '0.75rem 0' }}>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Loading history...</span>
                </div>
              ) : savedQuestions.length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b', lineHeight: 1.5 }}>
                  Successful questions for <strong>{selectedConn.name}</strong> will appear here for one-click re-ask.
                </p>
              ) : (
                savedQuestions.map(h => (
                  <div
                    key={h.id}
                    onClick={() => runQuestion(h.question)}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: '0.5rem',
                      padding: '0.55rem 0.65rem',
                      background: '#090d16',
                      border: '1px solid #1e293b',
                      borderRadius: '0.45rem',
                      cursor: isLoading ? 'not-allowed' : 'pointer',
                      transition: 'border-color 0.15s ease'
                    }}
                    title="Click to ask again"
                  >
                    <span style={{
                      fontSize: '0.8rem',
                      color: '#e2e8f0',
                      lineHeight: 1.4,
                      wordBreak: 'break-word',
                      flex: 1
                    }}>
                      {h.question}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteSavedItem(e, h.id)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: '#64748b',
                        cursor: 'pointer',
                        padding: '0.15rem',
                        flexShrink: 0
                      }}
                      title="Delete from history"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
