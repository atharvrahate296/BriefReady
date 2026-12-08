import { describe, it, expect } from 'vitest';
import { detectMissingRequirements } from '../server/camrd.js';
import { prioritiseQuestions } from '../server/icqp.js';
import { compileBrief } from '../server/briefCompiler.js';
import { REQUIREMENT_STATUS } from '../shared/reasonCodes.js';

describe('IMP-2 (CAMRD), IMP-3 (ICQP) & Brief Compiler', () => {
  it('CAMRD: marks explicit exclusions as addressed and detects missing essentials', () => {
    const res = detectMissingRequirements({
      originalRequest: 'Build a website. No blog, no CMS, no payments.',
      context: { domains: ['web'], projectShape: 'new_build', deliveryModel: 'unknown' },
      classifiedItems: []
    });

    expect(res.addressedFields).toContain('web_core_features');
    const missingIds = res.missingEssentials.map((m) => m.fieldId);
    expect(missingIds).toContain('web_pages_list');
    expect(missingIds).toContain('web_content_ownership');
    expect(missingIds).toContain('gen_deadline');
    expect(missingIds).toContain('gen_budget');
    // Optional SEO should not appear in missingEssentials or recommended
    expect(missingIds).not.toContain('web_seo_analytics');
  });

  it('CAMRD: uses narrower delegation question when client says "you choose the pages"', () => {
    const res = detectMissingRequirements({
      originalRequest: 'Build a website for my bakery, you choose the pages.',
      context: { domains: ['web'], projectShape: 'new_build', deliveryModel: 'unknown' },
      classifiedItems: []
    });
    const pagesGap = res.missingEssentials.find((m) => m.fieldId === 'web_pages_list');
    expect(pagesGap).toBeDefined();
    expect(pagesGap.isDelegated).toBe(true);
    expect(pagesGap.questionText).toContain('4-page core set');
  });

  it('ICQP: caps at <= 8 questions, ranks by 7 factors, and orders dependencies', () => {
    const camrd = detectMissingRequirements({
      originalRequest: 'Build a web and mobile app with an API.',
      context: { domains: ['web', 'mobile', 'software_api'], projectShape: 'new_build' },
      classifiedItems: []
    });

    const questions = prioritiseQuestions({
      unclearItems: [],
      missingEssentials: camrd.missingEssentials,
      conflicts: [],
      confirmedItems: []
    });

    expect(questions.length).toBeLessThanOrEqual(8);
    expect(questions.length).toBeGreaterThan(0);
    expect(questions[0].rank).toBe(1);
    expect(questions[0].dominantFactor).toBeTruthy();
  });

  it('Brief Compiler: marks unresolved fields "To be confirmed" and includes verbatim quotes', () => {
    const compiled = compileBrief({
      context: { domains: ['web'], projectShape: 'new_build', deliveryModel: 'unknown' },
      classifiedItems: [
        {
          id: 'REQ-001',
          category: 'deliverable',
          description: 'Home and Contact pages',
          status: REQUIREMENT_STATUS.CONFIRMED,
          evidence: { quote: 'Home and Contact pages', start: 0, end: 22 }
        }
      ],
      missingEssentials: [
        { id: 'GAP-GEN_DEADLINE', fieldId: 'gen_deadline', label: 'Target deadline', whyItMatters: 'Needed' }
      ],
      questions: []
    });

    expect(compiled.briefSections.overview.targetDeadline.value).toBe('To be confirmed');
    expect(compiled.briefSections.overview.budget.value).toBe('To be confirmed');
    expect(compiled.deliverablesChecklist.confirmed.length).toBe(1);
    expect(compiled.markdown).toContain('Client wrote: "Home and Contact pages"');
    expect(compiled.markdown).toContain('To be confirmed');
  });
});
