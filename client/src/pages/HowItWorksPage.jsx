import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Cpu, Layers, ListChecks, AlertTriangle } from 'lucide-react';

const EGRV_GATES = [
  { gate: 'Gate A', layer: 'Schema & Range', checks: 'Ajv validation, closed enums, valid UTF-16 offsets.', failure: 'UNLOCATED / Fallback' },
  { gate: 'Gate B', layer: 'L0 · Span', checks: 'Exact offset -> doc match -> normalized -> fuzzy (>= 0.90).', failure: 'UNLOCATED (quote hidden)' },
  { gate: 'Gate C', layer: 'L1 · Polarity', checks: 'Negation, conditions (if/unless), optionality, quantifiers.', failure: 'NEGATED_OR_QUALIFIED' },
  { gate: 'Gate D', layer: 'L2 · Entailment', checks: 'Blind Call 2 checks quote + claim only. Zero added scope.', failure: 'PARTIAL / UNSUPPORTED' },
  { gate: 'Gate E', layer: 'L3 · Grounding', checks: 'Numbers, dates, and actors must exist in the quote.', failure: 'MISSING_GROUNDING' },
  { gate: 'Gate F', layer: 'Ambiguity', checks: 'Flags vague terms ("modern", "quickly", "ASAP", "etc.").', failure: 'AMBIGUOUS_QUALIFIER' }
];

const ICQP_FACTORS = [
  { factor: 'Scope boundary', key: 'scope', weight: '1.4x' },
  { factor: 'Delivery dependency', key: 'deliveryDependency', weight: '1.3x' },
  { factor: 'Rework risk', key: 'reworkRisk', weight: '1.3x' },
  { factor: 'Acceptance criteria', key: 'acceptance', weight: '1.2x' },
  { factor: 'Timeline & deadline', key: 'deadline', weight: '1.2x' },
  { factor: 'Budget alignment', key: 'budget', weight: '1.1x' },
  { factor: 'Technical uncertainty', key: 'implementationUncertainty', weight: '1.0x' }
];

export default function HowItWorksPage() {
  return (
    <div className="br-page br-page-airy">
      <section className="br-page-hero">
        <span className="br-mono-tag">PIPELINE</span>
        <h1 className="br-page-title">How BriefReady Works</h1>
        <p className="br-page-lead">
          Models propose; deterministic code verifies, classifies, and compiles.
        </p>
      </section>

      <section className="br-section">
        <div className="br-section-header">
          <span className="br-mono-tag">15-STEP FLOW</span>
          <h2 className="br-section-title">3 Model Calls + Deterministic Core</h2>
        </div>

        <div className="br-pipeline-grid">
          <div className="br-card br-pipe-step">
            <div className="br-pipe-num">01</div>
            <h3>Input Guard</h3>
            <p>Validates length, rejects control chars, rate-limits, and freezes UTF-16 text.</p>
          </div>
          <div className="br-card br-pipe-step">
            <div className="br-pipe-num">02</div>
            <h3>Call 1 · Extract</h3>
            <p>Detects domains, project shape, and candidate requirements with offsets.</p>
          </div>
          <div className="br-card br-pipe-step">
            <div className="br-pipe-num">03</div>
            <h3>EGRV + Call 2</h3>
            <p>Runs L0/L1/L3 locally, then blind L2 entailment on located quotes.</p>
          </div>
          <div className="br-card br-pipe-step">
            <div className="br-pipe-num">04</div>
            <h3>Rule Table</h3>
            <p>Assigns Confirmed or Unclear, and flags conflicting quantities.</p>
          </div>
          <div className="br-card br-pipe-step">
            <div className="br-pipe-num">05</div>
            <h3>CAMRD + Call 3</h3>
            <p>Finds missing essential decisions and tailors follow-up questions.</p>
          </div>
          <div className="br-card br-pipe-step">
            <div className="br-pipe-num">06</div>
            <h3>ICQP &amp; Brief</h3>
            <p>Ranks &le; 8 questions and compiles brief with <code>To be confirmed</code>.</p>
          </div>
        </div>
      </section>

      <section className="br-section">
        <div className="br-section-header">
          <span className="br-mono-tag">IMP-1 · EGRV</span>
          <h2 className="br-section-title">
            <ShieldCheck size={20} /> Verification Gates
          </h2>
        </div>

        <div className="br-card br-table-wrap">
          <table className="br-table">
            <thead>
              <tr>
                <th>Gate</th>
                <th>Layer</th>
                <th>Checks</th>
                <th>On Failure</th>
              </tr>
            </thead>
            <tbody>
              {EGRV_GATES.map((row) => (
                <tr key={row.gate}>
                  <td><strong>{row.gate}</strong></td>
                  <td>{row.layer}</td>
                  <td>{row.checks}</td>
                  <td><code>{row.failure}</code></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="br-section">
        <div className="br-two-grid">
          <div className="br-card br-engine-card">
            <div className="br-engine-tag">IMP-2 · CAMRD (v1.0.0)</div>
            <h3>
              <Layers size={18} /> 6 Domain Checklists
            </h3>
            <ul className="br-clean-list">
              <li><strong>Essential:</strong> Enters Missing &amp; question ranking.</li>
              <li><strong>Recommended:</strong> Collapsed under &ldquo;Other considerations&rdquo;.</li>
              <li><strong>Optional:</strong> Suppressed to prevent noise.</li>
            </ul>
            <div className="br-pill-row">
              {['general', 'web', 'mobile', 'software_api', 'design', 'ai_ml'].map((d) => (
                <span key={d} className="br-pill">{d}</span>
              ))}
            </div>
          </div>

          <div className="br-card br-engine-card">
            <div className="br-engine-tag">IMP-3 · ICQP</div>
            <h3>
              <ListChecks size={18} /> 7-Factor Weights (Max 8)
            </h3>
            <ul className="br-weight-list">
              {ICQP_FACTORS.map((f) => (
                <li key={f.key}>
                  <span>{f.factor}</span>
                  <code>{f.weight}</code>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="br-section">
        <div className="br-card br-degraded-callout">
          <div className="br-card-header-row">
            <span className="br-badge br-badge-unclear">
              <AlertTriangle size={13} /> FALLBACK MODE
            </span>
            <Link to="/workspace" className="br-btn br-btn-primary br-btn-sm">
              Try Workspace <ArrowRight size={14} />
            </Link>
          </div>
          <h3>
            <Cpu size={18} /> Degraded Rules-Only Mode
          </h3>
          <p className="br-muted-note">
            No API key or provider timeout? Sentence heuristics + L0/L1/L3 + CAMRD + ICQP still
            run, conservatively marking items as Unclear.
          </p>
        </div>
      </section>
    </div>
  );
}
