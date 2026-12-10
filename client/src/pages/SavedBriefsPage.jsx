import React, { useEffect, useState, useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bookmark, Trash2, ArrowRight, LogIn, UserPlus, RefreshCw, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function SavedBriefsPage() {
  const { authToken, currentUser, authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const justSaved = Boolean(location.state?.justSaved);
  const [briefs, setBriefs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');

  const fetchBriefs = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/briefs', {
        headers: { Authorization: `Bearer ${authToken}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load briefs.');
      setBriefs(data.briefs || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    if (authToken) fetchBriefs();
    else setBriefs([]);
  }, [authToken, fetchBriefs]);

  async function handleDelete(id) {
    if (!authToken) return;
    try {
      const res = await fetch(`/api/briefs/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` }
      });
      if (res.ok) setBriefs((prev) => prev.filter((b) => b._id !== id));
    } catch {
      setError('Failed to delete brief.');
    }
  }

  function handleLoadIntoWorkspace(brief) {
    navigate('/workspace', {
      state: { loadedPrompt: brief.rawPrompt, loadedTitle: brief.projectTitle }
    });
  }

  const filtered = briefs.filter((b) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (b.projectTitle || '').toLowerCase().includes(q) ||
      (b.rawPrompt || '').toLowerCase().includes(q) ||
      (b.domains || []).some((d) => d.toLowerCase().includes(q))
    );
  });

  if (authLoading) {
    return (
      <div className="br-page br-page-airy">
        <div className="br-card" style={{ maxWidth: 480, margin: '40px auto', textAlign: 'center', padding: 24 }}>
          <p>Checking session…</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="br-page br-page-airy">
        <div className="br-card br-empty-auth-card">
          <span className="br-mono-tag">SIGN IN REQUIRED</span>
          <h1><Bookmark size={22} /> Saved Briefs</h1>
          <p className="br-muted-note">Sign in to view and reload your saved project briefs.</p>
          <div className="br-hero-ctas">
            <Link to="/signin" state={{ from: '/briefs' }} className="br-btn br-btn-primary">
              <LogIn size={15} /> Sign In
            </Link>
            <Link to="/register" state={{ from: '/briefs' }} className="br-btn">
              <UserPlus size={15} /> Register
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="br-page br-page-airy">
      <section className="br-page-hero">
        <div className="br-card-header-row">
          <div>
            <span className="br-mono-tag">LIBRARY</span>
            <h1 className="br-page-title">Saved Briefs</h1>
            <p className="br-page-lead">{currentUser.email}</p>
          </div>
          <div className="br-hero-ctas">
            <button type="button" className="br-btn br-btn-sm" onClick={fetchBriefs} disabled={loading}>
              <RefreshCw size={14} /> Refresh
            </button>
            <Link to="/workspace" className="br-btn br-btn-primary br-btn-sm">
              New Analysis <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>

      <section className="br-section" style={{ paddingTop: 0 }}>
        <div className="br-saved-toolbar">
          <input
            type="search"
            className="br-input"
            placeholder="Filter briefs…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Filter saved briefs"
          />
          <span className="br-mono-tag">{filtered.length} SAVED</span>
        </div>

        {justSaved && (
          <div className="br-banner br-banner-green" role="status" style={{ marginBottom: '1rem' }}>
            <CheckCircle2 size={16} />
            <span>Brief saved to your account.</span>
          </div>
        )}

        {error && (
          <div className="br-banner br-banner-error" role="alert">
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="br-card" style={{ padding: 24 }}>
            <p>Loading…</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="br-card" style={{ textAlign: 'center', padding: 36 }}>
            <h3>No saved briefs yet</h3>
            <p className="br-muted-note">Analyze a request in the Workspace and click Save Brief.</p>
            <Link to="/workspace" className="br-btn br-btn-primary" style={{ marginTop: 14 }}>
              Open Workspace <ArrowRight size={15} />
            </Link>
          </div>
        ) : (
          <div className="br-saved-grid">
            {filtered.map((brief) => (
              <article key={brief._id} className="br-card br-saved-card">
                <div className="br-card-header-row">
                  <span className="br-mono-tag">
                    {(brief.domains || ['general']).join(' · ').toUpperCase()}
                  </span>
                  <span className="br-muted-note">
                    {brief.createdAt ? new Date(brief.createdAt).toLocaleDateString() : ''}
                  </span>
                </div>
                <h3>{brief.projectTitle}</h3>
                <p className="br-saved-excerpt">
                  {(brief.rawPrompt || '').slice(0, 120)}
                  {(brief.rawPrompt || '').length > 120 ? '…' : ''}
                </p>

                <div className="br-saved-counts">
                  <span className="br-badge br-badge-confirmed">
                    {brief.counts?.confirmed ?? 0} Confirmed
                  </span>
                  <span className="br-badge br-badge-unclear">
                    {brief.counts?.unclear ?? 0} Unclear
                  </span>
                  <span className="br-badge br-badge-missing">
                    {brief.counts?.missing ?? 0} Missing
                  </span>
                </div>

                <div className="br-saved-actions">
                  <button
                    type="button"
                    className="br-btn br-btn-primary br-btn-sm"
                    onClick={() => handleLoadIntoWorkspace(brief)}
                  >
                    Open <ArrowRight size={14} />
                  </button>
                  <button
                    type="button"
                    className="br-btn br-btn-sm br-btn-danger"
                    onClick={() => handleDelete(brief._id)}
                    aria-label={`Delete ${brief.projectTitle}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
