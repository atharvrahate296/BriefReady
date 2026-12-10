import React, { useState, useEffect } from 'react';
import { X, KeyRound, Eye, EyeOff, CheckCircle2, AlertTriangle, RotateCcw, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const MODEL_OPTIONS = [
  'gemini-2.5-flash',
  'gemini-2.5-pro',
  'gemini-4-hydrogen'
];

export default function ApiSettingsModal({ isOpen, onClose }) {
  const {
    authToken,
    customGeminiKey,
    customGeminiModel,
    saveCustomGeminiSettings,
    clearCustomGeminiSettings
  } = useAuth();

  const [apiKeyInput, setApiKeyInput] = useState(customGeminiKey || '');
  const [modelInput, setModelInput] = useState(customGeminiModel || 'gemini-2.5-flash');
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null); // { ok, message, testedKey, testedModel }

  useEffect(() => {
    if (!isOpen) return;
    setApiKeyInput(customGeminiKey || '');
    setModelInput(customGeminiModel || 'gemini-2.5-flash');
    setTestResult(null);
    setShowKey(false);
  }, [isOpen, customGeminiKey, customGeminiModel]);

  if (!isOpen) return null;

  const trimmedKey = apiKeyInput.trim();
  const isVerifiedForCurrentInput = Boolean(
    testResult?.ok &&
      testResult.testedKey === trimmedKey &&
      testResult.testedModel === modelInput
  );

  async function handleTestConnection() {
    if (!trimmedKey) {
      setTestResult({ ok: false, message: 'Enter a Gemini API key first.' });
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/settings/test-gemini', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({ apiKey: trimmedKey, model: modelInput })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setTestResult({
          ok: false,
          message: data.error || 'Connection test failed.'
        });
      } else {
        setTestResult({
          ok: true,
          message: data.message || 'Connection verified!',
          testedKey: trimmedKey,
          testedModel: modelInput
        });
      }
    } catch {
      setTestResult({ ok: false, message: 'Could not reach BriefReady server.' });
    } finally {
      setTesting(false);
    }
  }

  function handleSave(e) {
    e.preventDefault();
    if (!isVerifiedForCurrentInput) return;
    saveCustomGeminiSettings({ apiKey: trimmedKey, model: modelInput });
    onClose();
  }

  function handleReset() {
    clearCustomGeminiSettings();
    setApiKeyInput('');
    setModelInput('gemini-2.5-flash');
    setTestResult({ ok: true, message: 'Reverted to server default API configuration.', testedKey: '', testedModel: '' });
  }

  return (
    <div className="br-modal-backdrop" role="dialog" aria-modal="true" aria-label="API Settings">
      <div className="br-modal br-wizard-modal">
        <div className="br-card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <KeyRound size={16} />
            <strong>API Settings</strong>
          </div>
          <button type="button" className="br-btn br-btn-sm" onClick={onClose} aria-label="Close settings">
            <X size={14} />
          </button>
        </div>

        <form className="br-card-body br-wizard-body" onSubmit={handleSave}>
          <div className="br-card-header-row">
            <span className="br-mono-tag">ACTIVE PROVIDER</span>
            {customGeminiKey ? (
              <span className="br-badge br-badge-confirmed">
                Custom Key (••••{customGeminiKey.slice(-4)}) · {customGeminiModel}
              </span>
            ) : (
              <span className="br-badge br-badge-user">Server Default</span>
            )}
          </div>

          <p className="br-muted-note">
            Insert your own Gemini API key if the default quota runs out. You must test the
            connection before saving.
          </p>

          <div>
            <label className="br-field-label" htmlFor="settings-gemini-key">
              Gemini API Key
            </label>
            <div style={{ display: 'flex', gap: '0.45rem', marginTop: '0.3rem' }}>
              <input
                id="settings-gemini-key"
                type={showKey ? 'text' : 'password'}
                className="br-input"
                placeholder="AIza..."
                value={apiKeyInput}
                onChange={(e) => {
                  setApiKeyInput(e.target.value);
                  setTestResult(null);
                }}
                autoComplete="off"
              />
              <button
                type="button"
                className="br-btn br-btn-sm"
                onClick={() => setShowKey((s) => !s)}
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
              >
                {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </div>

          <div>
            <label className="br-field-label" htmlFor="settings-gemini-model">
              Gemini Model
            </label>
            <select
              id="settings-gemini-model"
              className="br-input br-select"
              style={{ marginTop: '0.3rem' }}
              value={modelInput}
              onChange={(e) => {
                setModelInput(e.target.value);
                setTestResult(null);
              }}
            >
              {MODEL_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {testResult && (
            <div
              className={`br-banner ${testResult.ok ? 'br-banner-green' : 'br-banner-error'}`}
              role="status"
              style={{ marginBottom: 0 }}
            >
              {testResult.ok ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
              <span>{testResult.message}</span>
            </div>
          )}

          <div className="br-wizard-actions" style={{ flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: '0.45rem' }}>
              <button
                type="button"
                className="br-btn br-btn-sm"
                onClick={handleTestConnection}
                disabled={testing || !trimmedKey}
              >
                <Zap size={14} /> {testing ? 'Testing…' : 'Test Connection'}
              </button>
              {customGeminiKey && (
                <button type="button" className="br-btn br-btn-sm" onClick={handleReset}>
                  <RotateCcw size={14} /> Reset Default
                </button>
              )}
            </div>

            <button
              type="submit"
              className="br-btn br-btn-primary br-btn-sm"
              disabled={!isVerifiedForCurrentInput}
              title={
                isVerifiedForCurrentInput
                  ? 'Save verified key'
                  : 'Test connection first to validate your key'
              }
            >
              Save &amp; Use Key
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
