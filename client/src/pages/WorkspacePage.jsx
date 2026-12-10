import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  HelpCircle,
  CircleDashed,
  UserCheck,
  Copy,
  Check,
  Sparkles,
  AlertTriangle,
  Lock,
  Eye,
  Edit3,
  BookOpen,
  RotateCcw,
  Trash2,
  ChevronDown,
  ChevronUp,
  FileText,
  ListChecks,
  MessageSquareMore,
  Save
} from 'lucide-react';
import {
  buildClientBriefMarkdown,
  buildQuestionsCopyText,
  deriveProjectTitle
} from '../utils/briefHelpers.js';
import { useAuth } from '../context/AuthContext.jsx';
import QuestionWizardModal from '../components/QuestionWizardModal.jsx';

const LOCAL_DRAFT_KEY = 'briefready_optin_draft_v1';

const QUICK_DOMAINS = [
  { id: 'website', label: 'Website' },
  { id: 'mobile app', label: 'Mobile App' },
  { id: 'API / backend software', label: 'API / Software' },
  { id: 'UI/UX design', label: 'UI/UX Design' },
  { id: 'AI / ML feature', label: 'AI / ML' }
];

const LOADING_STAGES = [
  'Reading the request…',
  'Checking quotes…',
  'Finding missing decisions…'
];

export default function WorkspacePage() {
  const { authToken, customGeminiKey, customGeminiModel, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [requestText, setRequestText] = useState('');
  const [saveDraftOptIn, setSaveDraftOptIn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingStageIdx, setLoadingStageIdx] = useState(0);
  const [errorMsg, setErrorMsg] = useState(null);
  const [result, setResult] = useState(null);

  // Interactive workspace states
  const [activeTab, setActiveTab] = useState('requirements'); // requirements | brief | questions | ledger
  const [statusFilter, setStatusFilter] = useState('all'); // all | confirmed | unclear | missing | user_confirmed
  const [mobilePane, setMobilePane] = useState('gaps'); // request | gaps | brief
  const [highlightedSpan, setHighlightedSpan] = useState(null); // { start, end, id }
  const [showOtherConsiderations, setShowOtherConsiderations] = useState(false);
  const [showRawMarkdown, setShowRawMarkdown] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  // Assumption Ledger & Human Edits
  const [assumptionLedger, setAssumptionLedger] = useState([]);
  const [userOverrides, setUserOverrides] = useState({}); // { targetDeadline, budget }
  const [editingTarget, setEditingTarget] = useState(null); // { type: 'item' | 'gap' | 'field', id, currentVal, label }
  const [editValue, setEditValue] = useState('');
  const [editReason, setEditReason] = useState('');

  // Clipboard feedback & fallback
  const [copiedKey, setCopiedKey] = useState(null);
  const [clipboardFallback, setClipboardFallback] = useState(null);
  const [showQuestionWizard, setShowQuestionWizard] = useState(false);

  // Quick-pick standardized intent builder
  const [quickDomain, setQuickDomain] = useState('');
  const [quickTimeline, setQuickTimeline] = useState('');
  const [quickBudget, setQuickBudget] = useState('');
  const [quickIntent, setQuickIntent] = useState('');

  const [saveSuccessMsg, setSaveSuccessMsg] = useState(null);

  const highlightRef = useRef(null);

  const handleLoadExample = useCallback(async () => {
    try {
      const res = await fetch('/api/example', {
        headers: { Authorization: `Bearer ${authToken}` }
      });
      const data = await res.json();
      if (res.status === 401) {
        logout();
        navigate('/signin', { state: { from: location } });
        return;
      }
      if (!res.ok) throw new Error(data.error || 'Could not load example request.');
      setRequestText(data.requestText || '');
      setErrorMsg(null);
    } catch {
      setErrorMsg('Could not load example request.');
    }
  }, [authToken, location, logout, navigate]);

  // Handle ?example=1 query or loadedPrompt from Saved Briefs
  useEffect(() => {
    if (location.state?.loadedPrompt) {
      setResult(null);
      setRequestText(location.state.loadedPrompt);
      navigate(location.pathname, { replace: true, state: {} });
      return;
    }
    if (searchParams.get('example') === '1') {
      handleLoadExample();
      setSearchParams({}, { replace: true });
    }
  }, [location.state, location.pathname, navigate, searchParams, setSearchParams, handleLoadExample]);

  // Load opt-in draft on mount if user previously opted in
  useEffect(() => {
    try {
      const saved = localStorage.getItem(LOCAL_DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.optIn) {
          setSaveDraftOptIn(true);
          if (parsed.requestText) setRequestText(parsed.requestText);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Persist opt-in draft
  useEffect(() => {
    try {
      if (saveDraftOptIn) {
        localStorage.setItem(
          LOCAL_DRAFT_KEY,
          JSON.stringify({ optIn: true, requestText })
        );
      } else {
        localStorage.removeItem(LOCAL_DRAFT_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [saveDraftOptIn, requestText]);

  // Named-stage loading progression
  useEffect(() => {
    if (!loading) return undefined;
    setLoadingStageIdx(0);
    const t1 = setTimeout(() => setLoadingStageIdx(1), 1600);
    const t2 = setTimeout(() => setLoadingStageIdx(2), 3400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [loading]);

  // Scroll highlighted span into view
  useEffect(() => {
    if (highlightedSpan && highlightRef.current) {
      highlightRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedSpan]);

  async function handleAnalyze(e) {
    if (e) e.preventDefault();
    setErrorMsg(null);

    if (!requestText.trim()) {
      setErrorMsg('Please paste a client project request before analyzing.');
      return;
    }

    setLoading(true);
    try {
      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      };
      if (customGeminiKey) {
        headers['X-Gemini-Api-Key'] = customGeminiKey;
        if (customGeminiModel) headers['X-Gemini-Model'] = customGeminiModel;
      }
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers,
        body: JSON.stringify({ requestText })
      });
      const data = await res.json();
      if (res.status === 401) {
        logout();
        navigate('/signin', { state: { from: location } });
        return;
      }
      if (!res.ok) {
        setErrorMsg(data.error || 'Analysis failed. Your input has been preserved.');
      } else {
        setResult(data);
        setAssumptionLedger([]);
        setUserOverrides({});
        setHighlightedSpan(null);
        setActiveTab('requirements');
        if (Array.isArray(data.questions) && data.questions.length > 0) {
          setShowQuestionWizard(true);
        }
        setLiveAnnouncement(
          `Analysis complete. ${data.counts.confirmed} confirmed, ${data.counts.unclear} unclear, ${data.counts.missing} missing.`
        );
      }
    } catch {
      setErrorMsg('Network error while reaching BriefReady server. Your input is preserved.');
    } finally {
      setLoading(false);
    }
  }

  function applyQuickBuilder({ domain = quickDomain, timeline = quickTimeline, budget = quickBudget, intent = quickIntent }) {
    const parts = [];
    if (domain || intent.trim()) {
      const subject = domain ? `We need a ${domain}` : 'We need a project';
      const goal = intent.trim() ? `: ${intent.trim().replace(/\.$/, '')}` : '';
      parts.push(`${subject}${goal}.`);
    }
    if (timeline) parts.push(`Target timeline: ${timeline}.`);
    if (budget) parts.push(`Budget: ${budget}.`);
    if (parts.length > 0) {
      setRequestText(parts.join(' '));
    }
  }

  function handleAnswerWizardQuestion({ question, answerValue, reason }) {
    if (!result) return;
    const resolvedId = question.linkedItemIds?.[0] || question.id;
    const label = question.question;
    const entry = {
      id: `LED-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
      field: label,
      value: answerValue,
      reason,
      resolvedId,
      timestamp: new Date().toLocaleTimeString()
    };

    setAssumptionLedger((prev) => [entry, ...prev]);

    if (question.fieldId === 'gen_deadline') {
      setUserOverrides((prev) => ({ ...prev, targetDeadline: answerValue }));
    } else if (question.fieldId === 'gen_budget') {
      setUserOverrides((prev) => ({ ...prev, budget: answerValue }));
    } else if (question.fieldId === 'gen_definition_of_done') {
      setUserOverrides((prev) => ({ ...prev, definitionOfDone: answerValue }));
    }

    setResult((prev) => {
      if (!prev) return prev;
      const linkedReqId = (question.linkedItemIds || []).find((id) => id.startsWith('REQ-'));
      if (linkedReqId) {
        return {
          ...prev,
          items: prev.items.map((it) =>
            it.id === linkedReqId
              ? {
                  ...it,
                  description: answerValue,
                  status: 'user_confirmed',
                  reasonCode: 'USER_CONFIRMED',
                  reasonText: `${reason}: ${answerValue}`
                }
              : it
          )
        };
      }
      const newUserItem = {
        id: `USR-${question.fieldId || question.id}`,
        category: 'deliverable',
        description: `${question.fieldId ? question.fieldId.replace(/_/g, ' ') : 'Decision'}: ${answerValue}`,
        priority: 'must',
        status: 'user_confirmed',
        reasonCode: 'USER_CONFIRMED',
        reasonText: `${reason}`,
        origin: 'user_decision',
        evidence: { quote: '', start: -1, end: -1 }
      };
      const exists = prev.items.some((it) => it.id === newUserItem.id);
      return {
        ...prev,
        items: exists
          ? prev.items.map((it) => (it.id === newUserItem.id ? newUserItem : it))
          : [...prev.items, newUserItem]
      };
    });
  }

  function handleShowInRequest(item) {
    if (!item.evidence || item.evidence.start < 0 || item.evidence.end <= item.evidence.start) {
      return;
    }
    setHighlightedSpan({
      start: item.evidence.start,
      end: item.evidence.end,
      id: item.id
    });
    setMobilePane('request');
    setLiveAnnouncement(`Showing quotation for ${item.id}: ${item.evidence.quote}`);
  }

  function startEditing(target) {
    setEditingTarget(target);
    setEditValue(target.currentVal || '');
    setEditReason('');
  }

  function submitEdit(e) {
    e.preventDefault();
    if (!editValue.trim() || !editReason.trim() || !editingTarget || !result) return;

    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const entry = {
      id: `LEDGER-${assumptionLedger.length + 1}`,
      field: editingTarget.label,
      value: editValue.trim(),
      reason: editReason.trim(),
      resolvedId: editingTarget.id,
      timestamp
    };

    setAssumptionLedger((prev) => [entry, ...prev]);

    if (editingTarget.type === 'item') {
      setResult((prev) => ({
        ...prev,
        items: prev.items.map((it) =>
          it.id === editingTarget.id
            ? {
                ...it,
                description: editValue.trim(),
                status: 'user_confirmed',
                reasonCode: 'USER_CONFIRMED',
                reasonText: `Edited by you: ${editReason.trim()}`
              }
            : it
        )
      }));
    } else if (editingTarget.type === 'gap') {
      const newUserItem = {
        id: `USR-${editingTarget.id}`,
        category: 'deliverable',
        description: `${editingTarget.label}: ${editValue.trim()}`,
        priority: 'must',
        status: 'user_confirmed',
        reasonCode: 'USER_CONFIRMED',
        reasonText: `You added: ${editReason.trim()}`,
        origin: 'user_decision',
        evidence: { quote: '', start: -1, end: -1 }
      };
      setResult((prev) => ({
        ...prev,
        items: [...prev.items, newUserItem]
      }));
    } else if (editingTarget.type === 'field') {
      setUserOverrides((prev) => ({
        ...prev,
        [editingTarget.id]: editValue.trim()
      }));
    }

    setEditingTarget(null);
    setEditValue('');
    setEditReason('');
  }

  async function handleCopy(key, text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        setCopiedKey(key);
        setTimeout(() => setCopiedKey(null), 2000);
      } else {
        setClipboardFallback({ title: key, text });
      }
    } catch {
      setClipboardFallback({ title: key, text });
    }
  }

  function handleReset() {
    setResult(null);
    setErrorMsg(null);
    setHighlightedSpan(null);
    setAssumptionLedger([]);
    setUserOverrides({});
    setEditingTarget(null);
  }

  function handleClearSavedDraft() {
    setSaveDraftOptIn(false);
    setRequestText('');
    localStorage.removeItem(LOCAL_DRAFT_KEY);
  }

  async function handleSaveBriefToDb() {
    if (!result) return;
    if (!authToken) {
      navigate('/signin', { state: { from: location } });
      return;
    }
    try {
      const payload = {
        projectTitle: deriveProjectTitle(result, userOverrides),
        rawPrompt: result.originalRequest,
        domains: result.context?.domains || ['general'],
        targetDeadline:
          userOverrides.targetDeadline || result.brief?.overview?.targetDeadline?.value || 'To be confirmed',
        budget:
          userOverrides.budget || result.brief?.overview?.budget?.value || 'To be confirmed',
        definitionOfDone: userOverrides.definitionOfDone || 'To be confirmed',
        counts: {
          confirmed: confirmedItems.length,
          unclear: unclearItems.length,
          missing: unresolvedMissing.length,
          userConfirmed: userConfirmedItems.length
        },
        confirmedSummary: confirmedItems.map((i) => i.description),
        questions: (result.questions || []).map((q) => q.question),
        assumptionLedger
      };
      const res = await fetch('/api/briefs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify(payload)
      });
      if (res.status === 401) {
        logout();
        navigate('/signin', { state: { from: location } });
        return;
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setErrorMsg(errData.error || 'Could not save brief.');
        return;
      }
      navigate('/briefs', { state: { justSaved: true } });
    } catch {
      setErrorMsg('Could not save brief.');
    }
  }

  const compiledMarkdown = useMemo(
    () => buildClientBriefMarkdown(result, userOverrides, assumptionLedger),
    [result, userOverrides, assumptionLedger]
  );

  const questionsCopyText = useMemo(
    () => buildQuestionsCopyText(result?.questions || []),
    [result]
  );

  // Partition items into the 4 always-ordered states
  const confirmedItems = useMemo(
    () => (result?.items || []).filter((i) => i.status === 'confirmed'),
    [result]
  );
  const unclearItems = useMemo(
    () => (result?.items || []).filter((i) => i.status === 'unclear'),
    [result]
  );
  const userConfirmedItems = useMemo(
    () => (result?.items || []).filter((i) => i.status === 'user_confirmed'),
    [result]
  );
  const unresolvedMissing = useMemo(() => {
    if (!result) return [];
    return result.missingEssentials.filter(
      (m) => !assumptionLedger.some((l) => l.resolvedId === m.id)
    );
  }, [result, assumptionLedger]);

  function renderHighlightedOriginal() {
    if (!result) return null;
    const text = result.originalRequest;
    if (!highlightedSpan || highlightedSpan.start < 0 || highlightedSpan.end > text.length) {
      return text;
    }
    const before = text.slice(0, highlightedSpan.start);
    const match = text.slice(highlightedSpan.start, highlightedSpan.end);
    const after = text.slice(highlightedSpan.end);
    return (
      <>
        {before}
        <mark ref={highlightRef} className="br-highlight-span">
          {match}
        </mark>
        {after}
      </>
    );
  }

  return (
    <div>
      <div className="sr-only" aria-live="polite">
        {liveAnnouncement}
      </div>

      <main className="br-container">
        {result && (
          <div className="br-workspace-toolbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
              <span
                className={`br-badge ${
                  result.flags.degradedMode ? 'br-badge-unclear' : 'br-badge-confirmed'
                }`}
              >
                {result.flags.degradedMode ? 'Rule-Based Mode' : 'AI Verified'}
              </span>
              <span className="br-mono-tag">
                ID: {result.analysisId}
              </span>
              {customGeminiKey && (
                <span className="br-badge br-badge-user">
                  Custom Gemini Key
                </span>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              {result.questions && result.questions.length > 0 && (
                <button
                  type="button"
                  className="br-btn br-btn-sm"
                  onClick={() => setShowQuestionWizard(true)}
                >
                  <MessageSquareMore size={14} /> Answer Questions ({result.questions.length})
                </button>
              )}
              <button
                type="button"
                className="br-btn br-btn-sm br-btn-primary"
                onClick={handleSaveBriefToDb}
              >
                <Save size={14} /> {saveSuccessMsg || 'Save Brief'}
              </button>
              <button type="button" className="br-btn br-btn-sm" onClick={handleReset}>
                <RotateCcw size={14} /> New Request
              </button>
            </div>
          </div>
        )}
        {/* Input View */}
        {!result && !loading && (
          <section className="br-input-shell" aria-label="Paste client project request">
            {errorMsg && (
              <div className="br-banner br-banner-red" role="alert">
                <AlertTriangle size={18} style={{ flexShrink: 0 }} />
                <div>{errorMsg}</div>
              </div>
            )}

            <form className="br-card" onSubmit={handleAnalyze}>
              <div className="br-card-header">
                <div>
                  <strong>Paste Client Request</strong>
                  <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                    See what is confirmed, what is unclear, and what to ask — before work begins.
                  </div>
                </div>
                <button
                  type="button"
                  className="br-btn br-btn-sm"
                  onClick={handleLoadExample}
                >
                  <Sparkles size={14} /> Try Example
                </button>
              </div>

              <div className="br-card-body">
                {/* Standardized Quick Builder */}
                <div className="br-quick-builder">
                  <div className="br-quick-row">
                    <span className="br-field-label">1. Project Type (optional)</span>
                    <div className="br-chip-grid">
                      {QUICK_DOMAINS.map((d) => {
                        const active = quickDomain === d.id;
                        return (
                          <button
                            key={d.id}
                            type="button"
                            className={`br-chip ${active ? 'is-selected' : ''}`}
                            onClick={() => {
                              const next = active ? '' : d.id;
                              setQuickDomain(next);
                              applyQuickBuilder({ domain: next });
                            }}
                          >
                            {d.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="br-quick-selects">
                    <div>
                      <label className="br-field-label" htmlFor="quick-timeline">2. Target Timeline</label>
                      <select
                        id="quick-timeline"
                        className="br-input br-select"
                        value={quickTimeline}
                        onChange={(e) => {
                          setQuickTimeline(e.target.value);
                          applyQuickBuilder({ timeline: e.target.value });
                        }}
                      >
                        <option value="">Not decided yet</option>
                        <option value="within 2 weeks">Within 2 weeks</option>
                        <option value="within 1 month">Within 1 month</option>
                        <option value="within 2-3 months">Within 2–3 months</option>
                        <option value="flexible">Flexible</option>
                      </select>
                    </div>
                    <div>
                      <label className="br-field-label" htmlFor="quick-budget">3. Budget Range</label>
                      <select
                        id="quick-budget"
                        className="br-input br-select"
                        value={quickBudget}
                        onChange={(e) => {
                          setQuickBudget(e.target.value);
                          applyQuickBuilder({ budget: e.target.value });
                        }}
                      >
                        <option value="">Not decided yet</option>
                        <option value="under $500">Under $500</option>
                        <option value="$500 to $1,500">$500 – $1,500</option>
                        <option value="$1,500 to $5,000">$1,500 – $5,000</option>
                        <option value="$5,000+">$5,000+</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="br-field-label" htmlFor="quick-intent">
                      4. One-sentence goal (auto-fills below, or paste full client email directly)
                    </label>
                    <input
                      id="quick-intent"
                      type="text"
                      className="br-input"
                      placeholder="e.g. Home, Menu, and Contact pages for our bakery, no blog"
                      value={quickIntent}
                      onChange={(e) => {
                        setQuickIntent(e.target.value);
                        applyQuickBuilder({ intent: e.target.value });
                      }}
                    />
                  </div>
                </div>

                <label htmlFor="client-request-input" className="br-field-label" style={{ display: 'block', marginTop: '0.85rem', marginBottom: '0.35rem' }}>
                  Client Request Text
                </label>
                <textarea
                  id="client-request-input"
                  className="br-textarea"
                  placeholder='Describe in one sentence or paste a client email…'
                  value={requestText}
                  onChange={(e) => setRequestText(e.target.value)}
                />
              </div>

              <div className="br-card-footer">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.82rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={saveDraftOptIn}
                      onChange={(e) => setSaveDraftOptIn(e.target.checked)}
                    />
                    Save draft locally in browser
                  </label>
                  {saveDraftOptIn && (
                    <button
                      type="button"
                      className="br-btn br-btn-sm"
                      onClick={handleClearSavedDraft}
                    >
                      <Trash2 size={13} /> Clear
                    </button>
                  )}
                </div>

                <button type="submit" className="br-btn br-btn-primary">
                  Analyze Request
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Named-Stage Loading */}
        {loading && (
          <section className="br-loading-card" aria-label="Analyzing request">
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Auditing client request…</h2>
            <p style={{ margin: '0.35rem 0 0', fontSize: '0.85rem', color: 'var(--ink-secondary)' }}>
              Running deterministic span, polarity, and gap checks.
            </p>
            <ul className="br-step-list">
              {LOADING_STAGES.map((label, idx) => (
                <li
                  key={label}
                  className={`br-step-item ${idx === loadingStageIdx ? 'active' : ''}`}
                >
                  <span>{idx < loadingStageIdx ? '✓' : idx === loadingStageIdx ? '●' : '○'}</span>
                  <span>{label}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Result Workspace */}
        {result && !loading && (
          <>
            {/* Status & Exception Banners (concise) */}
            {result.flags.degradedMode && (
              <div className="br-banner br-banner-amber" role="status">
                <AlertTriangle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                <div>
                  <strong>Rule-based mode:</strong> AI verification is offline, so fewer items are marked Confirmed.
                </div>
              </div>
            )}

            {!result.isProjectRequest && (
              <div className="br-banner br-banner-red" role="status">
                <AlertTriangle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                <div>
                  <strong>Not a project request:</strong> {result.nonProjectReason || 'Showing general checks.'}
                </div>
              </div>
            )}

            {result.flags.isLowSignal && (
              <div className="br-banner br-banner-amber" role="status">
                <HelpCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                <div>
                  <strong>Short request:</strong> Most details are still marked <em>To be confirmed</em>.
                </div>
              </div>
            )}

            {result.flags.coversEssentials && (
              <div className="br-banner br-banner-green" role="status">
                <CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                <div>
                  <strong>Essentials covered:</strong> No extra client questions needed.
                </div>
              </div>
            )}

            {/* Mobile Segmented Control */}
            <div className="br-mobile-seg" role="tablist" aria-label="Mobile workspace view">
              <button
                type="button"
                className={mobilePane === 'request' ? 'active' : ''}
                onClick={() => setMobilePane('request')}
              >
                Request
              </button>
              <button
                type="button"
                className={mobilePane === 'gaps' ? 'active' : ''}
                onClick={() => {
                  setMobilePane('gaps');
                  setActiveTab('requirements');
                }}
              >
                Gaps & Questions
              </button>
              <button
                type="button"
                className={mobilePane === 'brief' ? 'active' : ''}
                onClick={() => {
                  setMobilePane('brief');
                  setActiveTab('brief');
                }}
              >
                Brief
              </button>
            </div>

            <div className="br-workspace">
              {/* LEFT PANE: Immutable Original Request */}
              <aside
                className={`br-card br-pane-left ${
                  mobilePane !== 'request' ? 'br-hide-mobile' : ''
                }`}
                aria-label="Original client request"
              >
                <div className="br-card-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <Lock size={15} />
                    <strong>Original Request (Immutable)</strong>
                  </div>
                  <span className="br-badge br-badge-mono">
                    {result.originalRequest.length} chars
                  </span>
                </div>
                <div className="br-original-scroll">{renderHighlightedOriginal()}</div>
                <div className="br-card-footer" style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
                  <span>Domains: {result.context.domains.join(', ')}</span>
                  <span className="br-badge-mono">ID: {result.analysisId}</span>
                </div>
              </aside>

              {/* RIGHT PANE: Interpretation, Brief, Questions, Ledger */}
              <section
                className={`br-pane-right ${mobilePane === 'request' ? 'br-hide-mobile' : ''}`}
                aria-label="BriefReady review workspace"
              >
                {/* 4-State Interactive Summary Strip (click to filter) */}
                <div className="br-summary-strip">
                  <button
                    type="button"
                    className={`br-stat-box ${statusFilter === 'confirmed' ? 'is-selected' : ''}`}
                    style={{ background: 'var(--status-confirmed-bg)' }}
                    onClick={() => {
                      setActiveTab('requirements');
                      setStatusFilter((f) => (f === 'confirmed' ? 'all' : 'confirmed'));
                    }}
                  >
                    <div className="br-stat-num">{confirmedItems.length}</div>
                    <div className="br-stat-label">Confirmed</div>
                  </button>
                  <button
                    type="button"
                    className={`br-stat-box ${statusFilter === 'unclear' ? 'is-selected' : ''}`}
                    style={{ background: 'var(--status-unclear-bg)' }}
                    onClick={() => {
                      setActiveTab('requirements');
                      setStatusFilter((f) => (f === 'unclear' ? 'all' : 'unclear'));
                    }}
                  >
                    <div className="br-stat-num">{unclearItems.length}</div>
                    <div className="br-stat-label">Unclear</div>
                  </button>
                  <button
                    type="button"
                    className={`br-stat-box ${statusFilter === 'missing' ? 'is-selected' : ''}`}
                    style={{ background: 'var(--status-missing-bg)' }}
                    onClick={() => {
                      setActiveTab('requirements');
                      setStatusFilter((f) => (f === 'missing' ? 'all' : 'missing'));
                    }}
                  >
                    <div className="br-stat-num">{unresolvedMissing.length}</div>
                    <div className="br-stat-label">Missing</div>
                  </button>
                  <button
                    type="button"
                    className={`br-stat-box ${statusFilter === 'user_confirmed' ? 'is-selected' : ''}`}
                    style={{ background: 'var(--status-user-bg)' }}
                    onClick={() => {
                      setActiveTab('requirements');
                      setStatusFilter((f) => (f === 'user_confirmed' ? 'all' : 'user_confirmed'));
                    }}
                  >
                    <div className="br-stat-num">{userConfirmedItems.length}</div>
                    <div className="br-stat-label">User-confirmed</div>
                  </button>
                </div>

                {/* Right Pane Navigation Tabs */}
                <div className="br-tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'requirements'}
                    className="br-tab"
                    onClick={() => setActiveTab('requirements')}
                  >
                    <ListChecks size={15} /> Requirements & Gaps
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'brief'}
                    className="br-tab"
                    onClick={() => setActiveTab('brief')}
                  >
                    <FileText size={15} /> Draft Brief & Checklist
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'questions'}
                    className="br-tab"
                    onClick={() => setActiveTab('questions')}
                  >
                    <MessageSquareMore size={15} /> Questions ({result.questions.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'ledger'}
                    className="br-tab"
                    onClick={() => setActiveTab('ledger')}
                  >
                    <BookOpen size={15} /> Assumption Ledger ({assumptionLedger.length})
                  </button>
                </div>

                {/* TAB 1: Four-State Requirements & Gaps (hover cards to inspect) */}
                {activeTab === 'requirements' && (
                  <div>
                    {/* 1. CONFIRMED */}
                    {(statusFilter === 'all' || statusFilter === 'confirmed') && (
                    <div className="br-section-group">
                      <h2 className="br-section-heading">
                        <span>1. Confirmed (Client Wrote)</span>
                        <span className="br-badge br-badge-confirmed">
                          <CheckCircle2 size={13} /> {confirmedItems.length}
                        </span>
                      </h2>
                      {confirmedItems.length === 0 ? (
                        <div className="br-req-card" style={{ color: 'var(--ink-secondary)', fontSize: '0.86rem' }}>
                          No requirements passed all verification gates verbatim. Hover Unclear items below to inspect.
                        </div>
                      ) : (
                        <div className="br-item-list">
                          {confirmedItems.map((item) => (
                            <article
                              key={item.id}
                              className="br-req-card"
                              onMouseEnter={() => {
                                if (item.evidence?.start >= 0) {
                                  setHighlightedSpan({ start: item.evidence.start, end: item.evidence.end, id: item.id });
                                }
                              }}
                            >
                              <div className="br-req-top">
                                <span className="br-badge br-badge-confirmed">
                                  <CheckCircle2 size={13} /> Confirmed
                                </span>
                                <span className="br-badge br-badge-mono">
                                  {item.id} · {item.category}
                                </span>
                              </div>
                              <p className="br-req-desc">{item.description}</p>
                              <div className="br-hover-details">
                                {item.evidence?.quote && (
                                  <div className="br-quote-box">
                                    Client wrote: "{item.evidence.quote}"
                                  </div>
                                )}
                                <div className="br-req-actions">
                                  <button
                                    type="button"
                                    className="br-btn br-btn-sm"
                                    onClick={() => handleShowInRequest(item)}
                                  >
                                    <Eye size={13} /> Show in request
                                  </button>
                                </div>
                              </div>
                            </article>
                          ))}
                        </div>
                      )}
                    </div>
                    )}

                    {/* 2. UNCLEAR */}
                    {(statusFilter === 'all' || statusFilter === 'unclear') && (
                    <div className="br-section-group">
                      <h2 className="br-section-heading">
                        <span>2. Unclear (Hover to inspect & resolve)</span>
                        <span className="br-badge br-badge-unclear">
                          <HelpCircle size={13} /> {unclearItems.length}
                        </span>
                      </h2>
                      {unclearItems.length === 0 ? (
                        <div className="br-req-card" style={{ color: 'var(--ink-secondary)', fontSize: '0.86rem' }}>
                          No unclear or unverified items.
                        </div>
                      ) : (
                        <div className="br-item-list">
                          {unclearItems.map((item) => (
                            <article
                              key={item.id}
                              className={`br-req-card ${editingTarget?.id === item.id ? 'is-pinned' : ''}`}
                              onMouseEnter={() => {
                                if (item.evidence?.start >= 0 && !item.hideQuote) {
                                  setHighlightedSpan({ start: item.evidence.start, end: item.evidence.end, id: item.id });
                                }
                              }}
                            >
                              <div className="br-req-top">
                                <span className="br-badge br-badge-unclear">
                                  <HelpCircle size={13} /> Unclear
                                </span>
                                <span className="br-badge br-badge-mono">
                                  {item.id} · {item.reasonCode}
                                </span>
                              </div>
                              <p className="br-req-desc">{item.description}</p>

                              <div className="br-hover-details">
                                {item.evidence?.quote && !item.hideQuote && (
                                  <div className="br-quote-box">
                                    Client wrote: "{item.evidence.quote}"
                                  </div>
                                )}
                                <div className="br-reason-line">
                                  <strong>Why unclear:</strong> {item.reasonText}
                                </div>

                                <div className="br-req-actions">
                                  {item.evidence?.start >= 0 && !item.hideQuote && (
                                    <button
                                      type="button"
                                      className="br-btn br-btn-sm"
                                      onClick={() => handleShowInRequest(item)}
                                    >
                                      <Eye size={13} /> Show in request
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className="br-btn br-btn-sm"
                                    onClick={() =>
                                      startEditing({
                                        type: 'item',
                                        id: item.id,
                                        currentVal: item.description,
                                        label: `${item.id} (${item.category})`
                                      })
                                    }
                                  >
                                    <Edit3 size={13} /> Resolve / Accept as User-confirmed
                                  </button>
                                </div>

                                {editingTarget?.id === item.id && (
                                  <form className="br-inline-form" onSubmit={submitEdit}>
                                    <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                                      Your clarified decision (recorded as User-confirmed):
                                      <input
                                        className="br-input"
                                        value={editValue}
                                        onChange={(e) => setEditValue(e.target.value)}
                                        required
                                      />
                                    </label>
                                    <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                                      Reason for Assumption Ledger (required):
                                      <input
                                        className="br-input"
                                        placeholder="e.g., Confirmed on discovery call / standard 4-page scope"
                                        value={editReason}
                                        onChange={(e) => setEditReason(e.target.value)}
                                        required
                                      />
                                    </label>
                                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                                      <button type="submit" className="br-btn br-btn-sm br-btn-primary">
                                        Save to Ledger
                                      </button>
                                      <button
                                        type="button"
                                        className="br-btn br-btn-sm"
                                        onClick={() => setEditingTarget(null)}
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </form>
                                )}
                              </div>
                            </article>
                          ))}
                        </div>
                      )}
                    </div>
                    )}

                    {/* 3. MISSING */}
                    {(statusFilter === 'all' || statusFilter === 'missing') && (
                    <div className="br-section-group">
                      <h2 className="br-section-heading">
                        <span>3. Missing Essential Decisions (Hover to decide)</span>
                        <span className="br-badge br-badge-missing">
                          <CircleDashed size={13} /> {unresolvedMissing.length}
                        </span>
                      </h2>
                      {unresolvedMissing.length === 0 ? (
                        <div className="br-req-card is-missing" style={{ color: 'var(--ink-secondary)', fontSize: '0.86rem' }}>
                          All essential domain decisions are either stated or recorded in your Assumption Ledger.
                        </div>
                      ) : (
                        <div className="br-item-list">
                          {unresolvedMissing.map((gap) => (
                            <article
                              key={gap.id}
                              className={`br-req-card is-missing ${editingTarget?.id === gap.id ? 'is-pinned' : ''}`}
                            >
                              <div className="br-req-top">
                                <span className="br-badge br-badge-missing">
                                  <CircleDashed size={13} /> Not stated by client
                                </span>
                                <span className="br-badge br-badge-mono">
                                  {gap.domain} · {gap.tier}
                                </span>
                              </div>
                              <p className="br-req-desc">{gap.label}</p>
                              <div className="br-hover-details">
                                <div className="br-reason-line">
                                  <strong>Why it matters:</strong> {gap.whyItMatters}
                                </div>
                                <div className="br-req-actions">
                                  <button
                                    type="button"
                                    className="br-btn br-btn-sm"
                                    onClick={() =>
                                      startEditing({
                                        type: 'gap',
                                        id: gap.id,
                                        currentVal: '',
                                        label: gap.label
                                      })
                                    }
                                  >
                                    <Edit3 size={13} /> Record Your Decision
                                  </button>
                                </div>

                                {editingTarget?.id === gap.id && (
                                  <form className="br-inline-form" onSubmit={submitEdit}>
                                    <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                                      Decision / Assumption for "{gap.label}":
                                      <input
                                        className="br-input"
                                        placeholder="e.g., Client supplies copy & logo 1 week before launch"
                                        value={editValue}
                                        onChange={(e) => setEditValue(e.target.value)}
                                        required
                                      />
                                    </label>
                                    <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                                      Reason for Assumption Ledger (required):
                                      <input
                                        className="br-input"
                                        placeholder="e.g., Standard agency assumption for quote"
                                        value={editReason}
                                        onChange={(e) => setEditReason(e.target.value)}
                                        required
                                      />
                                    </label>
                                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                                      <button type="submit" className="br-btn br-btn-sm br-btn-primary">
                                        Save to Ledger
                                      </button>
                                      <button
                                        type="button"
                                        className="br-btn br-btn-sm"
                                        onClick={() => setEditingTarget(null)}
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </form>
                                )}
                              </div>
                            </article>
                          ))}
                        </div>
                      )}

                      {/* Recommended "Other considerations" collapsed by default */}
                      {result.recommendedConsiderations?.length > 0 && (
                        <div style={{ marginTop: '0.75rem' }}>
                          <button
                            type="button"
                            className="br-btn br-btn-sm"
                            onClick={() => setShowOtherConsiderations((s) => !s)}
                          >
                            {showOtherConsiderations ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                            Other considerations ({result.recommendedConsiderations.length} recommended)
                          </button>
                          {showOtherConsiderations && (
                            <div className="br-item-list" style={{ marginTop: '0.5rem' }}>
                              {result.recommendedConsiderations.map((rec) => (
                                <div key={rec.id} className="br-req-card">
                                  <strong>{rec.label}</strong>
                                  <div className="br-reason-line">{rec.whyItMatters}</div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    )}

                    {/* 4. USER-CONFIRMED */}
                    {(statusFilter === 'all' || statusFilter === 'user_confirmed') && (
                    <div className="br-section-group">
                      <h2 className="br-section-heading">
                        <span>4. User-Confirmed (You Decided This)</span>
                        <span className="br-badge br-badge-user">
                          <UserCheck size={13} /> {userConfirmedItems.length}
                        </span>
                      </h2>
                      {userConfirmedItems.length === 0 ? (
                        <div className="br-req-card" style={{ color: 'var(--ink-secondary)', fontSize: '0.86rem' }}>
                          No human decisions recorded yet. Any item you edit or resolve appears here — never disguised as client text.
                        </div>
                      ) : (
                        <div className="br-item-list">
                          {userConfirmedItems.map((item) => (
                            <article key={item.id} className="br-req-card">
                              <div className="br-req-top">
                                <span className="br-badge br-badge-user">
                                  <UserCheck size={13} /> You added / edited
                                </span>
                                <span className="br-badge br-badge-mono">{item.id}</span>
                              </div>
                              <p className="br-req-desc">{item.description}</p>
                              <div className="br-hover-details">
                                <div className="br-reason-line">{item.reasonText}</div>
                              </div>
                            </article>
                          ))}
                        </div>
                      )}
                    </div>
                    )}
                  </div>
                )}

                {/* TAB 2: Standard Project Brief Document & Deliverables Checklist */}
                {activeTab === 'brief' && (
                  <div className="br-item-list">
                    <div className="br-card">
                      <div className="br-card-header">
                        <div>
                          <strong>Standard Project Brief Document</strong>
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                            Draft for Client Review — separates confirmed facts, open checklists, and client questions.
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="br-btn br-btn-sm"
                            onClick={() => setShowRawMarkdown((v) => !v)}
                          >
                            {showRawMarkdown ? 'Document View' : 'Raw Markdown'}
                          </button>
                          <button
                            type="button"
                            className="br-btn br-btn-sm br-btn-primary"
                            onClick={() => handleCopy('brief', compiledMarkdown)}
                          >
                            {copiedKey === 'brief' ? <Check size={14} /> : <Copy size={14} />}
                            {copiedKey === 'brief' ? 'Copied!' : 'Copy Brief'}
                          </button>
                        </div>
                      </div>

                      {showRawMarkdown ? (
                        <div className="br-card-body">
                          <pre
                            style={{
                              margin: 0,
                              padding: '0.85rem',
                              background: 'var(--bg-canvas)',
                              border: 'var(--border-brutal)',
                              borderRadius: 'var(--radius-pill)',
                              fontFamily: 'var(--font-mono)',
                              fontSize: '0.78rem',
                              whiteSpace: 'pre-wrap',
                              overflowX: 'auto'
                            }}
                          >
                            {compiledMarkdown}
                          </pre>
                        </div>
                      ) : (
                        <div className="br-card-body" style={{ display: 'grid', gap: '1rem' }}>
                          {/* Section 1: Project Title & Overview */}
                          <div style={{ borderBottom: 'var(--seam-light)', paddingBottom: '0.85rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                              <h3 style={{ margin: 0, fontSize: '1.08rem' }}>
                                {deriveProjectTitle(result, userOverrides)}
                              </h3>
                              <button
                                type="button"
                                className="br-btn br-btn-sm"
                                onClick={() =>
                                  startEditing({
                                    type: 'field',
                                    id: 'projectTitle',
                                    currentVal: deriveProjectTitle(result, userOverrides),
                                    label: 'Project Title'
                                  })
                                }
                              >
                                <Edit3 size={12} /> Rename
                              </button>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '0.6rem', marginTop: '0.7rem' }}>
                              <div className="br-req-card">
                                <div style={{ fontSize: '0.72rem', color: 'var(--ink-secondary)' }}>Target Deadline</div>
                                <div style={{ fontWeight: 700, fontSize: '0.88rem', marginTop: '0.15rem' }}>
                                  {userOverrides.targetDeadline || result.brief.overview.targetDeadline.value}
                                </div>
                                <button
                                  type="button"
                                  className="br-btn br-btn-sm"
                                  style={{ marginTop: '0.4rem' }}
                                  onClick={() =>
                                    startEditing({
                                      type: 'field',
                                      id: 'targetDeadline',
                                      currentVal:
                                        userOverrides.targetDeadline ||
                                        (result.brief.overview.targetDeadline.status === 'confirmed'
                                          ? result.brief.overview.targetDeadline.value
                                          : ''),
                                      label: 'Target Deadline'
                                    })
                                  }
                                >
                                  <Edit3 size={11} /> Edit
                                </button>
                              </div>

                              <div className="br-req-card">
                                <div style={{ fontSize: '0.72rem', color: 'var(--ink-secondary)' }}>Budget</div>
                                <div style={{ fontWeight: 700, fontSize: '0.88rem', marginTop: '0.15rem' }}>
                                  {userOverrides.budget || result.brief.overview.budget.value}
                                </div>
                                <button
                                  type="button"
                                  className="br-btn br-btn-sm"
                                  style={{ marginTop: '0.4rem' }}
                                  onClick={() =>
                                    startEditing({
                                      type: 'field',
                                      id: 'budget',
                                      currentVal:
                                        userOverrides.budget ||
                                        (result.brief.overview.budget.status === 'confirmed'
                                          ? result.brief.overview.budget.value
                                          : ''),
                                      label: 'Budget'
                                    })
                                  }
                                >
                                  <Edit3 size={11} /> Edit
                                </button>
                              </div>

                              <div className="br-req-card">
                                <div style={{ fontSize: '0.72rem', color: 'var(--ink-secondary)' }}>Definition of Done</div>
                                <div style={{ fontWeight: 700, fontSize: '0.88rem', marginTop: '0.15rem' }}>
                                  {userOverrides.definitionOfDone || 'To be confirmed'}
                                </div>
                                <button
                                  type="button"
                                  className="br-btn br-btn-sm"
                                  style={{ marginTop: '0.4rem' }}
                                  onClick={() =>
                                    startEditing({
                                      type: 'field',
                                      id: 'definitionOfDone',
                                      currentVal: userOverrides.definitionOfDone || '',
                                      label: 'Definition of Done'
                                    })
                                  }
                                >
                                  <Edit3 size={11} /> Edit
                                </button>
                              </div>
                            </div>

                            {editingTarget?.type === 'field' && (
                              <form className="br-inline-form" onSubmit={submitEdit}>
                                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                                  Update {editingTarget.label}:
                                  <input
                                    className="br-input"
                                    value={editValue}
                                    onChange={(e) => setEditValue(e.target.value)}
                                    required
                                  />
                                </label>
                                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                                  Reason for Assumption Ledger (required):
                                  <input
                                    className="br-input"
                                    placeholder="e.g., Agreed over phone / standard scope"
                                    value={editReason}
                                    onChange={(e) => setEditReason(e.target.value)}
                                    required
                                  />
                                </label>
                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                  <button type="submit" className="br-btn br-btn-sm br-btn-primary">
                                    Save to Ledger
                                  </button>
                                  <button
                                    type="button"
                                    className="br-btn br-btn-sm"
                                    onClick={() => setEditingTarget(null)}
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </form>
                            )}
                          </div>

                          {/* Section 2: Deliverables Checklist (What is Confirmed vs Needs to Be Done) */}
                          <div style={{ borderBottom: 'var(--seam-light)', paddingBottom: '0.85rem' }}>
                            <strong style={{ fontSize: '0.92rem' }}>
                              Deliverables Checklist — What Is Done / Confirmed vs. Needs to Be Done
                            </strong>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.75rem', marginTop: '0.55rem' }}>
                              <div className="br-req-card" style={{ background: 'var(--bg-canvas)' }}>
                                <div style={{ fontWeight: 700, fontSize: '0.82rem', marginBottom: '0.4rem' }}>
                                  ✓ Confirmed / Ready ({result.deliverablesChecklist.confirmed.length + userConfirmedItems.length})
                                </div>
                                <ul style={{ margin: 0, paddingLeft: '1.1rem', fontSize: '0.84rem', display: 'grid', gap: '0.35rem' }}>
                                  {result.deliverablesChecklist.confirmed.map((d) => (
                                    <li key={d.id}>
                                      <strong>[Confirmed]</strong> {d.text}
                                    </li>
                                  ))}
                                  {userConfirmedItems.map((u) => (
                                    <li key={u.id}>
                                      <strong>[You decided]</strong> {u.description}
                                    </li>
                                  ))}
                                  {result.deliverablesChecklist.confirmed.length === 0 &&
                                    userConfirmedItems.length === 0 && (
                                      <li style={{ color: 'var(--ink-secondary)' }}>
                                        None confirmed verbatim yet.
                                      </li>
                                    )}
                                </ul>
                              </div>

                              <div className="br-req-card is-missing" style={{ background: 'var(--bg-canvas)' }}>
                                <div style={{ fontWeight: 700, fontSize: '0.82rem', marginBottom: '0.4rem' }}>
                                  ☐ Needs to Be Done / Clarified ({result.deliverablesChecklist.provisional.length + unresolvedMissing.length})
                                </div>
                                <ul style={{ margin: 0, paddingLeft: '1.1rem', fontSize: '0.84rem', display: 'grid', gap: '0.35rem' }}>
                                  {result.deliverablesChecklist.provisional.map((p) => (
                                    <li key={p.id}>{p.text}</li>
                                  ))}
                                  {unresolvedMissing.map((m) => (
                                    <li key={m.id}>
                                      Resolve: {m.label} <em>(To be confirmed)</em>
                                    </li>
                                  ))}
                                  {result.deliverablesChecklist.provisional.length === 0 &&
                                    unresolvedMissing.length === 0 && (
                                      <li style={{ color: 'var(--ink-secondary)' }}>
                                        No pending deliverable clarifications.
                                      </li>
                                    )}
                                </ul>
                              </div>
                            </div>
                          </div>

                          {/* Section 3: Potential Questions for the Client (at the end of the brief) */}
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                              <strong style={{ fontSize: '0.92rem' }}>
                                Potential Questions for the Client ({result.questions.length})
                              </strong>
                              <button
                                type="button"
                                className="br-btn br-btn-sm"
                                onClick={() => handleCopy('questions', questionsCopyText)}
                              >
                                {copiedKey === 'questions' ? <Check size={13} /> : <Copy size={13} />}
                                {copiedKey === 'questions' ? 'Copied Qs!' : 'Copy Questions'}
                              </button>
                            </div>
                            {result.questions.length === 0 ? (
                              <p style={{ margin: '0.4rem 0 0', fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                                No open questions needed — essentials are covered.
                              </p>
                            ) : (
                              <ol style={{ margin: '0.5rem 0 0', paddingLeft: '1.25rem', fontSize: '0.85rem', display: 'grid', gap: '0.35rem' }}>
                                {result.questions.map((q) => (
                                  <li key={q.displayId}>
                                    <span className="br-badge br-badge-mono" style={{ marginRight: 6 }}>
                                      {q.priorityBand}
                                    </span>
                                    {q.question}
                                  </li>
                                ))}
                              </ol>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 3: Ranked Client Questions (<= 8) */}
                {activeTab === 'questions' && (
                  <div className="br-card">
                    <div className="br-card-header">
                      <div>
                        <strong>Prioritised Client Questions (Max 8)</strong>
                        <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                          Ranked by 7-factor impact, deduplicated, and suppressed against confirmed facts.
                        </div>
                      </div>
                      <button
                        type="button"
                        className="br-btn br-btn-sm br-btn-primary"
                        onClick={() => handleCopy('questions', questionsCopyText)}
                      >
                        {copiedKey === 'questions' ? <Check size={14} /> : <Copy size={14} />}
                        {copiedKey === 'questions' ? 'Copied!' : 'Copy Questions'}
                      </button>
                    </div>
                    <div className="br-card-body">
                      {result.questions.length === 0 ? (
                        <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>
                          No open questions required.
                        </p>
                      ) : (
                        <div className="br-item-list">
                          {result.questions.map((q) => (
                            <article key={q.displayId} className="br-req-card">
                              <div className="br-req-top">
                                <span className="br-badge br-badge-mono">
                                  {q.displayId} · {q.priorityBand}
                                </span>
                                <span className="br-badge">
                                  Dominant: {q.dominantFactor} (Score {q.score})
                                </span>
                              </div>
                              <p className="br-req-desc">{q.question}</p>
                              <div className="br-hover-details">
                                <div className="br-reason-line">
                                  <strong>Why it matters:</strong> {q.whyItMatters}
                                </div>
                              </div>
                            </article>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 4: Assumption Ledger */}
                {activeTab === 'ledger' && (
                  <div className="br-card">
                    <div className="br-card-header">
                      <div>
                        <strong>Assumption Ledger</strong>
                        <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                          Every human decision recorded with reason and timestamp — never mixed into client facts.
                        </div>
                      </div>
                      <span className="br-badge br-badge-user">
                        {assumptionLedger.length} recorded
                      </span>
                    </div>
                    <div className="br-card-body">
                      {assumptionLedger.length === 0 ? (
                        <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: '0.9rem' }}>
                          No assumptions recorded yet. Resolve an Unclear/Missing item or edit a brief field to log a decision here.
                        </p>
                      ) : (
                        <div className="br-item-list">
                          {assumptionLedger.map((entry) => (
                            <article key={entry.id} className="br-req-card">
                              <div className="br-req-top">
                                <span className="br-badge br-badge-user">
                                  <UserCheck size={13} /> {entry.field}
                                </span>
                                <span className="br-badge br-badge-mono">{entry.timestamp}</span>
                              </div>
                              <p className="br-req-desc">{entry.value}</p>
                              <div className="br-reason-line">
                                <strong>Reason:</strong> {entry.reason} · Resolves: <code>{entry.resolvedId}</code>
                              </div>
                            </article>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </section>
            </div>

            {/* Mobile Sticky Copy Bar */}
            <div className="br-mobile-sticky-bar">
              <button
                type="button"
                className="br-btn br-btn-sm br-btn-primary"
                onClick={() => handleCopy('brief', compiledMarkdown)}
              >
                <Copy size={13} /> {copiedKey === 'brief' ? 'Copied Brief' : 'Copy Brief'}
              </button>
              <button
                type="button"
                className="br-btn br-btn-sm"
                onClick={() => handleCopy('questions', questionsCopyText)}
              >
                <Copy size={13} /> {copiedKey === 'questions' ? 'Copied Qs' : 'Copy Questions'}
              </button>
            </div>
          </>
        )}

        {/* Clipboard Fallback Modal-less Box if Permission Denied */}
        {clipboardFallback && (
          <div className="br-card" style={{ marginTop: '1rem' }}>
            <div className="br-card-header">
              <strong>Manual Copy ({clipboardFallback.title})</strong>
              <button
                type="button"
                className="br-btn br-btn-sm"
                onClick={() => setClipboardFallback(null)}
              >
                Close
              </button>
            </div>
            <div className="br-card-body">
              <textarea
                className="br-textarea"
                readOnly
                value={clipboardFallback.text}
                onFocus={(e) => e.target.select()}
              />
            </div>
          </div>
        )}

        <QuestionWizardModal
          isOpen={showQuestionWizard && Boolean(result)}
          questions={result?.questions || []}
          onClose={() => setShowQuestionWizard(false)}
          onAnswerQuestion={handleAnswerWizardQuestion}
          onComplete={() => {
            setShowQuestionWizard(false);
            setActiveTab('brief');
          }}
        />
      </main>
    </div>
  );
}
