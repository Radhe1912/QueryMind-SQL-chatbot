import React, { useMemo, useState, useEffect } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  BarChart3,
  LineChart as LineChartIcon,
  AreaChart as AreaChartIcon,
  PieChart as PieChartIcon,
  ChevronDown,
  ChevronUp,
  TrendingUp,
} from 'lucide-react';

const CHART_COLORS = [
  '#818cf8', // indigo-400
  '#38bdf8', // sky-400
  '#34d399', // emerald-400
  '#fbbf24', // amber-400
  '#f472b6', // pink-400
  '#a78bfa', // violet-400
  '#fb7185', // rose-400
  '#2dd4bf', // teal-400
];

function isNumericVal(val) {
  if (typeof val === 'number') return Number.isFinite(val);
  if (typeof val === 'string' && val.trim() !== '') {
    return Number.isFinite(Number(val));
  }
  return false;
}

function toNum(val) {
  if (val === null || val === undefined || val === '') return 0;
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
}

function isDateLikeColumn(colName, sampleValues) {
  const lower = String(colName).toLowerCase();
  if (/(date|time|month|year|day|created|updated|period|week)/.test(lower)) {
    return true;
  }
  const nonNull = sampleValues.filter(v => v !== null && v !== undefined);
  if (nonNull.length === 0) return false;
  const isoDateRegex = /^\d{4}-\d{2}-\d{2}/;
  return nonNull.slice(0, 5).every(v => typeof v === 'string' && isoDateRegex.test(v));
}

function formatAxisLabel(val) {
  if (val === null || val === undefined) return 'null';
  const str = String(val);
  return str.length > 18 ? `${str.slice(0, 16)}…` : str;
}

function formatNumber(val) {
  if (typeof val !== 'number') return val;
  if (Math.abs(val) >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (Math.abs(val) >= 1_000) return `${(val / 1_000).toFixed(1)}k`;
  return Number.isInteger(val) ? val : Number(val.toFixed(2));
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div style={{
      background: '#0f172a',
      border: '1px solid #334155',
      borderRadius: '0.5rem',
      padding: '0.625rem 0.875rem',
      boxShadow: '0 10px 20px rgba(0,0,0,0.45)',
      fontSize: '0.8rem',
      color: '#f8fafc',
    }}>
      {label !== undefined && label !== '' && (
        <div style={{ fontWeight: 600, marginBottom: '0.35rem', color: '#e2e8f0', borderBottom: '1px solid #1e293b', paddingBottom: '0.25rem' }}>
          {String(label)}
        </div>
      )}
      {payload.map((entry, idx) => (
        <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.2rem' }}>
          <span style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            backgroundColor: entry.color || CHART_COLORS[idx % CHART_COLORS.length],
            display: 'inline-block',
          }} />
          <span style={{ color: '#94a3b8' }}>{entry.name}:</span>
          <strong style={{ color: '#f8fafc' }}>
            {typeof entry.value === 'number' ? entry.value.toLocaleString() : entry.value}
          </strong>
        </div>
      ))}
    </div>
  );
}

export default function SqlResultChart({ columns = [], rows = [] }) {
  const analysis = useMemo(() => {
    if (!columns || columns.length === 0 || !rows || rows.length === 0) {
      return { chartable: false };
    }

    const numericCols = [];
    const labelCols = [];

    columns.forEach((col, colIdx) => {
      const vals = rows.map(r => r[colIdx]);
      const nonNull = vals.filter(v => v !== null && v !== undefined && v !== '');
      if (nonNull.length > 0 && nonNull.every(isNumericVal)) {
        numericCols.push(col);
      } else {
        labelCols.push(col);
      }
    });

    if (numericCols.length === 0) {
      return { chartable: false };
    }

    // Single-row result: render KPI stat cards
    if (rows.length === 1) {
      return {
        chartable: true,
        isKpi: true,
        numericCols,
        labelCols,
      };
    }

    const defaultX = labelCols[0] || columns[0];
    const candidateYs = numericCols.filter(c => c !== defaultX);
    const effectiveYs = candidateYs.length > 0 ? candidateYs : numericCols;

    const xIdx = columns.indexOf(defaultX);
    const xSample = rows.map(r => r[xIdx]);
    const defaultType = isDateLikeColumn(defaultX, xSample) && rows.length > 2 ? 'line' : 'bar';

    return {
      chartable: true,
      isKpi: false,
      numericCols,
      labelCols,
      defaultX,
      effectiveYs,
      defaultType,
    };
  }, [columns, rows]);

  const [chartType, setChartType] = useState('bar');
  const [xCol, setXCol] = useState('');
  const [yCol, setYCol] = useState('__all__');
  const [isExpanded, setIsExpanded] = useState(true);

  useEffect(() => {
    if (analysis.chartable && !analysis.isKpi) {
      setChartType(analysis.defaultType);
      setXCol(analysis.defaultX);
      setYCol(analysis.effectiveYs.length === 1 ? analysis.effectiveYs[0] : '__all__');
    }
  }, [analysis]);

  if (!analysis.chartable) {
    return null;
  }

  // Render KPI Cards for single-row numeric results (e.g. COUNT(*), SUM, AVG)
  if (analysis.isKpi) {
    const row = rows[0];
    return (
      <div style={{
        marginTop: '0.875rem',
        padding: '0.875rem 1rem',
        background: '#090d16',
        border: '1px solid #1e293b',
        borderRadius: '0.5rem',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.75rem', fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600 }}>
          <TrendingUp size={14} color="#818cf8" />
          <span>Visual Summary</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.75rem' }}>
          {columns.map((col, idx) => {
            const val = row[idx];
            const isNum = isNumericVal(val);
            return (
              <div key={col} style={{
                background: '#0f172a',
                border: '1px solid #1e293b',
                borderRadius: '0.5rem',
                padding: '0.75rem 1rem',
              }}>
                <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginBottom: '0.25rem', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                  {col}
                </div>
                <div style={{ fontSize: '1.35rem', fontWeight: 700, color: isNum ? '#38bdf8' : '#f8fafc' }}>
                  {val === null || val === undefined
                    ? 'null'
                    : isNum
                      ? toNum(val).toLocaleString()
                      : String(val)}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const activeX = xCol && columns.includes(xCol) ? xCol : analysis.defaultX;
  const availableYs = analysis.numericCols.filter(c => c !== activeX);
  const ySeries = availableYs.length > 0 ? availableYs : analysis.numericCols;
  const activeYSeries = yCol !== '__all__' && ySeries.includes(yCol)
    ? [yCol]
    : ySeries.slice(0, 4);

  const MAX_CHART_ROWS = 50;
  const slicedRows = rows.slice(0, MAX_CHART_ROWS);
  const isChartTruncated = rows.length > MAX_CHART_ROWS;

  const xIdx = columns.indexOf(activeX);
  const chartData = slicedRows.map((row, idx) => {
    const item = {
      _label: row[xIdx] !== null && row[xIdx] !== undefined ? String(row[xIdx]) : `Row ${idx + 1}`,
    };
    activeYSeries.forEach(colName => {
      const cIdx = columns.indexOf(colName);
      item[colName] = toNum(row[cIdx]);
    });
    return item;
  });

  // Pie data uses the first active Y metric
  const pieMetric = activeYSeries[0];
  const pieDataRaw = chartData
    .map(d => ({ name: d._label, value: Math.max(0, d[pieMetric] || 0) }))
    .filter(d => d.value > 0);
  const pieData = pieDataRaw.length > 10
    ? [
        ...pieDataRaw.slice(0, 9),
        {
          name: 'Other',
          value: pieDataRaw.slice(9).reduce((acc, cur) => acc + cur.value, 0),
        },
      ]
    : pieDataRaw;

  const chartButtons = [
    { id: 'bar', label: 'Bar', Icon: BarChart3 },
    { id: 'line', label: 'Line', Icon: LineChartIcon },
    { id: 'area', label: 'Area', Icon: AreaChartIcon },
    { id: 'pie', label: 'Pie', Icon: PieChartIcon },
  ];

  return (
    <div style={{
      marginTop: '0.875rem',
      background: '#090d16',
      border: '1px solid #1e293b',
      borderRadius: '0.5rem',
      overflow: 'hidden',
    }}>
      {/* Chart Toolbar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.5rem',
        padding: '0.625rem 0.875rem',
        background: '#0f172a',
        borderBottom: isExpanded ? '1px solid #1e293b' : 'none',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <BarChart3 size={15} color="#818cf8" />
          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#e2e8f0' }}>
            Visual Chart
          </span>
          {isChartTruncated && (
            <span className="badge badge-info" style={{ fontSize: '0.65rem' }}>
              Top {MAX_CHART_ROWS} rows
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          {isExpanded && (
            <>
              {/* X-Axis Selector */}
              {columns.length > 1 && (
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.72rem', color: '#94a3b8' }}>
                  <span>X:</span>
                  <select
                    value={activeX}
                    onChange={(e) => setXCol(e.target.value)}
                    className="input-field"
                    style={{ width: 'auto', padding: '0.2rem 0.45rem', fontSize: '0.72rem' }}
                  >
                    {columns.map(col => (
                      <option key={col} value={col}>{col}</option>
                    ))}
                  </select>
                </label>
              )}

              {/* Y-Axis Selector */}
              {ySeries.length > 1 && chartType !== 'pie' && (
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.72rem', color: '#94a3b8' }}>
                  <span>Y:</span>
                  <select
                    value={yCol}
                    onChange={(e) => setYCol(e.target.value)}
                    className="input-field"
                    style={{ width: 'auto', padding: '0.2rem 0.45rem', fontSize: '0.72rem' }}
                  >
                    <option value="__all__">All ({Math.min(ySeries.length, 4)})</option>
                    {ySeries.map(col => (
                      <option key={col} value={col}>{col}</option>
                    ))}
                  </select>
                </label>
              )}

              {/* Chart Type Switcher */}
              <div style={{
                display: 'flex',
                background: '#090d16',
                padding: '0.15rem',
                borderRadius: '0.375rem',
                border: '1px solid #334155',
                gap: '0.15rem',
              }}>
                {chartButtons.map(({ id, label, Icon }) => {
                  const active = chartType === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setChartType(id)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        padding: '0.2rem 0.5rem',
                        borderRadius: '0.25rem',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: '0.72rem',
                        fontWeight: 500,
                        background: active ? '#4f46e5' : 'transparent',
                        color: active ? '#ffffff' : '#94a3b8',
                      }}
                      title={`${label} Chart`}
                    >
                      <Icon size={12} />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* Collapse / Expand */}
          <button
            type="button"
            onClick={() => setIsExpanded(prev => !prev)}
            className="btn-secondary"
            style={{ padding: '0.2rem 0.45rem', fontSize: '0.72rem' }}
            title={isExpanded ? 'Hide chart' : 'Show chart'}
          >
            {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>
      </div>

      {/* Chart Canvas */}
      {isExpanded && (
        <div style={{ width: '100%', height: '300px', padding: '1rem 0.75rem 0.5rem 0.25rem', boxSizing: 'border-box' }}>
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'bar' ? (
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: 4, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="_label"
                  tickFormatter={formatAxisLabel}
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                />
                <YAxis
                  tickFormatter={formatNumber}
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(99, 102, 241, 0.08)' }} />
                {activeYSeries.length > 1 && <Legend wrapperStyle={{ fontSize: '12px', color: '#cbd5e1' }} />}
                {activeYSeries.map((colName, idx) => (
                  <Bar
                    key={colName}
                    dataKey={colName}
                    fill={CHART_COLORS[idx % CHART_COLORS.length]}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={48}
                  />
                ))}
              </BarChart>
            ) : chartType === 'line' ? (
              <LineChart data={chartData} margin={{ top: 8, right: 16, left: 4, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="_label"
                  tickFormatter={formatAxisLabel}
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                />
                <YAxis
                  tickFormatter={formatNumber}
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                />
                <Tooltip content={<CustomTooltip />} />
                {activeYSeries.length > 1 && <Legend wrapperStyle={{ fontSize: '12px', color: '#cbd5e1' }} />}
                {activeYSeries.map((colName, idx) => (
                  <Line
                    key={colName}
                    type="monotone"
                    dataKey={colName}
                    stroke={CHART_COLORS[idx % CHART_COLORS.length]}
                    strokeWidth={2.5}
                    dot={{ r: 3.5 }}
                    activeDot={{ r: 5 }}
                  />
                ))}
              </LineChart>
            ) : chartType === 'area' ? (
              <AreaChart data={chartData} margin={{ top: 8, right: 16, left: 4, bottom: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="_label"
                  tickFormatter={formatAxisLabel}
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                />
                <YAxis
                  tickFormatter={formatNumber}
                  stroke="#64748b"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                />
                <Tooltip content={<CustomTooltip />} />
                {activeYSeries.length > 1 && <Legend wrapperStyle={{ fontSize: '12px', color: '#cbd5e1' }} />}
                {activeYSeries.map((colName, idx) => {
                  const color = CHART_COLORS[idx % CHART_COLORS.length];
                  return (
                    <Area
                      key={colName}
                      type="monotone"
                      dataKey={colName}
                      stroke={color}
                      fill={color}
                      fillOpacity={0.2}
                      strokeWidth={2}
                    />
                  );
                })}
              </AreaChart>
            ) : (
              <PieChart>
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: '12px', color: '#cbd5e1' }} />
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={96}
                  paddingAngle={2}
                >
                  {pieData.map((entry, idx) => (
                    <Cell key={`cell-${idx}`} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
              </PieChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
