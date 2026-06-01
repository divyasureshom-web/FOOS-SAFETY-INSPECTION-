/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { InspectionReport } from '../types';

/**
 * Clean file path friendly location
 */
function getFriendlyName(report: InspectionReport): string {
  const site = report.location || 'Food_Safety_Inspection';
  const cleanSite = site.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, '');
  const cleanDate = (report.date || '').replace(/-/g, '');
  return `FS_Inspection_${cleanSite || 'Report'}${cleanDate ? '_' + cleanDate : ''}.html`;
}

/**
 * Render the full standalone inspection report HTML matching the beautiful v14 template!
 */
export function exportReportToHTML(report: InspectionReport): void {
  const filename = getFriendlyName(report);
  const jsonPayload = JSON.stringify({
    state: {
      location: report.location,
      date: report.date,
      inspectionTime: report.inspectionTime,
      inspector: report.inspector,
      attendee: report.attendee,
      closingMeeting: report.closingMeeting,
      sections: report.sections
    },
    sigState: report.sigState,
    savedAt: new Date().toISOString()
  });

  // Calculate issue counts for summary
  let totalIssues = 0;
  let openIssues = 0;
  let partialIssues = 0;
  let closedIssues = 0;
  let caLogged = 0;

  report.sections.forEach((sec) => {
    sec.issues.forEach((iss) => {
      totalIssues++;
      if (iss.status === 'open') openIssues++;
      else if (iss.status === 'partial') partialIssues++;
      else if (iss.status === 'closed') closedIssues++;

      if (iss.correctiveAction.text.trim() || iss.correctiveAction.photos.length > 0) {
        caLogged++;
      }
    });
  });

  const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${report.name || 'Food Safety Inspection Report'}</title>
  <style>
    body { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; background: #f8fafc; color: #1e293b; margin: 0; padding: 2rem 1.5rem; line-on: 1.5; }
    .wrap { max-width: 900px; margin: 0 auto; background: white; border: 1px solid #e2e8f0; border-radius: 16px; padding: 2.5rem; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.05); }
    
    h1 { font-size: 1.75rem; font-weight: 800; color: #0f172a; margin: 0 0 0.5rem 0; letter-spacing: -0.025em; }
    .subtitle { color: #64748b; font-size: 0.875rem; margin-bottom: 2rem; font-weight: 500; }
    
    /* Summary stats */
    .summary-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 1rem; margin-bottom: 2rem; }
    .stat-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 1rem; text-align: center; }
    .stat-num { font-size: 2rem; font-weight: 700; color: #0f172a; line-height: 1; }
    .stat-lbl { font-size: 0.75rem; text-transform: uppercase; font-weight: 700; color: #64748b; margin-top: 0.35rem; tracking: 0.05em; }
    
    /* Cover fields */
    .cover { display: grid; grid-template-columns: repeat(2, 1fr); gap: 1.25rem; margin-bottom: 2.5rem; padding-bottom: 1.5rem; border-b: 1px solid #e2e8f0; }
    @media(max-width: 600px) { .cover { grid-template-columns: 1fr; } }
    .field-group { display: flex; flex-direction: column; gap: 0.25rem; }
    .label { font-size: 0.75rem; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em; }
    .val { font-size: 0.925rem; color: #334155; font-weight: 600; padding: 0.5rem 0.75rem; background: #f1f5f9; border-radius: 8px; }
    
    /* Sections & Issues */
    .section-card { margin-bottom: 2rem; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; }
    .section-head { background: #f8fafc; padding: 1rem 1.25rem; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center; }
    .section-title { font-size: 1.1rem; font-weight: 700; color: #0f172a; }
    
    .issue-card { margin: 1.25rem; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden; background: white; }
    .issue-head { background: #f8fafc; padding: 0.75rem 1rem; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center; }
    .issue-title { font-size: 0.85rem; font-weight: 700; text-transform: uppercase; color: #64748b; letter-spacing: 0.05em; display: flex; align-items: center; gap: 0.5rem; }
    .status-badge { font-size: 0.75rem; font-weight: 700; padding: 0.25rem 0.75rem; rounded-color: white; border-radius: 20px; text-transform: uppercase; }
    .status-open { background: #fef2f2; color: #991b1b; border: 1px solid #fee2e2; }
    .status-partial { background: #fffbeb; color: #92400e; border: 1px solid #fef3c7; }
    .status-closed { background: #f0fdf4; color: #166534; border: 1px solid #dcfce7; }
    
    .issue-body { padding: 1.25rem; }
    .col-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 1rem; }
    @media(max-width: 600px) { .col-grid { grid-template-columns: 1fr; } }
    .col-title { font-size: 0.75rem; font-weight: 750; color: #64748b; text-transform: uppercase; margin-bottom: 0.35rem; }
    .text-box { background: #fafafa; border: 1px solid #e2e8f0; padding: 0.75rem; border-radius: 8px; font-size: 0.875rem; min-height: 48px; color: #334155; }
    
    /* Remediation log */
    .remediation-box { background: #f0fdf4; border: 1px solid #bbfcbf; border-radius: 10px; padding: 1rem; margin-top: 1rem; }
    .remedy-title { font-size: 0.75rem; font-weight: 700; color: #166534; text-transform: uppercase; margin-bottom: 0.5rem; display: flex; align-items: center; gap: 0.25rem; }
    
    /* Photo grids */
    .photo-grid { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 0.75rem; }
    .photo-wrap { border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden; background: #0f171c; display: flex; items-center: center; justify-content: center; }
    .photo-wrap img { max-height: 160px; max-width: 200px; object-fit: contain; }
    .psz-s img { max-height: 120px; max-width: 150px; }
    .psz-m img { max-height: 180px; max-width: 240px; }
    .psz-l img { max-height: 240px; max-width: 320px; }
    .psz-xl img { max-height: none; max-width: 100%; width: 100%; }
    
    /* Signatures layout */
    .sig-section { background: white; border: 1px solid #e2e8f0; border-radius: 12px; padding: 1.5rem; margin-top: 2.5rem; }
    .sig-title { font-size: 1.1rem; font-weight: 800; color: #0f172a; margin-bottom: 0.25rem; }
    .sig-sub { font-size: 0.8rem; color: #64748b; margin-bottom: 1.5rem; font-weight: 500; }
    .sig-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 2rem; }
    @media(max-width: 650px) { .sig-grid { grid-template-columns: 1fr; } }
    .sig-block { display: flex; flex-direction: column; gap: 0.75rem; }
    .sig-block-header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #f1f5f9; padding-bottom: 0.5rem; }
    .sig-role { font-size: 0.8rem; font-weight: 700; color: #0f172a; text-transform: uppercase; }
    .sig-badge { font-size: 0.65rem; font-weight: 700; padding: 0.15rem 0.5rem; rounded-color: #cbd5e1; border-radius: 4px; }
    .badge-pic { bg-color: #fef3c7; color: #b45309; background: #fef3c7; }
    .badge-fss { bg-color: #dbeafe; color: #1d4ed8; background: #dbeafe; }
    
    .sig-rendered { border: 1px solid #e2e8f0; border-radius: 8px; width: 100%; height: 100px; display: flex; items-center: center; justify-content: center; background: #fafafa; overflow: hidden; }
    .sig-rendered img { max-height: 90px; max-width: 90%; }
    .sig-rendered span { font-size: 0.875rem; font-style: italic; color: #94a3b8; }
    .sig-typed-font { font-family: 'Brush Script MT', 'Segoe Print', cursive; font-size: 2.25rem; color: #1e293b; padding: 0 1rem; }
    
    .sig-meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; }
    
    /* Print optimizations */
    @media print {
      body { background: white; padding: 0; font-size: 12px; }
      .wrap { border: none; box-shadow: none; padding: 0; max-width: 100%; }
      .stat-card { border: 1px solid #cbd5e1; }
      .val { background: #f8fafc; }
      .remediation-box { background: #f0fdf4 !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      .photo-wrap { background: white; border: 1px solid #e2e8f0; page-break-inside: avoid; }
      .issue-card { page-break-inside: avoid; }
      .sig-section { page-break-inside: avoid; }
    }
  </style>

  <!-- Preload original v14 JSON state in block -->
  <script type="application/json" id="__pd">${jsonPayload}</script>
</head>
<body>
  <div class="wrap">
    <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 1.5rem; border-bottom: 2px solid #0f172a; padding-bottom: 1rem;">
      <div>
        <h1>Food Safety Inspection Report</h1>
        <div class="subtitle">Digital Verification & Remediation Log</div>
      </div>
      <div style="font-size: 0.75rem; text-align: right; color: #64748b; font-weight: 600;">
        MASTER TEMPLATE v14<br>
        Date Generated: ${new Date().toLocaleDateString()}
      </div>
    </div>

    <!-- Summary Stats -->
    <div class="summary-grid">
      <div class="stat-card">
        <div class="stat-num">${totalIssues}</div>
        <div class="stat-lbl">Total Issues</div>
      </div>
      <div class="stat-card">
        <div class="stat-num" style="color: #ef4444;">${openIssues}</div>
        <div class="stat-lbl">Open</div>
      </div>
      <div class="stat-card">
        <div class="stat-num" style="color: #f59e0b;">${partialIssues}</div>
        <div class="stat-lbl">In Progress</div>
      </div>
      <div class="stat-card">
        <div class="stat-num" style="color: #10b981;">${closedIssues}</div>
        <div class="stat-lbl">Closed</div>
      </div>
      <div class="stat-card">
        <div class="stat-num" style="color: #06b6d4;">${caLogged}</div>
        <div class="stat-lbl">Remediated</div>
      </div>
    </div>

    <!-- Cover metadata -->
    <div class="cover">
      <div class="field-group">
        <span class="label">Location / Site</span>
        <span class="val">${report.location || '—'}</span>
      </div>
      <div class="field-group">
        <span class="label">Inspection Date</span>
        <span class="val">${report.date || '—'} ${report.inspectionTime ? '@ ' + report.inspectionTime : ''}</span>
      </div>
      <div class="field-group">
        <span class="label">Inspector Name</span>
        <span class="val">${report.inspector || '—'}</span>
      </div>
      <div class="field-group">
        <span class="label">Attendee</span>
        <span class="val">${report.attendee || '—'}</span>
      </div>
      <div class="field-group" style="grid-column: 1 / -1;">
        <span class="label">Closing Meeting Attendees</span>
        <span class="val">${report.closingMeeting || '—'}</span>
      </div>
    </div>

    <!-- Sections and issues -->
    ${report.sections.map((sec, sIdx) => `
      <div class="section-card">
        <div class="section-head">
          <span class="section-title">${sec.name || `Section ${sIdx + 1}`}</span>
          <span class="label" style="font-size: 0.70rem; background: #e2e8f0; color: #475569; padding: 0.15rem 0.5rem; border-radius: 4px;">
            ${sec.issues.length} ${sec.issues.length === 1 ? 'record' : 'records'}
          </span>
        </div>
        
        <div>
          ${sec.issues.map((iss, iIdx) => {
            const hasCA = iss.correctiveAction.text.trim() || iss.correctiveAction.photos.length > 0;
            return `
              <div class="issue-card">
                <div class="issue-head">
                  <span class="issue-title">
                    <span style="display:inline-block; width: 8px; height: 8px; border-radius:50%; background: ${
                      iss.status === 'open' ? '#ef4444' : iss.status === 'partial' ? '#f59e0b' : '#10b981'
                    }"></span>
                    Issue #${iIdx + 1}
                  </span>
                  
                  <span class="status-badge ${
                    iss.status === 'open' ? 'status-open' : iss.status === 'partial' ? 'status-partial' : 'status-closed'
                  }">
                    ${iss.status}
                  </span>
                </div>
                
                <div class="issue-body">
                  <div class="col-grid">
                    <div>
                      <div class="col-title">Finding / Observation</div>
                      <div class="text-box">${iss.finding || '<span style="color:#94a3b8;">— No observation recorded —</span>'}</div>
                    </div>
                    <div>
                      <div class="col-title">Suggested Action / Remedy</div>
                      <div class="text-box">${iss.suggestedAction || '<span style="color:#94a3b8;">— No suggested action —</span>'}</div>
                    </div>
                  </div>

                  <!-- Issue photos -->
                  ${iss.photos.length > 0 ? `
                    <div class="col-title" style="margin-top: 1rem;">Observation Photos</div>
                    <div class="photo-grid">
                      ${iss.photos.map((p) => `
                        <div class="photo-wrap psz-${p.size.toLowerCase()}">
                          <img src="${p.data}" alt="Evidence" />
                        </div>
                      `).join('')}
                    </div>
                  ` : ''}

                  <!-- Remediation block -->
                  ${hasCA ? `
                    <div class="remediation-box">
                      <div class="remedy-title">
                        ✅ Corrective Action & Remediation
                      </div>
                      <div class="text-box" style="background: white; border: 1px solid #bbfcbf;">
                        ${iss.correctiveAction.text || '<span style="color:#94a3b8;">Action acknowledged; awaiting details</span>'}
                      </div>
                      
                      <div style="display: flex; gap: 1.5rem; font-size: 0.75rem; font-weight: 600; color: #166534; margin-top: 0.75rem;">
                        <span>Responsible: ${iss.correctiveAction.responsiblePerson || 'PIC / Manager'}</span>
                        ${iss.correctiveAction.timestamp ? `<span>Lodged: ${new Date(iss.correctiveAction.timestamp).toLocaleString()}</span>` : ''}
                      </div>

                      <!-- CA Photos -->
                      ${iss.correctiveAction.photos.length > 0 ? `
                        <div class="col-title" style="margin-top: 1rem; color: #166534;">Corrective Action Photos</div>
                        <div class="photo-grid">
                          ${iss.correctiveAction.photos.map((p) => `
                            <div class="photo-wrap psz-${p.size.toLowerCase()}" style="border-color: #a7f3d0;">
                              <img src="${p.data}" alt="CA Evidence" />
                            </div>
                          `).join('')}
                        </div>
                      ` : ''}
                    </div>
                  ` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `).join('')}

    <!-- Signatures -->
    <div class="sig-section">
      <div class="sig-title">Report Sign-Off & Verification</div>
      <div class="sig-sub">PIC acknowledges finding audits · FSS validates compliance levels</div>
      
      <div class="sig-grid">
        <!-- PIC -->
        <div class="sig-block">
          <div class="sig-block-header">
            <span class="sig-role">Acknowledged By</span>
            <span class="sig-badge badge-pic">PIC</span>
          </div>
          
          <div class="sig-rendered">
            ${report.sigState.pic.signatureData ? (
              report.sigState.pic.type === 'typed' ? (
                `<span class="sig-typed-font">${report.sigState.pic.signatureData}</span>`
              ) : (
                `<img src="${report.sigState.pic.signatureData}" alt="PIC Signature" />`
              )
            ) : (
              '<span>Pending Acknowledgment</span>'
            )}
          </div>
          
          <div class="sig-meta-grid">
            <div class="field-group">
              <span class="label">Printed Name</span>
              <span class="val" style="padding: 0.35rem 0.6rem; font-size: 0.8rem;">${report.sigState.pic.name || '—'}</span>
            </div>
            <div class="field-group">
              <span class="label">Sign Date</span>
              <span class="val" style="padding: 0.35rem 0.6rem; font-size: 0.8rem;">${report.sigState.pic.date || '—'}</span>
            </div>
          </div>
        </div>

        <!-- Verifier -->
        <div class="sig-block">
          <div class="sig-block-header">
            <div class="sig-role" style="display: flex; gap: 0.5rem; align-items: center;">
              <span>Verified By</span>
              <span style="font-size: 0.70rem; color: #64748b; font-weight: 500;">Role: ${report.sigState.verifier.role || 'FSS'}</span>
            </div>
            <span class="sig-badge badge-fss">${report.sigState.verifier.role || 'FSS'}</span>
          </div>
          
          <div class="sig-rendered">
            ${report.sigState.verifier.signatureData ? (
              report.sigState.verifier.type === 'typed' ? (
                `<span class="sig-typed-font">${report.sigState.verifier.signatureData}</span>`
              ) : (
                `<img src="${report.sigState.verifier.signatureData}" alt="Verifier Signature" />`
              )
            ) : (
              '<span>Pending Verification</span>'
            )}
          </div>
          
          <div class="sig-meta-grid">
            <div class="field-group">
              <span class="label">Printed Name</span>
              <span class="val" style="padding: 0.35rem 0.6rem; font-size: 0.8rem;">${report.sigState.verifier.name || '—'}</span>
            </div>
            <div class="field-group">
              <span class="label">Sign Date</span>
              <span class="val" style="padding: 0.35rem 0.6rem; font-size: 0.8rem;">${report.sigState.verifier.date || '—'}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([htmlContent], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  
  // Safe timeout to clean up URL
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 100);
}
