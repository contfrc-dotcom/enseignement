/* ========================================
   EduSuivi – App Logic
   ======================================== */

const TARIF_HEURE = 20; // € par heure

// ──────────────────────────────────────────
// DONNÉES
// ──────────────────────────────────────────

let students = JSON.parse(localStorage.getItem('edus_students') || '[]');
let sessions = JSON.parse(localStorage.getItem('edus_sessions') || '[]');

function save() {
  localStorage.setItem('edus_students', JSON.stringify(students));
  localStorage.setItem('edus_sessions', JSON.stringify(sessions));
}

// ──────────────────────────────────────────
// UTILITAIRES
// ──────────────────────────────────────────

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2); }

function fmtDate(s) {
  if (!s) return '—';
  return new Date(s + 'T00:00:00').toLocaleDateString('fr-FR', { day:'2-digit', month:'short', year:'numeric' });
}

function fmtMin(min) {
  const h = Math.floor(min / 60), m = min % 60;
  if (h === 0) return `${m}min`;
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2,'0')}`;
}

function revenue(minutes) {
  return ((minutes / 60) * TARIF_HEURE).toFixed(2).replace('.', ',') + ' €';
}

function revenueNum(minutes) { return (minutes / 60) * TARIF_HEURE; }

function initials(name) {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

function getStudent(id) { return students.find(s => s.id === id); }

function ageLabel(age) {
  const labels = { 6:'CP', 7:'CE1', 8:'CE2', 9:'CM1', 10:'CM2', 11:'6ème', 12:'5ème', 13:'4ème', 14:'3ème', 15:'3ème / 2nde' };
  return labels[age] || '';
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 3000);
}

// ──────────────────────────────────────────
// NAVIGATION
// ──────────────────────────────────────────

const PAGE_META = {
  dashboard:    ['Tableau de bord',      'Vue d\'ensemble de votre activité'],
  students:     ['Mes élèves',           'Fiches, heures et revenus par élève'],
  'add-session':['Ajouter une séance',   'Enregistrez une séance de cours'],
};

function showView(id) {
  document.querySelectorAll('.nav-item').forEach(el =>
    el.classList.toggle('active', el.dataset.view === id));
  document.querySelectorAll('.view').forEach(el => el.classList.remove('active'));
  document.getElementById('view-' + id).classList.add('active');
  const [title, sub] = PAGE_META[id] || ['',''];
  document.getElementById('page-title').textContent = title;
  document.getElementById('page-subtitle').textContent = sub;
  if (id === 'dashboard')    renderDashboard();
  if (id === 'students')     renderStudents();
  if (id === 'add-session')  initSessionForm();
}

document.querySelectorAll('.nav-item').forEach(el =>
  el.addEventListener('click', e => { e.preventDefault(); showView(el.dataset.view); }));

// ──────────────────────────────────────────
// FILTRES TEMPORELS
// ──────────────────────────────────────────

function filterPeriod(arr, period) {
  const now = new Date();
  return arr.filter(s => {
    const d = new Date(s.date + 'T00:00:00');
    if (period === 'month') return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    if (period === 'year')  return d.getFullYear() === now.getFullYear();
    return true;
  });
}

function monthSessions() {
  return filterPeriod(sessions, 'month');
}

// ──────────────────────────────────────────
// DASHBOARD
// ──────────────────────────────────────────

function renderDashboard() {
  const ms = monthSessions();
  const monthMin = ms.reduce((a, s) => a + s.duration, 0);

  document.getElementById('kpi-students').textContent = students.length;
  document.getElementById('kpi-sessions').textContent = ms.length;
  document.getElementById('kpi-hours').textContent    = fmtMin(monthMin);
  document.getElementById('kpi-revenue').textContent  = revenue(monthMin);

  const p1 = document.getElementById('chart-period').value;
  const p2 = document.getElementById('revenue-period').value;
  renderHoursChart(p1);
  renderRevenueChart(p2);
  renderRecentSessions();
}

// Bar chart – heures
function renderHoursChart(period) {
  const filtered = filterPeriod(sessions, period);
  const el = document.getElementById('hours-chart');
  if (!filtered.length || !students.length) { el.innerHTML = '<div class="empty-chart">Aucune donnée</div>'; return; }

  const agg = {};
  filtered.forEach(s => { agg[s.studentId] = (agg[s.studentId] || 0) + s.duration; });
  const sorted = Object.entries(agg).sort((a,b) => b[1]-a[1]);
  const max = sorted[0][1];

  el.innerHTML = `<div class="chart-bars">${sorted.map(([sid, min]) => {
    const st = getStudent(sid); if (!st) return '';
    const pct = Math.round(min / max * 100);
    return `<div class="chart-row">
      <div class="chart-label" title="${st.name}">${initials(st.name)} ${st.name.split(' ')[0]}</div>
      <div class="chart-bar-track"><div class="chart-bar-fill" style="width:${pct}%;background:${st.color};"></div></div>
      <div class="chart-val">${fmtMin(min)}</div>
    </div>`;
  }).join('')}</div>`;
}

// Bar chart – revenus
function renderRevenueChart(period) {
  const filtered = filterPeriod(sessions, period);
  const el = document.getElementById('revenue-chart');
  if (!filtered.length || !students.length) { el.innerHTML = '<div class="empty-chart">Aucune donnée</div>'; return; }

  const agg = {};
  filtered.forEach(s => { agg[s.studentId] = (agg[s.studentId] || 0) + s.duration; });
  const sorted = Object.entries(agg).sort((a,b) => b[1]-a[1]);
  const max = revenueNum(sorted[0][1]);

  el.innerHTML = `<div class="chart-bars">${sorted.map(([sid, min]) => {
    const st = getStudent(sid); if (!st) return '';
    const rev = revenueNum(min);
    const pct = Math.round(rev / max * 100);
    return `<div class="chart-row">
      <div class="chart-label" title="${st.name}">${initials(st.name)} ${st.name.split(' ')[0]}</div>
      <div class="chart-bar-track"><div class="chart-bar-fill" style="width:${pct}%;background:#2ecc71;"></div></div>
      <div class="chart-val">${rev.toFixed(0)} €</div>
    </div>`;
  }).join('')}</div>`;
}

// Dernières séances
function renderRecentSessions() {
  const el = document.getElementById('recent-sessions-list');
  if (!sessions.length) {
    el.innerHTML = `<div class="empty-state"><div class="empty-icon">📋</div>
      <p>Aucune séance. <a href="#" onclick="showView('add-session')">Commencer</a></p></div>`;
    return;
  }
  const recent = [...sessions].sort((a,b) => new Date(b.date)-new Date(a.date)).slice(0, 8);
  el.innerHTML = recent.map(s => {
    const st = getStudent(s.studentId); if (!st) return '';
    return `<div class="session-item">
      <div class="session-dot" style="background:${st.color};"></div>
      <div class="session-info">
        <div class="session-student">${st.name}</div>
        <div class="session-meta">${s.subject}${s.notes ? ' · ' + s.notes.slice(0,60) : ''}</div>
      </div>
      <div class="session-right">
        <div class="session-dur">${fmtMin(s.duration)}</div>
        <div class="session-price">+${revenue(s.duration)}</div>
        <div class="session-date">${fmtDate(s.date)}</div>
      </div>
    </div>`;
  }).join('');
}

document.getElementById('chart-period').addEventListener('change', e => renderHoursChart(e.target.value));
document.getElementById('revenue-period').addEventListener('change', e => renderRevenueChart(e.target.value));

// ──────────────────────────────────────────
// STUDENTS VIEW
// ──────────────────────────────────────────

function renderStudents() {
  const grid = document.getElementById('students-grid');
  if (!students.length) {
    grid.innerHTML = `<div class="empty-state full-width">
      <div class="empty-icon">👧</div>
      <p>Aucun élève. Cliquez sur "Nouvel élève" pour commencer.</p>
    </div>`;
    return;
  }

  grid.innerHTML = students.map(st => {
    const stSess  = sessions.filter(s => s.studentId === st.id);
    const totalMin = stSess.reduce((a, s) => a + s.duration, 0);
    const totalRev  = revenueNum(totalMin);
    const monthMin  = filterPeriod(stSess, 'month').reduce((a,s) => a+s.duration, 0);
    const avgMin    = stSess.length ? Math.round(totalMin / stSess.length) : 0;
    const last      = [...stSess].sort((a,b) => new Date(b.date)-new Date(a.date))[0];

    return `<div class="student-card">
      <div class="student-card-top">
        <div class="student-avatar" style="background:${st.color};">${initials(st.name)}</div>
        <div>
          <div class="student-name">${st.name}</div>
          <div class="student-age">${st.age} ans · ${ageLabel(parseInt(st.age))}</div>
          ${st.subject ? `<span class="student-subject" style="background:${st.color}80;">${st.subject}</span>` : ''}
        </div>
      </div>

      <div class="student-stats">
        <div class="student-stat">
          <div class="stat-val">${stSess.length}</div>
          <div class="stat-lbl">Séances</div>
        </div>
        <div class="student-stat">
          <div class="stat-val">${fmtMin(totalMin)}</div>
          <div class="stat-lbl">Total heures</div>
        </div>
        <div class="student-stat">
          <div class="stat-val">${avgMin ? fmtMin(avgMin) : '—'}</div>
          <div class="stat-lbl">Moy/séance</div>
        </div>
      </div>

      <div class="student-revenue">
        <div>
          <div class="revenue-label">💰 Revenus totaux</div>
          <div style="font-size:11px;color:#3a9a5c;margin-top:2px;">Ce mois : ${revenue(monthMin)}</div>
        </div>
        <div class="revenue-amount">${totalRev.toFixed(2).replace('.', ',') + ' €'}</div>
      </div>

      <div class="student-card-footer">
        <span>${last ? '🕐 ' + fmtDate(last.date) : 'Aucune séance'}</span>
        ${st.parent ? `<span>📱 ${st.parent}</span>` : ''}
        <div style="display:flex;gap:6px;">
          <button class="btn-icon" title="Modifier" onclick="editStudent('${st.id}')">✏️</button>
          <button class="btn-icon" title="Supprimer" onclick="deleteStudent('${st.id}')">🗑️</button>
        </div>
      </div>
    </div>`;
  }).join('');
}

// ──────────────────────────────────────────
// STUDENT MODAL
// ──────────────────────────────────────────

const COLORS = ['#6c63ff','#3b9eff','#00c9a7','#ff8c42','#e74c8b','#f0a500','#2ecc71','#e74c3c','#9b59b6','#1abc9c'];

function buildColorPicker(selected) {
  return COLORS.map(c =>
    `<div class="color-swatch${c === selected ? ' selected' : ''}" style="background:${c};" data-color="${c}" onclick="selectColor('${c}')"></div>`
  ).join('');
}

function selectColor(c) {
  document.getElementById('st-color').value = c;
  document.querySelectorAll('.color-swatch').forEach(sw =>
    sw.classList.toggle('selected', sw.dataset.color === c));
}

function openStudentModal(id) {
  const modal = document.getElementById('modal-student');
  document.getElementById('student-form').reset();
  document.getElementById('st-id').value = '';
  document.getElementById('modal-title').textContent = 'Ajouter un élève';

  const defaultColor = COLORS[Math.floor(Math.random() * COLORS.length)];
  document.getElementById('st-color').value = defaultColor;
  document.getElementById('color-picker-row').innerHTML = buildColorPicker(defaultColor);

  if (id) {
    const st = getStudent(id);
    document.getElementById('modal-title').textContent = 'Modifier l\'élève';
    document.getElementById('st-id').value    = st.id;
    document.getElementById('st-name').value  = st.name;
    document.getElementById('st-age').value   = st.age;
    document.getElementById('st-subject').value = st.subject || '';
    document.getElementById('st-parent').value  = st.parent  || '';
    document.getElementById('st-color').value   = st.color;
    document.getElementById('color-picker-row').innerHTML = buildColorPicker(st.color);
  }

  modal.classList.add('open');
}

function closeStudentModal() { document.getElementById('modal-student').classList.remove('open'); }
function closeModal(e) { if (e.target.id === 'modal-student') closeStudentModal(); }

function editStudent(id) { openStudentModal(id); }

function saveStudent(e) {
  e.preventDefault();
  const id      = document.getElementById('st-id').value;
  const name    = document.getElementById('st-name').value.trim();
  const age     = document.getElementById('st-age').value;
  const subject = document.getElementById('st-subject').value.trim();
  const parent  = document.getElementById('st-parent').value.trim();
  const color   = document.getElementById('st-color').value;

  if (id) {
    const idx = students.findIndex(s => s.id === id);
    students[idx] = { ...students[idx], name, age, subject, parent, color };
  } else {
    students.push({ id: uid(), name, age, subject, parent, color });
  }

  save();
  populateSelects();
  closeStudentModal();
  showToast(`✅ ${name} ${id ? 'modifié(e)' : 'ajouté(e)'} !`);
  renderStudents();
}

function deleteStudent(id) {
  const st = getStudent(id);
  if (!confirm(`Supprimer ${st?.name} et toutes ses séances ?`)) return;
  students = students.filter(s => s.id !== id);
  sessions = sessions.filter(s => s.studentId !== id);
  save();
  populateSelects();
  renderStudents();
  showToast('Élève supprimé.');
}

// ──────────────────────────────────────────
// ADD SESSION
// ──────────────────────────────────────────

function populateSelects() {
  const opts = students.map(s => `<option value="${s.id}">${s.name} (${s.age} ans – ${ageLabel(parseInt(s.age))})</option>`).join('');
  document.getElementById('s-student').innerHTML = '<option value="">— Choisir un élève —</option>' + opts;
}

function initSessionForm() {
  populateSelects();
  document.getElementById('s-date').value = new Date().toISOString().split('T')[0];
  document.getElementById('price-preview').style.display = 'none';
}

// Live price preview on duration change
document.getElementById('s-duration').addEventListener('change', function() {
  const min = parseInt(this.value);
  const preview = document.getElementById('price-preview');
  if (!min) { preview.style.display = 'none'; return; }
  preview.style.display = 'flex';
  document.getElementById('preview-amount').textContent = revenue(min);
});

function addSession(e) {
  e.preventDefault();
  const studentId = document.getElementById('s-student').value;
  const date      = document.getElementById('s-date').value;
  const subject   = document.getElementById('s-subject').value.trim();
  const duration  = parseInt(document.getElementById('s-duration').value);
  const notes     = document.getElementById('s-notes').value.trim();

  sessions.push({ id: uid(), studentId, date, subject, duration, notes });
  save();

  const st = getStudent(studentId);
  showToast(`✅ Séance de ${fmtMin(duration)} avec ${st?.name} — ${revenue(duration)}`);
  showView('dashboard');
}

// ──────────────────────────────────────────
// DATE
// ──────────────────────────────────────────

document.getElementById('current-date').textContent = new Date().toLocaleDateString('fr-FR', {
  weekday:'long', day:'2-digit', month:'long', year:'numeric'
});

// ──────────────────────────────────────────
// DEMO DATA (premier lancement)
// ──────────────────────────────────────────

function seedDemo() {
  if (localStorage.getItem('edus_seeded2')) return;

  const demo_students = [
    { id:'d1', name:'Emma Martin',    age:'8',  subject:'Français',        parent:'06 12 34 56 78', color:'#6c63ff' },
    { id:'d2', name:'Lucas Bernard',  age:'11', subject:'Mathématiques',   parent:'06 98 76 54 32', color:'#3b9eff' },
    { id:'d3', name:'Chloé Dupont',   age:'13', subject:'Anglais',         parent:'06 55 44 33 22', color:'#00c9a7' },
    { id:'d4', name:'Nathan Moreau',  age:'15', subject:'Physique-Chimie', parent:'06 11 22 33 44', color:'#e74c8b' },
  ];

  const now = new Date();
  const y   = now.getFullYear();
  const m   = now.getMonth();

  function dt(day, mOffset = 0) {
    const mm = String(m + 1 + mOffset).padStart(2,'0');
    return `${y}-${mm}-${String(day).padStart(2,'0')}`;
  }

  const demo_sessions = [
    // Ce mois
    { id:uid(), studentId:'d1', date:dt(4),  subject:'Grammaire',         duration:60,  notes:'Accord des participes passés' },
    { id:uid(), studentId:'d1', date:dt(11), subject:'Lecture',           duration:60,  notes:'Comprendre un texte narratif' },
    { id:uid(), studentId:'d1', date:dt(18), subject:'Orthographe',       duration:45,  notes:'Dictée préparée' },
    { id:uid(), studentId:'d2', date:dt(3),  subject:'Fractions',         duration:90,  notes:'Addition et soustraction' },
    { id:uid(), studentId:'d2', date:dt(10), subject:'Géométrie',         duration:60,  notes:'Calcul de périmètre' },
    { id:uid(), studentId:'d2', date:dt(17), subject:'Statistiques',      duration:60,  notes:'Moyenne et médiane' },
    { id:uid(), studentId:'d2', date:dt(24), subject:'Algèbre',           duration:60,  notes:'Résolution d\'équations' },
    { id:uid(), studentId:'d3', date:dt(5),  subject:'Vocabulaire',       duration:60,  notes:'Present perfect' },
    { id:uid(), studentId:'d3', date:dt(19), subject:'Expression écrite', duration:60,  notes:'Writing – lettre formelle' },
    { id:uid(), studentId:'d4', date:dt(7),  subject:'Cinématique',       duration:90,  notes:'Mouvement rectiligne' },
    { id:uid(), studentId:'d4', date:dt(21), subject:'Électricité',       duration:90,  notes:'Lois de Kirchhoff' },
    // Mois précédent
    { id:uid(), studentId:'d1', date:dt(8, -1),  subject:'Français', duration:60, notes:'' },
    { id:uid(), studentId:'d2', date:dt(6, -1),  subject:'Maths',    duration:90, notes:'' },
    { id:uid(), studentId:'d3', date:dt(12, -1), subject:'Anglais',  duration:60, notes:'' },
    { id:uid(), studentId:'d4', date:dt(15, -1), subject:'Physique', duration:90, notes:'' },
  ];

  students = demo_students;
  sessions = demo_sessions;
  save();
  localStorage.setItem('edus_seeded2', '1');
}

// ──────────────────────────────────────────
// INIT
// ──────────────────────────────────────────

seedDemo();
populateSelects();
showView('dashboard');
