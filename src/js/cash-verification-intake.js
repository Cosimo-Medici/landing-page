/* Acquisition cash verification request. No upload, storage, or network request.
 * Reuses the shared CosimoBuyerIntake contract (destination, campaign fields,
 * attribution block) from buyer-intake.js. The visitor's own email client sends the message. */
(function (root, factory) {
  const api = factory(root.CosimoBuyerIntake || (typeof require === 'function' ? require('./buyer-intake.js') : null));
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.CosimoCashVerificationIntake = api; api.bind(root.document); }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Intake) {
  'use strict';
  const FIELDS = ['name', 'email', 'firm', 'role', 'target', 'period', 'accounts', 'ledger', 'deadline'];
  const OPTIONAL = ['target'];
  const LABELS = {name: 'Name', email: 'Work email', firm: 'Firm', role: 'Role', target: 'Target company legal name',
    period: 'Twelve-month period', accounts: 'Number of bank accounts', ledger: 'General-ledger export available', deadline: 'Diligence deadline'};
  const TOOL = 'cash-verification', PAGE = '/financial-services/acquisition-cash-verification/';
  function text(value, key, max, optional) {
    const v = typeof value === 'string' ? value.trim() : '';
    if (!v && optional) return 'Not provided yet';
    if (!v || v.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)) throw Error('Provide a valid ' + LABELS[key].toLowerCase() + ' (up to ' + max + ' characters).');
    return v;
  }
  function prepare(input, attribution, now, random) {
    if (!input || Object.keys(input).some(k => !FIELDS.includes(k))) throw Error('Only request details are accepted. Files are not supported.');
    const d = Object.fromEntries(FIELDS.map(k => [k, text(input[k], k, Intake.LIMITS.short, OPTIONAL.includes(k))]));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) throw Error('Provide a valid work email address.');
    const date = new Date(now || Date.now());
    const stamp = date.toISOString().replace(/[-:]/g, '').slice(0, 15);
    const id = 'web-' + stamp + '-' + (Number.isInteger(random) ? random : Math.floor(Math.random() * 2176782336)).toString(36).padStart(6, '0').slice(-6);
    const utm = {};
    for (const k of Intake.UTM) if (attribution && attribution[k]) utm[k] = text(attribution[k], k, 150);
    return {details: d, utm, requestId: id, preparedAt: date.toISOString()};
  }
  // Same fixed "key: value" attribution block as buyer-intake.js, so CosimoBuyerIntake.parseAttribution reads it.
  function enquiry(p) {
    const d = p.details, s = Intake.SALES;
    const subject = 'Cash verification request: ' + d.firm + ' [' + TOOL + ' ' + p.requestId + ']';
    const body = ['Hello Cosimo team,', '', 'I would like to start an acquisition cash verification.', '', ...FIELDS.map(k => LABELS[k] + ': ' + d[k]), '',
      'No files are attached. I will share the seller’s records later in a private folder.', '',
      '--- Attribution (please keep) ---', 'request_id: ' + p.requestId, 'page: ' + PAGE, 'tool: ' + TOOL,
      ...Intake.UTM.map(k => k + ': ' + (p.utm[k] || 'none')), 'sales_owner: ' + s.owner, 'backup_owner: ' + s.backupOwner, 'prepared_at: ' + p.preparedAt].join('\n');
    return {to: s.destination, subject, body,
      mailto: 'mailto:' + s.destination + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body),
      gmail: 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(s.destination) + '&su=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body)};
  }
  function bind(doc) {
    const form = doc && doc.querySelector('#cv-form');
    if (!form) return;
    const result = doc.querySelector('#cv-result'), actions = doc.querySelector('#cv-actions');
    form.addEventListener('input', () => { actions.hidden = true; result.textContent = 'Request changed. Select Prepare the email again to update the message.'; });
    form.addEventListener('submit', event => {
      event.preventDefault();
      try {
        const mail = enquiry(prepare(Object.fromEntries(new FormData(form)), Intake.fromSearch(location.search), Date.now()));
        result.textContent = 'To: ' + mail.to + '\nSubject: ' + mail.subject + '\n\n' + mail.body;
        doc.querySelector('#cv-open-email').href = mail.mailto; doc.querySelector('#cv-open-gmail').href = mail.gmail; actions.hidden = false;
        location.href = mail.mailto;
      } catch (error) { actions.hidden = true; result.textContent = error.message; }
    });
  }
  return {FIELDS, prepare, enquiry, bind};
});
