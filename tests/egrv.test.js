import { describe, it, expect } from 'vitest';
import {
  resolveSpanL0,
  checkPolarityL1,
  checkGroundingL3,
  detectAmbiguity,
  classifyCandidate
} from '../server/verification/egrv.js';
import { REQUIREMENT_STATUS, REASON_CODES } from '../shared/reasonCodes.js';

describe('IMP-1: Evidence-Grounded Requirement Verification (EGRV)', () => {
  const sampleText =
    'We need a Home page, Menu page, and Contact page. We do not need a blog. Launch by 15 March if content is ready.';

  it('L0: resolves exact offset, document-wide, and normalised curly quotes', () => {
    const exact = resolveSpanL0(sampleText, 'We do not need a blog.', 50, 72);
    expect(exact.verified).toBe(true);
    expect(exact.matchType).toBe('exact_offset');

    const docWide = resolveSpanL0(sampleText, 'Home page, Menu page, and Contact page', 0, 5);
    expect(docWide.verified).toBe(true);
    expect(docWide.matchType).toBe('exact_document');

    const curlyDoc = 'We need a \u201Cclean\u201D   website — built for us.';
    const norm = resolveSpanL0(curlyDoc, 'a "clean" website - built', 0, 0);
    expect(norm.verified).toBe(true);
    expect(norm.matchType).toBe('normalised');
  });

  it('L0: marks fabricated quotations as UNLOCATED', () => {
    const unloc = resolveSpanL0(sampleText, 'Client wants full e-commerce checkout with Stripe.', 0, 10);
    expect(unloc.verified).toBe(false);
    expect(unloc.matchType).toBe('unlocated');
  });

  it('L1: catches negation mismatch ("We do not need a blog" -> claim "Build a blog")', () => {
    const l1 = checkPolarityL1('We do not need a blog.', 'Build a blog section.', 'feature');
    expect(l1.passed).toBe(false);
    expect(l1.reasonCode).toBe(REASON_CODES.NEGATED_OR_QUALIFIED.code);
  });

  it('L1: allows confirmed exclusion when both quote and claim are negated', () => {
    const l1 = checkPolarityL1('We do not need a blog.', 'Exclude blog (not needed).', 'exclusion');
    expect(l1.passed).toBe(true);
    expect(l1.isExclusion).toBe(true);
  });

  it('L1: catches dropped condition ("if content is ready")', () => {
    const l1 = checkPolarityL1(
      'Launch by 15 March if content is ready.',
      'Launch by 15 March.',
      'date'
    );
    expect(l1.passed).toBe(false);
    expect(l1.reasonCode).toBe(REASON_CODES.NEGATED_OR_QUALIFIED.code);
  });

  it('L1: downgrades optional features ("ideally", "nice to have")', () => {
    const l1 = checkPolarityL1(
      'Ideally we would also have a dark mode toggle.',
      'Dark mode toggle.',
      'feature'
    );
    expect(l1.passed).toBe(false);
    expect(l1.reasonCode).toBe(REASON_CODES.OPTIONAL_FEATURE.code);
  });

  it('L3: catches ungrounded numbers, dates, and actors', () => {
    const l3Num = checkGroundingL3('We need a few pages.', 'Build 5 pages.');
    expect(l3Num.passed).toBe(false);
    expect(l3Num.reasonCode).toBe(REASON_CODES.MISSING_GROUNDING.code);

    const l3Actor = checkGroundingL3('Our designer will send the logo.', 'Client will send the logo.');
    expect(l3Actor.passed).toBe(true); // "our" -> synonym for client; wait let's check "developer"
    const l3Dev = checkGroundingL3('Our designer will send the logo.', 'Developer will send the logo.');
    expect(l3Dev.passed).toBe(false);
  });

  it('Invariant: Confirmed is impossible without passing all 4 gates and no ambiguity', () => {
    const l0Ok = resolveSpanL0(sampleText, 'We need a Home page, Menu page, and Contact page.', 0, 49);
    const l1Ok = checkPolarityL1(l0Ok.matchedQuote, 'Include Home, Menu, and Contact pages.', 'deliverable');
    const l3Ok = checkGroundingL3(l0Ok.matchedQuote, 'Include Home, Menu, and Contact pages.');

    const confirmed = classifyCandidate({
      candidate: { id: 'REQ-1', category: 'deliverable', description: 'Include Home, Menu, and Contact pages.' },
      l0: l0Ok,
      l1: l1Ok,
      l2Verdict: { verdict: 'entails', addedContent: [], reasoning: 'Exact match' },
      l3: l3Ok,
      ambiguities: [],
      degradedMode: false
    });
    expect(confirmed.status).toBe(REQUIREMENT_STATUS.CONFIRMED);

    // Partial L2 verdict must downgrade to Unclear
    const partial = classifyCandidate({
      candidate: { id: 'REQ-2', category: 'deliverable', description: 'Include Home, Menu, and Contact pages.' },
      l0: l0Ok,
      l1: l1Ok,
      l2Verdict: { verdict: 'entails', addedContent: ['responsive mobile layout'], reasoning: 'Added scope' },
      l3: l3Ok,
      ambiguities: [],
      degradedMode: false
    });
    expect(partial.status).toBe(REQUIREMENT_STATUS.UNCLEAR);

    // Ambiguous term must downgrade to Unclear
    const vague = detectAmbiguity('Build a modern website quickly.', 'Build a modern website quickly.');
    expect(vague.length).toBeGreaterThanOrEqual(2);
    const vagueResult = classifyCandidate({
      candidate: { id: 'REQ-3', category: 'quality', description: 'Build a modern website quickly.' },
      l0: { verified: true, matchedQuote: 'Build a modern website quickly.' },
      l1: { passed: true },
      l2Verdict: { verdict: 'entails', addedContent: [] },
      l3: { passed: true },
      ambiguities: vague,
      degradedMode: false
    });
    expect(vagueResult.status).toBe(REQUIREMENT_STATUS.UNCLEAR);
    expect(vagueResult.reasonCode).toBe(REASON_CODES.AMBIGUOUS_QUALIFIER.code);
  });
});
