import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import ConnectionsPage from './pages/ConnectionsPage';
import ChatPage from './pages/ChatPage';
import { getConnections, checkHealth } from './api';

export default function App() {
  const [activeTab, setActiveTab] = useState('connections');
  const [connections, setConnections] = useState([]);
  const [selectedConnectionId, setSelectedConnectionId] = useState('');
  const [serverOnline, setServerOnline] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchStatusAndConnections = async () => {
    try {
      await checkHealth();
      setServerOnline(true);
    } catch (e) {
      setServerOnline(false);
    }

    try {
      const data = await getConnections();
      setConnections(data || []);
      if (data && data.length > 0 && !selectedConnectionId) {
        setSelectedConnectionId(String(data[0].id));
      }
    } catch (e) {
      console.error('Failed to load connections:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatusAndConnections();
    const interval = setInterval(async () => {
      try {
        await checkHealth();
        setServerOnline(true);
      } catch (e) {
        setServerOnline(false);
      }
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleSelectForQuery = (conn) => {
    setSelectedConnectionId(String(conn.id));
    setActiveTab('chat');
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        connectionCount={connections.length}
        serverOnline={serverOnline}
      />

      <main style={{ flex: 1 }}>
        {activeTab === 'connections' ? (
          <ConnectionsPage
            connections={connections}
            onRefreshConnections={fetchStatusAndConnections}
            onSelectForQuery={handleSelectForQuery}
          />
        ) : (
          <ChatPage
            connections={connections}
            selectedConnectionId={selectedConnectionId}
            onSelectConnection={(id) => setSelectedConnectionId(id)}
            onGoToConnections={() => setActiveTab('connections')}
          />
        )}
      </main>
    </div>
  );
}
