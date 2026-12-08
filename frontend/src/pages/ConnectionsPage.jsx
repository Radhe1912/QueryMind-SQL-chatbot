import React, { useState } from 'react';
import ConnectionForm from '../components/ConnectionForm';
import ConnectionList from '../components/ConnectionList';
import ReadOnlySnippetModal from '../components/ReadOnlySnippetModal';
import SchemaViewerModal from '../components/SchemaViewerModal';
import EditNotesModal from '../components/EditNotesModal';

export default function ConnectionsPage({
  connections,
  onRefreshConnections,
  onSelectForQuery
}) {
  const [isSnippetModalOpen, setIsSnippetModalOpen] = useState(false);
  const [schemaModalData, setSchemaModalData] = useState({ isOpen: false, name: '', text: '' });
  const [notesModalConn, setNotesModalConn] = useState(null);

  const handleOpenSchemaModal = (name, text) => {
    setSchemaModalData({ isOpen: true, name, text });
  };

  const handleCloseSchemaModal = () => {
    setSchemaModalData({ isOpen: false, name: '', text: '' });
  };

  return (
    <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '1.5rem' }}>
      {/* Add Connection Section */}
      <ConnectionForm
        onConnectionCreated={() => onRefreshConnections()}
        onOpenSnippetModal={() => setIsSnippetModalOpen(true)}
      />

      {/* Saved Connections List */}
      <ConnectionList
        connections={connections}
        onRefreshList={onRefreshConnections}
        onSelectForQuery={onSelectForQuery}
        onOpenSchemaModal={handleOpenSchemaModal}
        onOpenNotesModal={(conn) => setNotesModalConn(conn)}
      />

      {/* Modals */}
      <ReadOnlySnippetModal
        isOpen={isSnippetModalOpen}
        onClose={() => setIsSnippetModalOpen(false)}
      />

      <SchemaViewerModal
        isOpen={schemaModalData.isOpen}
        onClose={handleCloseSchemaModal}
        connectionName={schemaModalData.name}
        schemaText={schemaModalData.text}
      />

      <EditNotesModal
        isOpen={Boolean(notesModalConn)}
        onClose={() => setNotesModalConn(null)}
        connection={notesModalConn}
        onSaved={onRefreshConnections}
      />
    </div>
  );
}
