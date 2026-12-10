import React, { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  CircleDashed,
  UserCheck,
  Sparkles,
  ShieldCheck,
  Layers,
  ListChecks
} from 'lucide-react';

// `three` is heavy, so the WebGL scene loads after the hero copy paints.
const HeroScene3D = lazy(() => import('../components/HeroScene3D.jsx'));

export default function HomePage() {
  return (
    <div className="br-page br-page-airy">
      {/* HERO */}
      <section className="br-hero">
        <div className="br-hero-grid">
          <div className="br-hero-copy">
            <div className="br-eyebrow">
              <ShieldCheck size={14} /> EVIDENCE-GROUNDED AI
            </div>
            <h1 className="br-hero-title">
              The brief that <span className="br-highlight-lime">shows its receipts.</span>
            </h1>
            <p className="br-hero-lead">
              Paste one client message. Get an editable brief, checklist, and &le; 8 ranked
              questions—backed by verbatim quotes.
            </p>

            <div className="br-hero-ctas">
              <Link to="/workspace" className="br-btn br-btn-primary br-btn-lg">
                Open Workspace <ArrowRight size={16} />
              </Link>
              <Link to="/workspace?example=1" className="br-btn br-btn-lg">
                <Sparkles size={16} /> Try Example
              </Link>
            </div>

            <div className="br-hero-stats">
              <div className="br-stat-box">
                <span className="br-stat-num">L0–L3</span>
                <span className="br-stat-label">Evidence Gates</span>
              </div>
              <div className="br-stat-box">
                <span className="br-stat-num">6</span>
                <span className="br-stat-label">Hard Invariants</span>
              </div>
              <div className="br-stat-box">
                <span className="br-stat-num">&le; 8</span>
                <span className="br-stat-label">Client Questions</span>
              </div>
              <div className="br-stat-box">
                <span className="br-stat-num">0</span>
                <span className="br-stat-label">Invented Scope</span>
              </div>
            </div>
          </div>

          <div className="br-hero-visual">
            <Suspense
              fallback={
                <div className="br-hero-3d-shell" aria-hidden="true">
                  <div className="br-hero-3d-topbar">
                    <span className="br-mono-tag">INTERACTIVE 3D · LOADING SCENE</span>
                    <span className="br-hero-3d-dot" />
                  </div>
                  <div className="br-hero-3d-canvas" />
                </div>
              }
            >
              <HeroScene3D />
            </Suspense>
          </div>
        </div>
      </section>

      {/* BEFORE VS AFTER */}
      <section className="br-section">
        <div className="br-section-header">
          <span className="br-mono-tag">WHY BRIEFREADY</span>
          <h2 className="br-section-title">No silent assumptions.</h2>
        </div>

        <div className="br-compare-grid">
          <div className="br-card br-compare-card">
            <div className="br-card-header-row">
              <span className="br-mono-tag">CLIENT MESSAGE</span>
              <span className="br-badge br-badge-unclear">RAW INPUT</span>
            </div>
            <blockquote className="br-raw-quote">
              &ldquo;We need a <strong>modern</strong> site <strong>quickly</strong>: Home, Menu,
              Contact. <strong>No blog</strong>. Launch <strong>15 March if copy is ready</strong>.&rdquo;
            </blockquote>
            <p className="br-muted-note">
              Vague words, conditions, exclusions, and missing budget—all mixed together.
            </p>
          </div>

          <div className="br-card br-compare-card br-compare-highlight">
            <div className="br-card-header-row">
              <span className="br-mono-tag">BRIEFREADY</span>
              <span className="br-badge br-badge-confirmed">AUDITABLE OUTPUT</span>
            </div>
            <ul className="br-receipt-list">
              <li>
                <span className="br-badge br-badge-confirmed">
                  <CheckCircle2 size={12} /> Confirmed
                </span>
                <span>Home, Menu &amp; Contact pages (verbatim quote)</span>
              </li>
              <li>
                <span className="br-badge br-badge-confirmed">
                  <CheckCircle2 size={12} /> Excluded
                </span>
                <span>No blog (verified out of scope)</span>
              </li>
              <li>
                <span className="br-badge br-badge-unclear">
                  <HelpCircle size={12} /> Unclear
                </span>
                <span>&ldquo;Modern&rdquo;, &ldquo;quickly&rdquo;, conditional 15 March</span>
              </li>
              <li>
                <span className="br-badge br-badge-missing">
                  <CircleDashed size={12} /> Missing
                </span>
                <span>Budget &amp; Definition of Done &rarr; To be confirmed</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* FOUR STATES */}
      <section className="br-section">
        <div className="br-section-header">
          <span className="br-mono-tag">FOUR STATES</span>
          <h2 className="br-section-title">Every line knows its source.</h2>
        </div>

        <div className="br-four-grid">
          <article className="br-card br-state-card">
            <span className="br-badge br-badge-confirmed">
              <CheckCircle2 size={13} /> Confirmed
            </span>
            <h3>Verified Quote</h3>
            <p>Explicitly stated and passed all L0–L3 checks.</p>
          </article>

          <article className="br-card br-state-card">
            <span className="br-badge br-badge-unclear">
              <HelpCircle size={13} /> Unclear
            </span>
            <h3>Needs Clarity</h3>
            <p>Vague, conditional, optional, or unverified.</p>
          </article>

          <article className="br-card br-state-card">
            <span className="br-badge br-badge-missing">
              <CircleDashed size={13} /> Missing
            </span>
            <h3>Not Stated</h3>
            <p>Essential domain decision absent from request.</p>
          </article>

          <article className="br-card br-state-card">
            <span className="br-badge br-badge-user">
              <UserCheck size={13} /> User-confirmed
            </span>
            <h3>Your Decision</h3>
            <p>Logged by you in the Assumption Ledger.</p>
          </article>
        </div>
      </section>

      {/* CORE ENGINES */}
      <section className="br-section">
        <div className="br-section-header">
          <span className="br-mono-tag">CORE ENGINES</span>
          <h2 className="br-section-title">Deterministic by design.</h2>
        </div>

        <div className="br-three-grid">
          <div className="br-card br-engine-card">
            <div className="br-engine-tag">IMP-1 · EGRV</div>
            <h3>
              <ShieldCheck size={18} /> Evidence Verification
            </h3>
            <p>4-layer span, polarity, entailment, and grounding gates.</p>
            <Link to="/how-it-works" className="br-inline-link">
              Details <ArrowRight size={14} />
            </Link>
          </div>

          <div className="br-card br-engine-card">
            <div className="br-engine-tag">IMP-2 · CAMRD</div>
            <h3>
              <Layers size={18} /> Gap Detection
            </h3>
            <p>Domain checklists across 6 project types, respecting exclusions.</p>
            <Link to="/how-it-works" className="br-inline-link">
              Details <ArrowRight size={14} />
            </Link>
          </div>

          <div className="br-card br-engine-card">
            <div className="br-engine-tag">IMP-3 · ICQP</div>
            <h3>
              <ListChecks size={18} /> Question Ranking
            </h3>
            <p>7-factor weighted scoring, deduplicated and capped at 8.</p>
            <Link to="/how-it-works" className="br-inline-link">
              Details <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="br-section">
        <div className="br-cta-banner">
          <div>
            <h2>Audit your next client request.</h2>
            <p>Highlight verbatim receipts and export a clean Markdown brief.</p>
          </div>
          <div className="br-cta-actions">
            <Link to="/workspace" className="br-btn br-btn-primary br-btn-lg">
              Launch Analyzer <ArrowRight size={16} />
            </Link>
            <Link to="/register" className="br-btn br-btn-lg">
              Create Account
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
