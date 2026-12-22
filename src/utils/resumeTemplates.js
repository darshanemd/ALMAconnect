export const RESUME_TEMPLATES = {
  classic: {
    id: 'classic',
    label: 'Standard ATS (Single Column)',
    bodyFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    headerCss: `
      text-align: center;
      margin-bottom: 12px;
      border-bottom: 1.5px solid #111827;
      padding-bottom: 8px;
    `,
    nameCss: `
      font-size: 22px;
      font-weight: 800;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: #111827;
    `,
    contactRowCss: `
      justify-content: center;
      gap: 12px;
    `,
    sectionTitleCss: `
      font-size: 12px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      text-align: left;
      border-bottom: 1px solid #9ca3af;
      padding-bottom: 2px;
      margin-bottom: 6px;
      color: #111827;
    `
  },
  modern: {
    id: 'modern',
    label: 'Executive Clean (Left Accent)',
    bodyFont: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    headerCss: `
      text-align: left;
      margin-bottom: 14px;
      border-left: 4px solid #4E715D;
      border-bottom: none;
      padding: 2px 0 2px 14px;
    `,
    nameCss: `
      font-size: 23px;
      font-weight: 800;
      letter-spacing: -0.01em;
      text-transform: none;
      color: #111827;
    `,
    contactRowCss: `
      justify-content: flex-start;
      gap: 10px;
    `,
    sectionTitleCss: `
      font-size: 12.5px;
      font-weight: 700;
      text-transform: none;
      letter-spacing: 0.02em;
      text-align: left;
      border-bottom: 1.5px solid #CBE0D4;
      padding-bottom: 3px;
      margin-bottom: 6px;
      color: #365443;
    `
  },
  minimal: {
    id: 'minimal',
    label: 'Tech Minimalist (Serif Style)',
    bodyFont: 'Georgia, "Times New Roman", Times, serif',
    headerCss: `
      text-align: center;
      margin-bottom: 12px;
      border-bottom: 2px double #374151;
      padding-bottom: 10px;
    `,
    nameCss: `
      font-size: 22px;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: #111827;
    `,
    contactRowCss: `
      justify-content: center;
      gap: 12px;
    `,
    sectionTitleCss: `
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      text-align: center;
      border-bottom: 1px solid #4b5563;
      padding-bottom: 2px;
      margin-bottom: 6px;
      color: #1f2937;
    `
  }
};

/**
 * Escapes HTML special characters for safe interpolation in print HTML documents.
 */
export function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Returns the complete print CSS tailored to the selected resume template ID.
 */
export function getResumePrintCss(templateId = 'classic') {
  const tpl = RESUME_TEMPLATES[templateId] || RESUME_TEMPLATES.classic;
  return `
    @page {
      size: A4 portrait;
      margin: 12mm 15mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      font-family: ${tpl.bodyFont};
      color: #111827;
      background: #ffffff;
      line-height: 1.45;
      font-size: 11.5px;
    }
    a {
      color: #111827 !important;
      text-decoration: none !important;
      cursor: pointer !important;
    }
    a:hover {
      text-decoration: underline !important;
    }
    .header {
      ${tpl.headerCss}
    }
    .name {
      ${tpl.nameCss}
    }
    .contact-row {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      font-size: 11px;
      color: #374151;
      margin-top: 4px;
      ${tpl.contactRowCss}
    }
    .contact-link {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      color: #111827 !important;
      font-weight: 500;
    }
    .section {
      margin-top: 12px;
    }
    .section-title {
      ${tpl.sectionTitleCss}
    }
    .item {
      margin-bottom: 8px;
    }
    .item-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      font-size: 11.5px;
    }
    .item-title {
      font-weight: 700;
      color: #111827;
    }
    .item-sub {
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      color: #4b5563;
      font-style: italic;
      margin-top: 1px;
    }
    .item-date {
      font-style: normal;
      font-weight: 500;
      color: #374151;
    }
    ul {
      margin-top: 3px;
      padding-left: 16px;
    }
    li {
      margin-bottom: 2px;
      text-align: justify;
    }
    .proj-links {
      display: inline-flex;
      gap: 8px;
      font-size: 10px;
      font-weight: 600;
      margin-left: 6px;
    }
    .proj-link {
      color: #2563eb !important;
      text-decoration: underline !important;
    }
    svg {
      vertical-align: middle;
    }
  `;
}
