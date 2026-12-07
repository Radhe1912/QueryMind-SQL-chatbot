const API_BASE = '/api';

async function fetchWithTimeout(url, options = {}, timeoutMs = 25000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(id);
    return res;
  } catch (err) {
    clearTimeout(id);
    if (err.name === 'AbortError') {
      const timeoutErr = new Error('Request timed out (25s). Please check if your FastAPI backend is running on http://localhost:8000.');
      timeoutErr.code = 'TIMEOUT';
      throw timeoutErr;
    }
    if (err.message && (err.message.includes('Failed to fetch') || err.message.includes('NetworkError'))) {
      const connErr = new Error('Cannot reach backend server. Please verify uvicorn is running on http://localhost:8000.');
      connErr.code = 'BACKEND_OFFLINE';
      throw connErr;
    }
    throw err;
  }
}

async function handleResponse(res) {
  if (res.status === 204) {
    return null;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorObj = data.error || { code: 'UNKNOWN_ERROR', message: `Request failed with status ${res.status}` };
    const err = new Error(errorObj.message);
    err.code = errorObj.code;
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function checkHealth() {
  const res = await fetchWithTimeout(`${API_BASE}/health`, {}, 5000);
  return handleResponse(res);
}

export async function testConnection(connData) {
  const res = await fetchWithTimeout(`${API_BASE}/connections/test`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(connData),
  }, 10000);
  return handleResponse(res);
}

export async function createConnection(connData) {
  const res = await fetchWithTimeout(`${API_BASE}/connections`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(connData),
  }, 15000);
  return handleResponse(res);
}

export async function getConnections() {
  const res = await fetchWithTimeout(`${API_BASE}/connections`, {}, 10000);
  return handleResponse(res);
}

export async function deleteConnection(id) {
  const res = await fetchWithTimeout(`${API_BASE}/connections/${id}`, {
    method: 'DELETE',
  }, 10000);
  return handleResponse(res);
}

export async function refreshSchema(id) {
  const res = await fetchWithTimeout(`${API_BASE}/connections/${id}/refresh-schema`, {
    method: 'POST',
  }, 15000);
  return handleResponse(res);
}

export async function getSchema(id) {
  const res = await fetchWithTimeout(`${API_BASE}/connections/${id}/schema`, {}, 10000);
  return handleResponse(res);
}

export async function askQuestion(connectionId, question) {
  const res = await fetchWithTimeout(`${API_BASE}/ask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      connection_id: Number(connectionId),
      question: question.trim(),
    }),
  }, 60000);
  return handleResponse(res);
}
