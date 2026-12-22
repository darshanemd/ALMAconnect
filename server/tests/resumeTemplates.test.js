import { describe, it, expect } from 'vitest';
import {
  RESUME_TEMPLATES,
  getResumePrintCss,
  escapeHtml
} from '../../src/utils/resumeTemplates.js';

describe('Resume Print Templates', () => {
  it('generates distinct CSS for classic, modern, and minimal templates', () => {
    const classicCss = getResumePrintCss('classic');
    const modernCss = getResumePrintCss('modern');
    const minimalCss = getResumePrintCss('minimal');

    expect(classicCss).not.toEqual(modernCss);
    expect(classicCss).not.toEqual(minimalCss);
    expect(modernCss).not.toEqual(minimalCss);

    // Classic: centered header with single solid underline and uppercase section titles
    expect(classicCss).toContain('border-bottom: 1.5px solid #111827');
    expect(classicCss).toContain('text-transform: uppercase');

    // Modern (Executive Clean): left-aligned header with left accent border and title-case headings
    expect(modernCss).toContain('text-align: left');
    expect(modernCss).toContain('border-left: 4px solid #4E715D');
    expect(modernCss).toContain('justify-content: flex-start');
    expect(modernCss).toContain('color: #365443');

    // Minimal (Tech Minimalist Serif Style): Georgia serif font and double-bordered header
    expect(minimalCss).toContain('Georgia');
    expect(minimalCss).toContain('border-bottom: 2px double #374151');
    expect(minimalCss).toContain('text-align: center');
  });

  it('falls back to classic template CSS for unknown template ids', () => {
    expect(getResumePrintCss('unknown-template')).toEqual(getResumePrintCss('classic'));
    expect(Object.keys(RESUME_TEMPLATES)).toEqual(['classic', 'modern', 'minimal']);
  });

  it('escapes HTML special characters in user text', () => {
    expect(escapeHtml('AI & ML <script>"test"</script>')).toBe(
      'AI &amp; ML &lt;script&gt;&quot;test&quot;&lt;/script&gt;'
    );
  });
});
