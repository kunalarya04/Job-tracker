// ─────────────────────────────────────────────────────────────
//  app.js — Job Tracker
//
//  HOW THIS FILE IS ORGANISED:
//  1. Data — the jobs array + localStorage read/write
//  2. Render — drawing the table rows from data
//  3. Stats — updating the summary numbers at the top
//  4. Sorting & filtering — reordering / hiding rows
//  5. Modal — open, close, save a role
//  6. Inline edits — changes made directly in the table
//  7. Init — runs when the page loads
// ─────────────────────────────────────────────────────────────


// ─── 1. DATA ─────────────────────────────────────────────────

// Key used to store data in the browser's localStorage
const STORAGE_KEY = 'job-tracker-v1';

// Sample data pre-loaded so you have something to look at
// immediately. Delete these rows once you have real data.
const SAMPLE_DATA = [
  {
    id: 1,
    role: 'Digital BA – Searchandising Feature Team',
    company: 'Hermès',
    location: 'Paris',
    fit: 8.5,
    status: 'Applied',
    cv: 'BA CV',
    li: true,
    frRisk: 'no',
    followup: '2026-05-21',
    ref: 'Romain Paumelle, Ziad',
    url: '',
    cvLink: '',
    notes: 'Tailored CV + cover letter done. LinkedIn outreach sent to Romain. Key strengths: SAFe, Sitecore, EMEA delivery.',
    pinned: true
  },
  {
    id: 2,
    role: 'Business Analyst – Digital Commerce',
    company: 'Capgemini France',
    location: 'Paris',
    fit: 8.2,
    status: 'Applied',
    cv: 'BA CV',
    li: false,
    frRisk: 'yes',
    followup: '2026-05-18',
    ref: '',
    url: '',
    cvLink: '',
    notes: 'French client-facing risk. Strong fit otherwise.',
    pinned: false
  },
  {
    id: 3,
    role: 'Proxy PO',
    company: 'Amaris Consulting',
    location: 'Geneva',
    fit: 7.2,
    status: 'Applied',
    cv: 'PO CV',
    li: false,
    frRisk: 'no',
    followup: '2026-05-25',
    ref: '',
    url: '',
    cvLink: '',
    notes: 'English-first role. PO CV tailored.',
    pinned: false
  },
  {
    id: 4,
    role: 'Business Expert – Digital Commerce',
    company: 'METRO AG',
    location: 'Düsseldorf',
    fit: 7.4,
    status: 'Shortlisted',
    cv: 'BA CV',
    li: false,
    frRisk: 'no',
    followup: '',
    ref: '',
    url: '',
    cvLink: '',
    notes: 'Strong non-Hermès fit. German not required.',
    pinned: false
  }
];

// Load jobs from localStorage, or use sample data on first visit
function loadJobs() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    return JSON.parse(stored);
  }
  // First visit — seed with sample data and save it
  saveJobs(SAMPLE_DATA);
  return SAMPLE_DATA;
}

// Save the jobs array back to localStorage
function saveJobs(jobs) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(jobs));
}

// Our in-memory list of jobs (loaded once on page start)
let jobs = loadJobs();

// Next ID to assign when a new job is added
let nextId = jobs.length > 0 ? Math.max(...jobs.map(j => j.id)) + 1 : 1;

// Sorting state
let sortCol = 'fit';
let sortDir = -1; // -1 = descending, 1 = ascending

// Which job is being edited in the modal (null = adding new)
let editingId = null;


// ─── 2. RENDER ───────────────────────────────────────────────

// Called any time data or filters change — redraws the whole table
function renderTable() {
  const tbody = document.getElementById('tbl-body');
  const emptyState = document.getElementById('empty-state');
  const data = getFiltered();

  if (data.length === 0) {
    tbody.innerHTML = '';
    emptyState.style.display = 'block';
    updateStats();
    return;
  }

  emptyState.style.display = 'none';
  tbody.innerHTML = data.map(job => buildRow(job)).join('');
  updateStats();
  updateRoleCount();
}

// Build a single <tr> string for one job
function buildRow(job) {
  const fitBadge = buildFitBadge(job.fit);
  const cvBadge = buildCvBadge(job.cv);
  const frBadge = buildFrBadge(job.frRisk);
  const dateClass = getDateClass(job.followup);

  // Status options for inline dropdown
  const statuses = ['Not applied','Shortlisted','Applied','Interview','Offer','Rejected','On hold'];
  const statusOptions = statuses.map(s =>
    `<option value="${s}" ${job.status === s ? 'selected' : ''}>${s}</option>`
  ).join('');

  return `
    <tr class="${job.pinned ? 'pinned' : ''}" data-id="${job.id}">

      <!-- Pin button -->
      <td>
        <button
          class="btn-icon"
          onclick="togglePin(${job.id})"
          title="${job.pinned ? 'Unpin' : 'Pin as priority'}"
          aria-label="${job.pinned ? 'Unpin' : 'Pin as priority'}"
        >${job.pinned ? '★' : '☆'}</button>
      </td>

      <!-- Role -->
      <td class="cell-role">
        <div class="role-title">${escHtml(job.role)}</div>
        ${job.url ? `<a class="role-link" href="${escHtml(job.url)}" target="_blank" rel="noopener">↗ View JD</a>` : ''}
      </td>

      <!-- Company -->
      <td class="cell-company">
        <div class="company-name">${escHtml(job.company)}</div>
        ${job.location ? `<div class="location-name">${escHtml(job.location)}</div>` : ''}
      </td>

      <!-- Fit score -->
      <td>${fitBadge}</td>

      <!-- Status — editable inline -->
      <td>
        <select
          class="status-select"
          onchange="updateField(${job.id}, 'status', this.value)"
          aria-label="Status"
        >${statusOptions}</select>
      </td>

      <!-- CV badge -->
      <td>${cvBadge}</td>

      <!-- LinkedIn checkbox -->
      <td class="cell-li">
        <input
          type="checkbox"
          ${job.li ? 'checked' : ''}
          onchange="updateField(${job.id}, 'li', this.checked)"
          aria-label="LinkedIn connect done"
        />
      </td>

      <!-- French risk -->
      <td>${frBadge}</td>

      <!-- Follow-up date — editable inline -->
      <td class="cell-followup">
        <input
          type="date"
          class="${dateClass}"
          value="${job.followup || ''}"
          onchange="updateField(${job.id}, 'followup', this.value)"
          aria-label="Follow-up date"
        />
      </td>

      <!-- Ref contact — editable inline -->
      <td class="cell-ref">
        <input
          type="text"
          value="${escHtml(job.ref || '')}"
          placeholder="Contact name…"
          onblur="updateField(${job.id}, 'ref', this.value)"
          aria-label="Referral contact"
        />
      </td>

      <!-- Notes — editable inline -->
      <td class="cell-notes">
        <textarea
          onblur="updateField(${job.id}, 'notes', this.value)"
          aria-label="Notes"
          placeholder="Notes…"
        >${escHtml(job.notes || '')}</textarea>
      </td>

      <!-- Actions -->
      <td class="cell-actions">
        ${job.cvLink
          ? `<a href="${escHtml(job.cvLink)}" target="_blank" rel="noopener" title="Open CV in Google Drive">📄</a> `
          : ''}
        <button class="btn-icon" onclick="openModal(${job.id})" title="Edit role" aria-label="Edit">✏️</button>
        <button class="btn-icon danger" onclick="deleteRole(${job.id})" title="Delete role" aria-label="Delete">🗑</button>
      </td>

    </tr>
  `;
}

// Build a colour-coded fit score badge
function buildFitBadge(fit) {
  if (!fit) return '<span style="color:var(--text3)">—</span>';
  const n = parseFloat(fit);
  const cls = n >= 8 ? 'fit-high' : n >= 7 ? 'fit-mid' : 'fit-low';
  return `<span class="fit-badge ${cls}">${n.toFixed(1)}</span>`;
}

// Build a CV version badge
function buildCvBadge(cv) {
  if (cv === 'BA CV') return '<span class="cv-badge cv-ba">BA CV</span>';
  if (cv === 'PO CV') return '<span class="cv-badge cv-po">PO CV</span>';
  return '<span class="cv-badge cv-none">—</span>';
}

// Build a French risk badge
function buildFrBadge(fr) {
  if (fr === 'yes') return '<span class="fr-badge fr-risk">Risk</span>';
  if (fr === 'no')  return '<span class="fr-badge fr-ok">OK</span>';
  return '<span class="fr-badge fr-na">N/A</span>';
}

// Returns a CSS class based on how close the follow-up date is
function getDateClass(dateStr) {
  if (!dateStr) return '';
  const today = new Date();
  today.setHours(0,0,0,0);
  const d = new Date(dateStr);
  const diff = (d - today) / (1000 * 60 * 60 * 24);
  if (diff < 0) return 'overdue';
  if (diff <= 3) return 'due-soon';
  return '';
}

// Safely escape HTML to avoid XSS from user input
function escHtml(str) {
  return String(str)
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;');
}


// ─── 3. STATS ────────────────────────────────────────────────

function updateStats() {
  const total     = jobs.length;
  const applied   = jobs.filter(j => j.status === 'Applied').length;
  const interview = jobs.filter(j => j.status === 'Interview').length;
  const fits      = jobs.filter(j => j.fit).map(j => parseFloat(j.fit));
  const avgFit    = fits.length ? (fits.reduce((a,b) => a+b, 0) / fits.length).toFixed(1) : '—';
  const liDone    = jobs.filter(j => j.li).length;

  const today = new Date().toISOString().slice(0,10);
  const dueCount = jobs.filter(j => j.followup && j.followup <= today).length;

  document.getElementById('s-total').textContent     = total;
  document.getElementById('s-applied').textContent   = applied;
  document.getElementById('s-interview').textContent = interview;
  document.getElementById('s-avg').textContent       = avgFit;
  document.getElementById('s-li').textContent        = liDone;
  document.getElementById('s-due').textContent       = dueCount;
}

function updateRoleCount() {
  const n = jobs.length;
  document.getElementById('role-count').textContent = `${n} role${n !== 1 ? 's' : ''} tracked`;
}


// ─── 4. SORTING & FILTERING ──────────────────────────────────

function getFiltered() {
  const qSearch = document.getElementById('f-search').value.toLowerCase();
  const qStatus = document.getElementById('f-status').value;
  const qCv     = document.getElementById('f-cv').value;
  const qFr     = document.getElementById('f-fr').value;

  let data = [...jobs];

  if (qSearch) {
    data = data.filter(j =>
      j.role.toLowerCase().includes(qSearch) ||
      j.company.toLowerCase().includes(qSearch)
    );
  }
  if (qStatus) data = data.filter(j => j.status === qStatus);
  if (qCv)     data = data.filter(j => j.cv === qCv);
  if (qFr)     data = data.filter(j => j.frRisk === qFr);

  // Pinned rows always float to the top, then sort within each group
  data.sort((a, b) => {
    if (a.pinned && !b.pinned) return -1;
    if (!a.pinned && b.pinned) return 1;
    let va = a[sortCol] ?? '';
    let vb = b[sortCol] ?? '';
    if (sortCol === 'fit') { va = parseFloat(va) || 0; vb = parseFloat(vb) || 0; }
    if (va < vb) return sortDir;
    if (va > vb) return -sortDir;
    return 0;
  });

  return data;
}

function sortBy(col) {
  if (sortCol === col) {
    sortDir *= -1;
  } else {
    sortCol = col;
    sortDir = -1;
  }

  // Update header visual indicators
  document.querySelectorAll('th').forEach(th => {
    th.classList.remove('sorted');
    const icon = th.querySelector('.sort-icon');
    if (icon) icon.textContent = '↕';
  });

  // Find the clicked header and highlight it
  const colIndex = { role: 1, company: 2, fit: 3, followup: 8 };
  const idx = colIndex[col];
  if (idx !== undefined) {
    const ths = document.querySelectorAll('th');
    ths[idx].classList.add('sorted');
    const icon = ths[idx].querySelector('.sort-icon');
    if (icon) icon.textContent = sortDir < 0 ? '↓' : '↑';
  }

  renderTable();
}

function clearFilters() {
  document.getElementById('f-search').value = '';
  document.getElementById('f-status').value = '';
  document.getElementById('f-cv').value = '';
  document.getElementById('f-fr').value = '';
  renderTable();
}


// ─── 5. MODAL ────────────────────────────────────────────────

// Open modal — pass an id to edit, nothing to add
function openModal(id = null) {
  editingId = id;
  const heading = document.getElementById('modal-heading');

  if (id !== null) {
    // Editing — pre-fill the form with existing data
    const job = jobs.find(j => j.id === id);
    if (!job) return;
    heading.textContent = 'Edit Role';
    document.getElementById('m-role').value     = job.role;
    document.getElementById('m-company').value  = job.company;
    document.getElementById('m-location').value = job.location || '';
    document.getElementById('m-fit').value      = job.fit || '';
    document.getElementById('m-status').value   = job.status;
    document.getElementById('m-cv').value       = job.cv || '';
    document.getElementById('m-fr').value       = job.frRisk || 'na';
    document.getElementById('m-followup').value = job.followup || '';
    document.getElementById('m-ref').value      = job.ref || '';
    document.getElementById('m-url').value      = job.url || '';
    document.getElementById('m-cv-link').value  = job.cvLink || '';
    document.getElementById('m-notes').value    = job.notes || '';
  } else {
    // Adding new — clear the form
    heading.textContent = 'Add Role';
    ['m-role','m-company','m-location','m-fit','m-ref','m-url','m-cv-link','m-notes']
      .forEach(id => { document.getElementById(id).value = ''; });
    document.getElementById('m-status').value = 'Applied';
    document.getElementById('m-cv').value     = '';
    document.getElementById('m-fr').value     = 'na';
    document.getElementById('m-followup').value = '';
  }

  document.getElementById('modal-overlay').classList.add('open');
  document.getElementById('m-role').focus();
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('open');
  editingId = null;
}

// Close modal if the dark overlay (not the modal card) is clicked
function handleOverlayClick(e) {
  if (e.target === document.getElementById('modal-overlay')) {
    closeModal();
  }
}

// Save the form data — either creates a new role or updates existing
function saveRole() {
  const role    = document.getElementById('m-role').value.trim();
  const company = document.getElementById('m-company').value.trim();

  if (!role || !company) {
    alert('Please fill in at least a role title and company name.');
    return;
  }

  const data = {
    role,
    company,
    location : document.getElementById('m-location').value.trim(),
    fit      : document.getElementById('m-fit').value || null,
    status   : document.getElementById('m-status').value,
    cv       : document.getElementById('m-cv').value,
    frRisk   : document.getElementById('m-fr').value,
    followup : document.getElementById('m-followup').value,
    ref      : document.getElementById('m-ref').value.trim(),
    url      : document.getElementById('m-url').value.trim(),
    cvLink   : document.getElementById('m-cv-link').value.trim(),
    notes    : document.getElementById('m-notes').value.trim(),
  };

  if (editingId !== null) {
    // Update existing job — keep id and pinned state
    const idx = jobs.findIndex(j => j.id === editingId);
    if (idx !== -1) {
      jobs[idx] = { ...jobs[idx], ...data };
    }
  } else {
    // Add new job
    jobs.push({ id: nextId++, ...data, li: false, pinned: false });
  }

  saveJobs(jobs);
  closeModal();
  renderTable();
}


// ─── 6. INLINE EDITS ─────────────────────────────────────────

// Called when any inline field (status dropdown, checkbox, date, ref, notes) changes
function updateField(id, field, value) {
  const job = jobs.find(j => j.id === id);
  if (!job) return;
  job[field] = value;
  saveJobs(jobs);
  // Only re-render the whole table for fields that affect badges/layout
  if (['status', 'li', 'followup'].includes(field)) {
    renderTable();
  } else {
    updateStats();
  }
}

function togglePin(id) {
  const job = jobs.find(j => j.id === id);
  if (job) {
    job.pinned = !job.pinned;
    saveJobs(jobs);
    renderTable();
  }
}

function deleteRole(id) {
  const job = jobs.find(j => j.id === id);
  if (!job) return;
  if (!confirm(`Remove "${job.role}" from your tracker? This cannot be undone.`)) return;
  jobs = jobs.filter(j => j.id !== id);
  saveJobs(jobs);
  renderTable();
}


// ─── 7. INIT ─────────────────────────────────────────────────

// Keyboard shortcut: Escape closes the modal
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeModal();
});

// Draw the table when the page first loads
renderTable();
