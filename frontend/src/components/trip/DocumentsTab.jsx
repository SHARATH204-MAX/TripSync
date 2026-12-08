import React, { useCallback, useEffect, useRef, useState } from 'react';
import { documentsApi } from '../../api/endpoints';
import { Alert } from '../Alert';

function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentsTab({ tripId, canEdit }) {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState('');
  const fileInputRef = useRef(null);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await documentsApi.list(tripId);
      setDocuments(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) return;
    setError(null);
    setSuccess('');
    setUploading(true);
    try {
      const created = await documentsApi.upload(tripId, selectedFile);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setSuccess(`Uploaded "${created.originalFileName}".`);
      await loadDocuments();
    } catch (err) {
      setError(err);
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (doc) => {
    setError(null);
    try {
      await documentsApi.download(tripId, doc.id, doc.originalFileName);
    } catch (err) {
      setError(err);
    }
  };

  const handleDelete = async (doc) => {
    setError(null);
    setSuccess('');
    try {
      await documentsApi.remove(tripId, doc.id);
      setSuccess(`Deleted "${doc.originalFileName}".`);
      await loadDocuments();
    } catch (err) {
      setError(err);
    }
  };

  return (
    <div className="stack-lg">
      <Alert error={error} success={success} onDismiss={() => { setError(null); setSuccess(''); }} />

      {canEdit && (
        <section className="card">
          <h2 className="card-title">Upload Document</h2>
          <p className="muted-sm">Share tickets, hotel confirmations, or PDFs (max 10 MB).</p>
          <form onSubmit={handleUpload} className="inline-form">
            <input
              ref={fileInputRef}
              type="file"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!selectedFile || uploading}
            >
              {uploading ? 'Uploading...' : 'Upload'}
            </button>
          </form>
        </section>
      )}

      <section className="card">
        <div className="section-header">
          <h2 className="card-title">Trip Documents</h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={loadDocuments}
            disabled={loading}
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <p className="muted">Loading documents...</p>
        ) : documents.length === 0 ? (
          <p className="muted">No documents uploaded for this trip yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>File Name</th>
                  <th>Type</th>
                  <th>Size</th>
                  <th>Uploaded</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((doc) => (
                  <tr key={doc.id}>
                    <td>
                      <strong>{doc.originalFileName}</strong>
                    </td>
                    <td className="muted-sm">{doc.contentType || 'file'}</td>
                    <td>{formatBytes(doc.fileSize)}</td>
                    <td className="muted-sm">
                      {doc.createdAt ? new Date(doc.createdAt).toLocaleString() : '-'}
                    </td>
                    <td>
                      <div className="inline-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => handleDownload(doc)}
                        >
                          Download
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDelete(doc)}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
