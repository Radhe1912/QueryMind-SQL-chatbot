import React, { useState } from 'react';
import { Download, Table as TableIcon, Copy, Check } from 'lucide-react';

export default function SqlResultTable({ columns = [], rows = [], rowCount = 0, truncated = false }) {
  const [copiedCsv, setCopiedCsv] = useState(false);

  if (!columns || columns.length === 0) {
    return (
      <div style={{ padding: '1rem', background: '#090d16', borderRadius: '0.5rem', color: '#94a3b8', fontSize: '0.85rem' }}>
        Query executed successfully but returned 0 columns.
      </div>
    );
  }

  const exportCsv = () => {
    const header = columns.join(',');
    const body = rows.map(r => r.map(c => {
      if (c === null || c === undefined) return '';
      const str = String(c);
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    }).join(',')).join('\n');

    const csvContent = `${header}\n${body}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `querymind_results_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const copyCsv = () => {
    const header = columns.join('\t');
    const body = rows.map(r => r.map(c => (c === null || c === undefined ? '' : String(c))).join('\t')).join('\n');
    navigator.clipboard.writeText(`${header}\n${body}`);
    setCopiedCsv(true);
    setTimeout(() => setCopiedCsv(false), 2000);
  };

  return (
    <div style={{ marginTop: '0.75rem' }}>
      {/* Table Toolbar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
            Showing <strong>{rows.length}</strong> {rows.length === 1 ? 'row' : 'rows'}
          </span>
          {truncated && (
            <span className="badge badge-warning" style={{ fontSize: '0.65rem' }}>
              Capped at 500 rows limit
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            onClick={copyCsv}
            className="btn-secondary"
            style={{ fontSize: '0.7rem', padding: '0.25rem 0.5rem' }}
            title="Copy as TSV to paste in Excel/Sheets"
          >
            {copiedCsv ? <Check size={12} color="#34d399" /> : <Copy size={12} />}
            <span>{copiedCsv ? 'Copied' : 'Copy'}</span>
          </button>
          <button
            onClick={exportCsv}
            className="btn-secondary"
            style={{ fontSize: '0.7rem', padding: '0.25rem 0.5rem' }}
            title="Download CSV"
          >
            <Download size={12} />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Table Container */}
      <div style={{
        overflowX: 'auto',
        maxHeight: '400px',
        border: '1px solid #1e293b',
        borderRadius: '0.5rem',
        background: '#090d16'
      }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.8rem' }}>
          <thead style={{ position: 'sticky', top: 0, background: '#0f172a', zIndex: 1, borderBottom: '1px solid #334155' }}>
            <tr>
              <th style={{ padding: '0.5rem 0.75rem', color: '#64748b', fontWeight: 500, width: '40px' }}>#</th>
              {columns.map((col, idx) => (
                <th key={idx} style={{ padding: '0.5rem 0.75rem', color: '#e2e8f0', fontWeight: 600, borderRight: '1px solid #1e293b', whiteSpace: 'nowrap' }}>
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 1} style={{ padding: '1.5rem', textAlign: 'center', color: '#64748b' }}>
                  Empty result set (0 rows returned)
                </td>
              </tr>
            ) : (
              rows.map((row, rowIdx) => (
                <tr
                  key={rowIdx}
                  style={{
                    borderBottom: '1px solid #1e293b',
                    backgroundColor: rowIdx % 2 === 0 ? 'transparent' : 'rgba(255, 255, 255, 0.015)'
                  }}
                >
                  <td style={{ padding: '0.45rem 0.75rem', color: '#64748b', fontSize: '0.7rem' }}>
                    {rowIdx + 1}
                  </td>
                  {row.map((cell, cellIdx) => (
                    <td
                      key={cellIdx}
                      style={{
                        padding: '0.45rem 0.75rem',
                        color: cell === null ? '#64748b' : '#f1f5f9',
                        borderRight: '1px solid #1e293b',
                        whiteSpace: 'nowrap',
                        maxWidth: '300px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}
                      title={cell === null ? 'NULL' : String(cell)}
                    >
                      {cell === null ? <em style={{ color: '#475569' }}>null</em> : String(cell)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
