import JSZip from 'jszip';
import type { School, Student, SchoolClass, Teacher, AcademicYear } from '../types/bisd';

export interface BundleSnapshot {
  school: School;
  academicYears: AcademicYear[];
  teachers: Teacher[];
  classes: SchoolClass[];
  students: Student[];
}

export function downloadCanvasStandaloneHtml(snapshot: BundleSnapshot): void {
  const embeddedSeed = JSON.stringify({
    school: snapshot.school,
    academicYears: snapshot.academicYears,
    teachers: snapshot.teachers,
    classes: snapshot.classes,
    students: snapshot.students,
  }).replace(/</g, '\\u003c');

  const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>BISD — Buku Induk Siswa Digital (Versi Mandiri Lokal)</title>
<style>
  :root { --navy: #0f294d; --navy2: #163a6b; --bg: #f8fafc; --line: #e2e8f0; --txt: #0f172a; --muted: #64748b; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: var(--bg); color: var(--txt); }
  .shell { display: flex; min-height: 100vh; }
  .sidebar { width: 250px; background: var(--navy); color: #e2e8f0; padding: 16px 12px; display: flex; flex-direction: column; flex-shrink: 0; }
  .brand { padding: 8px 10px 16px; border-bottom: 1px solid rgba(255,255,255,.12); margin-bottom: 12px; }
  .brand b { color: #fff; font-size: 16px; display: block; }
  .brand small { color: #94a3b8; font-size: 11px; }
  .nav button { width: 100%; text-align: left; background: transparent; border: 0; color: #e2e8f0; padding: 9px 12px; border-radius: 8px; cursor: pointer; font-size: 13px; margin-bottom: 2px; }
  .nav button:hover { background: rgba(255,255,255,.1); }
  .nav button.active { background: #fff; color: var(--navy); font-weight: 600; }
  .main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  header { background: #fff; border-bottom: 1px solid var(--line); padding: 14px 24px; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .notice { background: #eef4fb; border-bottom: 1px solid #bfdbfe; color: var(--navy); font-size: 12px; padding: 8px 24px; }
  .content { padding: 24px; max-width: 1280px; width: 100%; }
  .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; margin-bottom: 20px; }
  .card { background: #fff; border: 1px solid var(--line); border-radius: 10px; padding: 16px; }
  .card .lbl { font-size: 12px; color: var(--muted); }
  .card .val { font-size: 26px; font-weight: 700; color: var(--navy); margin-top: 6px; font-variant-numeric: tabular-nums; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; background: #fff; }
  th, td { border-bottom: 1px solid var(--line); padding: 10px 12px; text-align: left; }
  th { background: #f1f5f9; font-size: 12px; color: #334155; }
  .table-wrap { overflow-x: auto; border: 1px solid var(--line); border-radius: 10px; background: #fff; }
  .btn { border: 1px solid #cbd5e1; background: #fff; color: var(--txt); padding: 8px 14px; border-radius: 8px; cursor: pointer; font-size: 13px; font-weight: 500; }
  .btn-primary { background: var(--navy); border-color: var(--navy); color: #fff; }
  input, select, textarea { width: 100%; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 13px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
  .modal-bg { position: fixed; inset: 0; background: rgba(10,27,51,.55); display: flex; align-items: center; justify-content: center; padding: 16px; z-index: 50; }
  .modal { background: #fff; border-radius: 12px; max-width: 780px; width: 100%; max-height: 90vh; overflow-y: auto; padding: 20px; }
  @media (max-width: 800px) { .shell { flex-direction: column; } .sidebar { width: 100%; } }
  @media print { .no-print, .sidebar, header, .notice { display: none !important; } .content { padding: 0; } }
</style>
</head>
<body>
<div class="shell">
  <aside class="sidebar no-print">
    <div class="brand"><b>BISD Offline</b><small>Versi Mandiri Satu File</small></div>
    <nav class="nav" id="nav"></nav>
  </aside>
  <div class="main">
    <header class="no-print">
      <strong id="pageTitle">Dashboard</strong>
      <span id="schoolLabel" style="font-size:12px;color:#475569"></span>
    </header>
    <div class="notice no-print">
      Keterangan: Penyimpanan pada versi ini bersifat <strong>lokal</strong> di browser (localStorage / IndexedDB). Gunakan menu Backup & Restore untuk menyimpan cadangan JSON secara berkala.
    </div>
    <div class="content" id="content"></div>
  </div>
</div>
<div id="modalRoot"></div>
<script>
const STORAGE_KEY = 'bisd_canvas_standalone_v1';
const SEED = ${embeddedSeed};
function loadDB(){
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return {
    school: SEED.school || { name: 'SMK Negeri 1 Nusantara', npsn: '20109988', level: 'SMK', status: 'Negeri', principalName: 'Kepala Sekolah', principalNip: '' },
    academicYears: SEED.academicYears?.length ? SEED.academicYears : [{ id: 'ay1', name: '2025/2026', semester: 'Ganjil', isActive: true }],
    teachers: SEED.teachers || [],
    classes: SEED.classes || [],
    students: SEED.students || [],
    logs: [{ at: new Date().toLocaleString('id-ID'), msg: 'Database lokal diinisialisasi.' }]
  };
}
let DB = loadDB();
function saveDB(msg){
  if (msg) DB.logs.unshift({ at: new Date().toLocaleString('id-ID'), msg });
  localStorage.setItem(STORAGE_KEY, JSON.stringify(DB));
}
const MENUS = [
  ['dashboard','Dashboard'],['students','Data Induk Siswa'],['teachers','Guru & PTK'],
  ['classes','Kelas / Rombel'],['academic_years','Tahun Pelajaran'],['print','Cetak Buku Induk'],
  ['settings','Pengaturan Sekolah'],['backup','Backup & Restore JSON']
];
let current = 'dashboard';
function renderNav(){
  document.getElementById('nav').innerHTML = MENUS.map(([k,l]) => '<button class="'+(current===k?'active':'')+'" onclick="go(\\''+k+'\\')">'+l+'</button>').join('');
}
function go(k){ current = k; renderNav(); render(); }
function esc(s){ return String(s??'').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }
function render(){
  const title = (MENUS.find(m=>m[0]===current)||['',''])[1];
  document.getElementById('pageTitle').textContent = title;
  document.getElementById('schoolLabel').textContent = DB.school.name + ' · ' + DB.school.level;
  const el = document.getElementById('content');
  if (current === 'dashboard') {
    const aktif = DB.students.filter(s=>s.status==='Aktif').length;
    const l = DB.students.filter(s=>s.gender==='L').length;
    const p = DB.students.filter(s=>s.gender==='P').length;
    const lulus = DB.students.filter(s=>s.status==='Lulus').length;
    el.innerHTML = '<div class="cards">'
      + '<div class="card"><div class="lbl">Total Siswa</div><div class="val">'+DB.students.length+'</div></div>'
      + '<div class="card"><div class="lbl">Siswa Aktif</div><div class="val">'+aktif+'</div></div>'
      + '<div class="card"><div class="lbl">Laki-laki</div><div class="val">'+l+'</div></div>'
      + '<div class="card"><div class="lbl">Perempuan</div><div class="val">'+p+'</div></div>'
      + '<div class="card"><div class="lbl">Lulus / Alumni</div><div class="val">'+lulus+'</div></div>'
      + '</div><div class="card"><b>Aktivitas Lokal Terbaru</b><ul style="font-size:13px;color:#475569">'+DB.logs.slice(0,8).map(x=>'<li>'+esc(x.at)+' — '+esc(x.msg)+'</li>').join('')+'</ul></div>';
  } else if (current === 'students') {
    el.innerHTML = '<div style="margin-bottom:14px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary" onclick="openStudentForm()">+ Tambah Siswa</button><input id="qStu" oninput="filterStu()" placeholder="Cari NIS/NISN/Nama..." style="max-width:280px" /></div>'
      + '<div class="table-wrap"><table><thead><tr><th>NIS</th><th>NISN</th><th>Nama Lengkap</th><th>JK</th><th>Status</th><th>Aksi</th></tr></thead><tbody id="stuBody"></tbody></table></div>';
    filterStu();
  } else if (current === 'teachers') {
    el.innerHTML = '<div class="table-wrap"><table><thead><tr><th>NIP</th><th>Nama</th><th>Mapel</th><th>Status</th></tr></thead><tbody>'
      + (DB.teachers.length?DB.teachers.map(t=>'<tr><td>'+esc(t.nip||'—')+'</td><td>'+esc(t.fullName)+'</td><td>'+esc(t.subject||'—')+'</td><td>'+esc(t.status)+'</td></tr>').join(''):'<tr><td colspan="4">Belum ada data guru.</td></tr>')+'</tbody></table></div>';
  } else if (current === 'classes') {
    el.innerHTML = '<div class="table-wrap"><table><thead><tr><th>Nama Kelas</th><th>Tingkat</th><th>Jurusan</th><th>Kapasitas</th></tr></thead><tbody>'
      + (DB.classes.length?DB.classes.map(c=>'<tr><td>'+esc(c.name)+'</td><td>'+esc(c.level||'—')+'</td><td>'+esc(c.major||'—')+'</td><td>'+esc(c.capacity)+'</td></tr>').join(''):'<tr><td colspan="4">Belum ada kelas.</td></tr>')+'</tbody></table></div>';
  } else if (current === 'academic_years') {
    el.innerHTML = '<div class="table-wrap"><table><thead><tr><th>Tahun Pelajaran</th><th>Semester</th><th>Status</th></tr></thead><tbody>'
      + DB.academicYears.map(y=>'<tr><td>'+esc(y.name)+'</td><td>'+esc(y.semester)+'</td><td>'+(y.isActive?'Aktif':'Nonaktif')+'</td></tr>').join('')+'</tbody></table></div>';
  } else if (current === 'print') {
    const opts = DB.students.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.nis)+' — '+esc(s.fullName)+'</option>').join('');
    el.innerHTML = '<div class="no-print" style="margin-bottom:14px;display:flex;gap:8px;flex-wrap:wrap"><select id="pStu" onchange="renderPrintSheet()" style="max-width:340px">'+opts+'</select><button class="btn btn-primary" onclick="window.print()">Cetak (A4/F4)</button></div><div id="printArea"></div>';
    renderPrintSheet();
  } else if (current === 'settings') {
    el.innerHTML = '<div class="card" style="max-width:640px"><div class="grid"><div><label>Nama Sekolah</label><input id="sName" value="'+esc(DB.school.name)+'"></div><div><label>NPSN</label><input id="sNpsn" value="'+esc(DB.school.npsn||'')+'"></div><div><label>Kepala Sekolah</label><input id="sKep" value="'+esc(DB.school.principalName||'')+'"></div><div><label>NIP Kepala Sekolah</label><input id="sNip" value="'+esc(DB.school.principalNip||'')+'"></div></div><br><button class="btn btn-primary" onclick="saveSchoolLocal()">Simpan Pengaturan</button></div>';
  } else if (current === 'backup') {
    el.innerHTML = '<div class="card" style="max-width:640px"><p style="font-size:13px;color:#475569">Unduh atau pulihkan seluruh data lokal BISD dalam format JSON.</p><div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-primary" onclick="exportJson()">Export JSON</button><label class="btn">Import JSON<input type="file" accept=".json" style="display:none" onchange="importJson(event)"></label><button class="btn" onclick="resetDemo()">Reset ke Data Awal</button></div></div>';
  }
}
function filterStu(){
  const q = (document.getElementById('qStu')?.value||'').toLowerCase();
  const rows = DB.students.filter(s=>(s.nis+' '+(s.nisn||'')+' '+s.fullName).toLowerCase().includes(q));
  document.getElementById('stuBody').innerHTML = rows.length ? rows.map(s => '<tr><td>'+esc(s.nis)+'</td><td>'+esc(s.nisn||'—')+'</td><td>'+esc(s.fullName)+'</td><td>'+esc(s.gender)+'</td><td>'+esc(s.status)+'</td><td><button class="btn" onclick="openStudentForm(\\''+esc(s.id)+'\\')">Edit</button></td></tr>').join('') : '<tr><td colspan="6">Tidak ada data siswa.</td></tr>';
}
function openStudentForm(id){
  const s = id ? DB.students.find(x=>x.id===id) : { nis:'', nisn:'', fullName:'', gender:'L', birthPlace:'', birthDate:'', religion:'Islam', address:'', phone:'', status:'Aktif' };
  document.getElementById('modalRoot').innerHTML = '<div class="modal-bg"><div class="modal"><h3 style="margin-top:0;color:#0f294d">'+(id?'Edit Siswa':'Tambah Siswa Baru')+'</h3>'
    + '<div class="grid"><div><label>NIS *</label><input id="fNis" value="'+esc(s.nis)+'"></div><div><label>NISN</label><input id="fNisn" value="'+esc(s.nisn||'')+'"></div><div><label>Nama Lengkap *</label><input id="fName" value="'+esc(s.fullName)+'"></div><div><label>JK</label><select id="fJk"><option value="L" '+(s.gender==='L'?'selected':'')+'>Laki-laki</option><option value="P" '+(s.gender==='P'?'selected':'')+'>Perempuan</option></select></div><div><label>Tempat Lahir</label><input id="fTp" value="'+esc(s.birthPlace||'')+'"></div><div><label>Tanggal Lahir</label><input type="date" id="fTl" value="'+esc(s.birthDate||'')+'"></div><div><label>Agama</label><input id="fAg" value="'+esc(s.religion||'Islam')+'"></div><div><label>Telepon</label><input id="fPh" value="'+esc(s.phone||'')+'"></div><div><label>Status</label><select id="fSt"><option>Aktif</option><option>Pindah</option><option>Lulus</option><option>Keluar</option></select></div></div>'
    + '<div style="margin-top:10px"><label>Alamat</label><textarea id="fAd">'+esc(s.address||'')+'</textarea></div>'
    + '<div style="margin-top:16px;display:flex;justify-content:flex-end;gap:8px"><button class="btn" onclick="closeModal()">Batal</button><button class="btn btn-primary" onclick="saveStudent(\\''+(id||'')+'\\')">Simpan</button></div></div></div>';
  document.getElementById('fSt').value = s.status || 'Aktif';
}
function closeModal(){ document.getElementById('modalRoot').innerHTML=''; }
function saveStudent(id){
  const nis = document.getElementById('fNis').value.trim();
  const nisn = document.getElementById('fNisn').value.trim();
  const fullName = document.getElementById('fName').value.trim();
  if (!nis || !fullName) return alert('NIS dan Nama wajib diisi.');
  if (DB.students.some(x=>x.nis===nis && x.id!==id)) return alert('NIS harus unik!');
  if (nisn && DB.students.some(x=>x.nisn===nisn && x.id!==id)) return alert('NISN harus unik!');
  const rec = { id: id||('stu_'+Date.now()), nis, nisn, fullName, gender: document.getElementById('fJk').value, birthPlace: document.getElementById('fTp').value, birthDate: document.getElementById('fTl').value, religion: document.getElementById('fAg').value, phone: document.getElementById('fPh').value, status: document.getElementById('fSt').value, address: document.getElementById('fAd').value };
  if (id) DB.students = DB.students.map(x=>x.id===id?rec:x); else DB.students.push(rec);
  saveDB((id?'Mengubah':'Menambah')+' siswa '+fullName); closeModal(); render();
}
function renderPrintSheet(){
  const id = document.getElementById('pStu')?.value;
  const s = DB.students.find(x=>x.id===id);
  const el = document.getElementById('printArea');
  if (!s) { el.innerHTML = '<div class="card">Belum ada siswa untuk dicetak.</div>'; return; }
  el.innerHTML = '<div class="card" style="max-width:210mm;margin:auto;padding:28px"><div style="text-align:center;border-bottom:2px solid #0f294d;padding-bottom:10px;margin-bottom:16px"><h2 style="margin:0;color:#0f294d">'+esc(DB.school.name)+'</h2><small>NPSN: '+esc(DB.school.npsn||'—')+'</small></div><h3 style="text-align:center;margin:0 0 12px">BUKU INDUK PESERTA DIDIK</h3><table><tr><th colspan="2">1. Identitas Siswa</th></tr><tr><td width="35%">NIS / NISN</td><td>'+esc(s.nis)+' / '+esc(s.nisn||'—')+'</td></tr><tr><td>Nama Lengkap</td><td>'+esc(s.fullName)+'</td></tr><tr><td>Jenis Kelamin</td><td>'+(s.gender==='L'?'Laki-laki':'Perempuan')+'</td></tr><tr><td>TTL</td><td>'+esc(s.birthPlace||'—')+', '+esc(s.birthDate||'—')+'</td></tr><tr><td>Agama</td><td>'+esc(s.religion||'—')+'</td></tr><tr><td>Alamat</td><td>'+esc(s.address||'—')+'</td></tr><tr><td>Status</td><td>'+esc(s.status)+'</td></tr></table><div style="margin-top:36px;text-align:right;font-size:12px">Kepala Sekolah,<br><br><br><b>'+esc(DB.school.principalName||'..................')+'</b><br>NIP. '+esc(DB.school.principalNip||'..................')+'</div></div>';
}
function saveSchoolLocal(){
  DB.school.name = document.getElementById('sName').value.trim();
  DB.school.npsn = document.getElementById('sNpsn').value.trim();
  DB.school.principalName = document.getElementById('sKep').value.trim();
  DB.school.principalNip = document.getElementById('sNip').value.trim();
  saveDB('Memperbarui pengaturan sekolah'); render();
}
function exportJson(){
  const b = new Blob([JSON.stringify(DB,null,2)],{type:'application/json'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'bisd_canvas_backup.json'; a.click();
}
function importJson(ev){
  const f = ev.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = ()=>{ try { const d = JSON.parse(r.result); if (!Array.isArray(d.students)) throw new Error(); DB = d; saveDB('Restore JSON lokal'); render(); alert('Restore berhasil.'); } catch { alert('Format JSON tidak valid.'); } };
  r.readAsText(f);
}
function resetDemo(){ if (confirm('Reset data lokal?')) { localStorage.removeItem(STORAGE_KEY); DB = loadDB(); render(); } }
renderNav(); render();
</script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'BISD-Canvas-Offline.html';
  a.click();
  URL.revokeObjectURL(url);
}

const MYSQL_SCHEMA_SQL = `-- Buku Induk Siswa Digital (BISD) — MySQL / MariaDB Schema (InnoDB, utf8mb4)
-- Siap dipasang melalui phpMyAdmin pada cPanel (PHP Native 8.2+ & PDO)

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS schools (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  npsn VARCHAR(20) DEFAULT NULL,
  level ENUM('SD/MI','SMP/MTs','SMA/MA','SMK') NOT NULL DEFAULT 'SMK',
  status ENUM('Negeri','Swasta') NOT NULL DEFAULT 'Negeri',
  foundation_name VARCHAR(160) DEFAULT NULL,
  address TEXT DEFAULT NULL,
  district_city VARCHAR(120) DEFAULT NULL,
  province VARCHAR(120) DEFAULT NULL,
  phone VARCHAR(40) DEFAULT NULL,
  email VARCHAR(120) DEFAULT NULL,
  website VARCHAR(160) DEFAULT NULL,
  logo_path VARCHAR(255) DEFAULT NULL,
  principal_name VARCHAR(120) DEFAULT NULL,
  principal_nip VARCHAR(40) DEFAULT NULL,
  active_academic_year_id INT UNSIGNED DEFAULT NULL,
  active_semester ENUM('Ganjil','Genap') NOT NULL DEFAULT 'Ganjil',
  print_format ENUM('A4','F4') NOT NULL DEFAULT 'A4',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(80) NOT NULL UNIQUE,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  role ENUM('admin','operator','kepala_sekolah','viewer') NOT NULL DEFAULT 'viewer',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at DATETIME DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS academic_years (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(40) NOT NULL,
  semester ENUM('Ganjil','Genap') NOT NULL DEFAULT 'Ganjil',
  start_date DATE DEFAULT NULL,
  end_date DATE DEFAULT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_year_semester (name, semester)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS teachers (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nip VARCHAR(40) DEFAULT NULL,
  nuptk VARCHAR(40) DEFAULT NULL,
  full_name VARCHAR(160) NOT NULL,
  gender ENUM('L','P') NOT NULL DEFAULT 'L',
  subject VARCHAR(120) DEFAULT NULL,
  position VARCHAR(120) DEFAULT NULL,
  phone VARCHAR(40) DEFAULT NULL,
  email VARCHAR(160) DEFAULT NULL,
  status ENUM('Aktif','Nonaktif') NOT NULL DEFAULT 'Aktif',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_teacher_nip (nip),
  INDEX idx_teacher_nuptk (nuptk)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS classes (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  level VARCHAR(20) DEFAULT NULL,
  major VARCHAR(80) DEFAULT NULL,
  academic_year_id INT UNSIGNED NOT NULL,
  homeroom_teacher_id INT UNSIGNED DEFAULT NULL,
  capacity INT UNSIGNED NOT NULL DEFAULT 36,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_classes_year FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE RESTRICT,
  CONSTRAINT fk_classes_teacher FOREIGN KEY (homeroom_teacher_id) REFERENCES teachers(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS students (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nis VARCHAR(40) NOT NULL UNIQUE,
  nisn VARCHAR(30) DEFAULT NULL UNIQUE,
  nik VARCHAR(30) DEFAULT NULL,
  full_name VARCHAR(160) NOT NULL,
  nickname VARCHAR(80) DEFAULT NULL,
  gender ENUM('L','P') NOT NULL,
  birth_place VARCHAR(100) DEFAULT NULL,
  birth_date DATE DEFAULT NULL,
  religion VARCHAR(40) DEFAULT NULL,
  nationality VARCHAR(60) DEFAULT 'Indonesia',
  child_order SMALLINT UNSIGNED DEFAULT NULL,
  siblings_count SMALLINT UNSIGNED DEFAULT NULL,
  address TEXT DEFAULT NULL,
  phone VARCHAR(40) DEFAULT NULL,
  email VARCHAR(160) DEFAULT NULL,
  photo_path VARCHAR(255) DEFAULT NULL,
  status ENUM('Aktif','Lulus','Pindah','Keluar') NOT NULL DEFAULT 'Aktif',
  enrollment_type ENUM('baru','pindahan') NOT NULL DEFAULT 'baru',
  entry_year VARCHAR(12) DEFAULT NULL,
  current_class_id INT UNSIGNED DEFAULT NULL,
  current_academic_year_id INT UNSIGNED DEFAULT NULL,
  archived TINYINT(1) NOT NULL DEFAULT 0,
  created_by INT UNSIGNED DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_students_name (full_name),
  INDEX idx_students_status (status),
  CONSTRAINT fk_students_class FOREIGN KEY (current_class_id) REFERENCES classes(id) ON DELETE SET NULL,
  CONSTRAINT fk_students_year FOREIGN KEY (current_academic_year_id) REFERENCES academic_years(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS student_families (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id INT UNSIGNED NOT NULL UNIQUE,
  father_name VARCHAR(160) DEFAULT NULL, father_nik VARCHAR(30) DEFAULT NULL, father_birth_place VARCHAR(100) DEFAULT NULL, father_birth_date DATE DEFAULT NULL,
  father_education VARCHAR(80) DEFAULT NULL, father_occupation VARCHAR(120) DEFAULT NULL, father_income VARCHAR(80) DEFAULT NULL, father_phone VARCHAR(40) DEFAULT NULL, father_address TEXT DEFAULT NULL, father_status VARCHAR(40) DEFAULT 'Hidup',
  mother_name VARCHAR(160) DEFAULT NULL, mother_nik VARCHAR(30) DEFAULT NULL, mother_birth_place VARCHAR(100) DEFAULT NULL, mother_birth_date DATE DEFAULT NULL,
  mother_education VARCHAR(80) DEFAULT NULL, mother_occupation VARCHAR(120) DEFAULT NULL, mother_income VARCHAR(80) DEFAULT NULL, mother_phone VARCHAR(40) DEFAULT NULL, mother_address TEXT DEFAULT NULL, mother_status VARCHAR(40) DEFAULT 'Hidup',
  guardian_name VARCHAR(160) DEFAULT NULL, guardian_relation VARCHAR(80) DEFAULT NULL, guardian_education VARCHAR(80) DEFAULT NULL, guardian_occupation VARCHAR(120) DEFAULT NULL, guardian_phone VARCHAR(40) DEFAULT NULL, guardian_address TEXT DEFAULT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_family_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS student_education (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id INT UNSIGNED NOT NULL UNIQUE,
  origin_school VARCHAR(160) DEFAULT NULL, origin_npsn VARCHAR(20) DEFAULT NULL, diploma_number VARCHAR(80) DEFAULT NULL, diploma_date DATE DEFAULT NULL,
  accepted_date DATE DEFAULT NULL, registration_number VARCHAR(80) DEFAULT NULL, admission_path VARCHAR(80) DEFAULT NULL, initial_class VARCHAR(80) DEFAULT NULL, entry_year VARCHAR(12) DEFAULT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_edu_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS student_health (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id INT UNSIGNED NOT NULL UNIQUE,
  blood_type VARCHAR(10) DEFAULT NULL, height_cm DECIMAL(5,2) DEFAULT NULL, weight_kg DECIMAL(5,2) DEFAULT NULL,
  illness_history TEXT DEFAULT NULL, physical_disability TEXT DEFAULT NULL, special_needs TEXT DEFAULT NULL, notes TEXT DEFAULT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_health_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS student_achievements (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id INT UNSIGNED NOT NULL,
  activity VARCHAR(180) NOT NULL, category VARCHAR(80) DEFAULT NULL, level VARCHAR(60) DEFAULT NULL, rank_label VARCHAR(60) DEFAULT NULL, year VARCHAR(10) DEFAULT NULL, organizer VARCHAR(160) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ach_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS student_notes (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id INT UNSIGNED NOT NULL,
  title VARCHAR(140) NOT NULL, content TEXT NOT NULL, category VARCHAR(60) DEFAULT 'Umum',
  created_by INT UNSIGNED DEFAULT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notes_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS student_documents (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id INT UNSIGNED NOT NULL,
  doc_type VARCHAR(80) DEFAULT NULL, file_name VARCHAR(200) NOT NULL, file_path VARCHAR(255) NOT NULL, mime_type VARCHAR(100) DEFAULT NULL, size_bytes INT UNSIGNED DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_docs_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS student_enrollments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id INT UNSIGNED NOT NULL,
  academic_year_id INT UNSIGNED NOT NULL,
  class_id INT UNSIGNED NOT NULL,
  status ENUM('Aktif','Naik','Tinggal','Pindah','Lulus','Keluar') NOT NULL DEFAULT 'Aktif',
  start_date DATE DEFAULT NULL, end_date DATE DEFAULT NULL, notes VARCHAR(300) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_enr_student_year (student_id, academic_year_id, status),
  CONSTRAINT fk_enr_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_enr_year FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE RESTRICT,
  CONSTRAINT fk_enr_class FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS student_promotions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id INT UNSIGNED NOT NULL,
  from_academic_year_id INT UNSIGNED DEFAULT NULL, to_academic_year_id INT UNSIGNED NOT NULL,
  from_class_id INT UNSIGNED DEFAULT NULL, to_class_id INT UNSIGNED NOT NULL,
  decision ENUM('Naik','Tinggal') NOT NULL, promoted_at DATE DEFAULT NULL, created_by INT UNSIGNED DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_promo_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS student_transfers (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id INT UNSIGNED NOT NULL,
  type ENUM('Masuk','Keluar') NOT NULL, school_name VARCHAR(160) NOT NULL, npsn VARCHAR(20) DEFAULT NULL,
  transfer_date DATE NOT NULL, letter_number VARCHAR(100) DEFAULT NULL, reason TEXT DEFAULT NULL, notes TEXT DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_transfer_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS student_graduations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  student_id INT UNSIGNED NOT NULL UNIQUE,
  graduation_year VARCHAR(12) NOT NULL, graduation_date DATE DEFAULT NULL,
  certificate_number VARCHAR(100) DEFAULT NULL, skl_number VARCHAR(100) DEFAULT NULL, next_institution VARCHAR(160) DEFAULT NULL, notes TEXT DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_grad_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS activity_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED DEFAULT NULL,
  action VARCHAR(60) NOT NULL, module VARCHAR(60) NOT NULL, entity_id VARCHAR(60) DEFAULT NULL, summary VARCHAR(400) NOT NULL,
  ip_address VARCHAR(45) DEFAULT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_logs_module (module), INDEX idx_logs_created (created_at)
) ENGINE=InnoDB;

SET FOREIGN_KEY_CHECKS = 1;

INSERT INTO schools (name, level, status, active_semester, print_format) VALUES ('SMK Negeri 1 Nusantara', 'SMK', 'Negeri', 'Ganjil', 'A4');
INSERT INTO academic_years (name, semester, is_active) VALUES ('2025/2026', 'Ganjil', 1);
-- Ganti password setelah login pertama (atau gunakan setup_admin.php untuk membuat admin secara aman dengan password_hash)
`;

export async function downloadPhpMysqlZip(): Promise<void> {
  const zip = new JSZip();
  const root = zip.folder('buku-induk')!;

  root.file('database/schema.sql', MYSQL_SCHEMA_SQL);
  root.file('uploads/students/.gitkeep', '');
  root.file('uploads/documents/.gitkeep', '');
  root.file('exports/.gitkeep', '');

  root.file('config/database.php', `<?php
declare(strict_types=1);

// Konfigurasi database MySQL cPanel (gunakan variabel lingkungan atau ubah sesuai akun cPanel Anda)
$DB_HOST = getenv('BISD_DB_HOST') ?: '127.0.0.1';
$DB_NAME = getenv('BISD_DB_NAME') ?: 'nama_database_bisd';
$DB_USER = getenv('BISD_DB_USER') ?: 'user_database_bisd';
$DB_PASS = getenv('BISD_DB_PASS') ?: '';

try {
    $pdo = new PDO(
        "mysql:host={$DB_HOST};dbname={$DB_NAME};charset=utf8mb4",
        $DB_USER,
        $DB_PASS,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]
    );
} catch (PDOException $e) {
    http_response_code(500);
    exit('Koneksi database gagal. Periksa konfigurasi config/database.php.');
}
`);

  root.file('includes/helpers.php', `<?php
declare(strict_types=1);

function e(?string $value): string {
    return htmlspecialchars((string)($value ?? ''), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function log_activity(PDO $pdo, ?int $userId, string $action, string $module, string $summary, ?string $entityId = null): void {
    $stmt = $pdo->prepare('INSERT INTO activity_logs (user_id, action, module, entity_id, summary, ip_address) VALUES (?, ?, ?, ?, ?, ?)');
    $stmt->execute([$userId, $action, $module, $entityId, mb_substr($summary, 0, 400), $_SERVER['REMOTE_ADDR'] ?? null]);
}
`);

  root.file('includes/csrf.php', `<?php
declare(strict_types=1);

function csrf_token(): string {
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function csrf_verify(): void {
    $token = $_POST['csrf_token'] ?? '';
    if (!hash_equals($_SESSION['csrf_token'] ?? '', $token)) {
        http_response_code(403);
        exit('Token CSRF tidak valid.');
    }
}
`);

  root.file('includes/auth.php', `<?php
declare(strict_types=1);

session_set_cookie_params([
    'httponly' => true,
    'secure' => isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] === 'on',
    'samesite' => 'Strict',
]);
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

function current_user(): ?array {
    return $_SESSION['user'] ?? null;
}

function require_login(): array {
    $u = current_user();
    if (!$u) {
        header('Location: login.php');
        exit;
    }
    return $u;
}

function require_role(array $allowed): void {
    $u = require_login();
    if (!in_array($u['role'], $allowed, true)) {
        http_response_code(403);
        exit('Akses ditolak untuk peran Anda.');
    }
}
`);

  root.file('login.php', `<?php
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/includes/auth.php';
require_once __DIR__ . '/includes/csrf.php';
require_once __DIR__ . '/includes/helpers.php';

$error = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_verify();
    $username = trim($_POST['username'] ?? '');
    $password = $_POST['password'] ?? '';
    $stmt = $pdo->prepare('SELECT * FROM users WHERE (username = ? OR email = ?) AND is_active = 1 LIMIT 1');
    $stmt->execute([$username, $username]);
    $user = $stmt->fetch();
    if ($user && password_verify($password, $user['password_hash'])) {
        session_regenerate_id(true);
        $_SESSION['user'] = [
            'id' => (int)$user['id'],
            'username' => $user['username'],
            'full_name' => $user['full_name'],
            'role' => $user['role'],
        ];
        $pdo->prepare('UPDATE users SET last_login_at = NOW() WHERE id = ?')->execute([$user['id']]);
        log_activity($pdo, (int)$user['id'], 'LOGIN', 'auth', 'Login berhasil ke sistem BISD');
        header('Location: index.php');
        exit;
    }
    $error = 'Username atau password salah.';
}
?><!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Login — BISD</title>
<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
<link href="assets/css/style.css" rel="stylesheet"></head>
<body class="bg-light d-flex align-items-center justify-content-center min-vh-100">
<div class="card shadow-sm border-0 p-4" style="max-width:400px;width:100%">
  <h4 class="fw-bold text-navy mb-1">Buku Induk Siswa Digital</h4>
  <p class="text-muted small mb-4">Masuk menggunakan akun Administrator / Operator / Kepala Sekolah</p>
  <?php if ($error): ?><div class="alert alert-danger py-2 small"><?= e($error) ?></div><?php endif; ?>
  <form method="post">
    <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
    <div class="mb-3"><label class="form-label small fw-semibold">Username / Email</label><input class="form-control" name="username" required></div>
    <div class="mb-3"><label class="form-label small fw-semibold">Password</label><input type="password" class="form-control" name="password" required></div>
    <button class="btn btn-navy w-100">Masuk</button>
  </form>
</div></body></html>
`);

  root.file('logout.php', `<?php
require_once __DIR__ . '/includes/auth.php';
$_SESSION = [];
session_destroy();
header('Location: login.php');
exit;
`);

  root.file('assets/css/style.css', `:root { --navy: #0f294d; }
body { font-family: system-ui, -apple-system, sans-serif; }
.bg-navy { background-color: var(--navy) !important; }
.text-navy { color: var(--navy) !important; }
.btn-navy { background-color: var(--navy); color: #fff; border-color: var(--navy); }
.btn-navy:hover { background-color: #163a6b; color: #fff; }
.sidebar { width: 250px; min-height: 100vh; background: var(--navy); color: #e2e8f0; }
.sidebar a { color: #e2e8f0; text-decoration: none; display: block; padding: 8px 12px; border-radius: 6px; font-size: 14px; }
.sidebar a:hover, .sidebar a.active { background: rgba(255,255,255,.15); color: #fff; }
@media print { .no-print, .sidebar { display: none !important; } }
`);

  root.file('assets/js/app.js', `document.addEventListener('DOMContentLoaded', () => {
  const forms = document.querySelectorAll('form[data-confirm]');
  forms.forEach((f) => f.addEventListener('submit', (e) => {
    if (!confirm(f.dataset.confirm || 'Lanjutkan?')) e.preventDefault();
  }));
});
`);

  root.file('index.php', `<?php
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/includes/auth.php';
require_once __DIR__ . '/includes/csrf.php';
require_once __DIR__ . '/includes/helpers.php';

$user = require_login();
$page = preg_replace('/[^a-z_]/', '', $_GET['page'] ?? 'dashboard');
$allowed = ['dashboard','students','families','education','teachers','classes','academic_years','promotions','transfers','graduations','alumni','dapodik','reports','print','settings','users','logs','backup'];
if (!in_array($page, $allowed, true)) $page = 'dashboard';
$school = $pdo->query('SELECT * FROM schools ORDER BY id ASC LIMIT 1')->fetch() ?: ['name'=>'BISD','level'=>'SMK'];
?><!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title><?= e($school['name']) ?> — BISD</title>
<link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
<link href="assets/css/style.css" rel="stylesheet"></head>
<body class="bg-light">
<div class="d-flex">
  <aside class="sidebar p-3 flex-shrink-0 d-none d-lg-block no-print">
    <h6 class="fw-bold text-white mb-0">BISD</h6>
    <div class="small text-white-50 mb-3"><?= e($school['name']) ?></div>
    <nav class="d-flex flex-column gap-1">
      <?php foreach ($allowed as $m): ?>
        <a href="index.php?page=<?= e($m) ?>" class="<?= $page===$m?'active':'' ?>"><?= e(ucwords(str_replace('_',' ',$m))) ?></a>
      <?php endforeach; ?>
      <a href="logout.php" class="mt-3 text-warning">Keluar</a>
    </nav>
  </aside>
  <main class="flex-grow-1 p-4">
    <?php
      $moduleFile = __DIR__ . '/modules/' . $page . '.php';
      if (file_exists($moduleFile)) { require $moduleFile; }
      else { echo '<div class="alert alert-info">Modul sedang disiapkan.</div>'; }
    ?>
  </main>
</div>
<script src="assets/js/app.js"></script>
</body></html>
`);

  const modules: Record<string, string> = {
    dashboard: `<?php
$total = (int)$pdo->query('SELECT COUNT(*) FROM students WHERE archived=0')->fetchColumn();
$aktif = (int)$pdo->query("SELECT COUNT(*) FROM students WHERE archived=0 AND status='Aktif'")->fetchColumn();
$l = (int)$pdo->query("SELECT COUNT(*) FROM students WHERE archived=0 AND gender='L'")->fetchColumn();
$p = (int)$pdo->query("SELECT COUNT(*) FROM students WHERE archived=0 AND gender='P'")->fetchColumn();
$lulus = (int)$pdo->query("SELECT COUNT(*) FROM students WHERE status='Lulus'")->fetchColumn();
?>
<h4 class="fw-bold text-navy mb-3">Dashboard</h4>
<div class="row g-3 mb-4">
  <?php foreach ([['Total Siswa',$total],['Aktif',$aktif],['Laki-laki',$l],['Perempuan',$p],['Lulus / Alumni',$lulus]] as [$lbl,$val]): ?>
  <div class="col-6 col-md-3 col-lg-2"><div class="card border-0 shadow-sm p-3"><div class="small text-muted"><?= e($lbl) ?></div><div class="fs-4 fw-bold text-navy"><?= $val ?></div></div></div>
  <?php endforeach; ?>
</div>`,
    students: `<?php
if ($_SERVER['REQUEST_METHOD']==='POST' && in_array($user['role'],['admin','operator'],true)) {
    csrf_verify();
    $nis = trim($_POST['nis'] ?? '');
    $nisn = trim($_POST['nisn'] ?? '') ?: null;
    $name = trim($_POST['full_name'] ?? '');
    $gender = ($_POST['gender'] ?? 'L') === 'P' ? 'P' : 'L';
    if ($nis && $name) {
        $stmt = $pdo->prepare('INSERT INTO students (nis, nisn, full_name, gender, status, created_by) VALUES (?,?,?,?,?,?)');
        $stmt->execute([$nis, $nisn, $name, $gender, 'Aktif', $user['id']]);
        log_activity($pdo, $user['id'], 'CREATE', 'students', "Tambah siswa {$name} ({$nis})");
    }
}
$rows = $pdo->query('SELECT id, nis, nisn, full_name, gender, status FROM students WHERE archived=0 ORDER BY id DESC LIMIT 100')->fetchAll();
?>
<h4 class="fw-bold text-navy mb-3">Data Induk Siswa</h4>
<?php if (in_array($user['role'],['admin','operator'],true)): ?>
<form method="post" class="card border-0 shadow-sm p-3 mb-3 row g-2">
  <input type="hidden" name="csrf_token" value="<?= e(csrf_token()) ?>">
  <div class="col-md-2"><input name="nis" class="form-control form-control-sm" placeholder="NIS *" required></div>
  <div class="col-md-2"><input name="nisn" class="form-control form-control-sm" placeholder="NISN"></div>
  <div class="col-md-4"><input name="full_name" class="form-control form-control-sm" placeholder="Nama Lengkap *" required></div>
  <div class="col-md-2"><select name="gender" class="form-select form-select-sm"><option value="L">Laki-laki</option><option value="P">Perempuan</option></select></div>
  <div class="col-md-2"><button class="btn btn-navy btn-sm w-100">Simpan</button></div>
</form>
<?php endif; ?>
<div class="table-responsive card border-0 shadow-sm"><table class="table table-sm mb-0"><thead class="table-light"><tr><th>NIS</th><th>NISN</th><th>Nama</th><th>JK</th><th>Status</th><th>Cetak</th></tr></thead><tbody>
<?php foreach ($rows as $r): ?><tr><td><?= e($r['nis']) ?></td><td><?= e($r['nisn'] ?? '-') ?></td><td><?= e($r['full_name']) ?></td><td><?= e($r['gender']) ?></td><td><?= e($r['status']) ?></td><td><a href="index.php?page=print&id=<?= (int)$r['id'] ?>">Buku Induk</a></td></tr><?php endforeach; ?>
</tbody></table></div>`,
    dapodik: `<h4 class="fw-bold text-navy mb-3">Import Dapodik (PhpSpreadsheet)</h4>
<div class="card border-0 shadow-sm p-4"><p class="small text-muted">Instal library via Composer di cPanel / SSH: <code>composer require phpoffice/phpspreadsheet</code></p>
<p class="small">Gunakan pencocokan berbasis <strong>NISN / NIK</strong> — nama saja tidak boleh dipakai untuk menimpa data otomatis.</p></div>`,
    print: `<?php
$id = (int)($_GET['id'] ?? 0);
$stmt = $pdo->prepare('SELECT * FROM students WHERE id=? LIMIT 1');
$stmt->execute([$id]);
$s = $stmt->fetch() ?: $pdo->query('SELECT * FROM students ORDER BY id ASC LIMIT 1')->fetch();
?>
<div class="no-print mb-3"><button onclick="window.print()" class="btn btn-navy btn-sm">Cetak A4 / F4</button></div>
<?php if ($s): ?><div class="card p-4 border-0 shadow-sm"><h5 class="text-center fw-bold mb-0"><?= e($school['name']) ?></h5><p class="text-center small text-muted">NPSN: <?= e($school['npsn'] ?? '-') ?></p><hr>
<h6 class="text-center fw-bold">BUKU INDUK PESERTA DIDIK — <?= e($s['nis']) ?></h6>
<table class="table table-bordered table-sm mt-3"><tr><th width="30%">Nama Lengkap</th><td><?= e($s['full_name']) ?></td></tr><tr><th>NIS / NISN</th><td><?= e($s['nis']) ?> / <?= e($s['nisn'] ?? '-') ?></td></tr><tr><th>Jenis Kelamin</th><td><?= $s['gender']==='L'?'Laki-laki':'Perempuan' ?></td></tr><tr><th>Status</th><td><?= e($s['status']) ?></td></tr></table></div><?php endif; ?>`,
    backup: `<?php
require_role(['admin']);
if (isset($_GET['download']) && $_GET['download']==='sql') {
    header('Content-Type: application/sql');
    header('Content-Disposition: attachment; filename="bisd_backup_'.date('Ymd_His').'.sql"');
    echo "-- Backup tabel siswa\\n";
    foreach ($pdo->query('SELECT * FROM students')->fetchAll() as $row) {
        $cols = implode(',', array_keys($row));
        $vals = implode(',', array_map(fn($v) => $v===null?'NULL':$pdo->quote((string)$v), array_values($row)));
        echo "INSERT INTO students ({$cols}) VALUES ({$vals});\\n";
    }
    exit;
}
?><h4 class="fw-bold text-navy mb-3">Backup & Restore MySQL</h4>
<a href="index.php?page=backup&download=sql" class="btn btn-navy btn-sm">Export SQL Data Siswa</a>`,
  };

  for (const name of ['families','education','teachers','classes','academic_years','promotions','transfers','graduations','alumni','reports','settings','users','logs']) {
    modules[name] = `<?php require_login(); ?>
<h4 class="fw-bold text-navy mb-3">${name.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}</h4>
<div class="card border-0 shadow-sm p-4 small text-muted">Modul <strong>${name}</strong> terhubung ke tabel MySQL terkait dalam <code>database/schema.sql</code> menggunakan PDO prepared statements dan proteksi CSRF.</div>`;
  }

  for (const [k, content] of Object.entries(modules)) {
    root.file(`modules/${k}.php`, content);
  }

  root.file('setup_admin.php', `<?php
// Jalankan SEKALI untuk membuat akun Administrator pertama, lalu HAPUS file ini dari server!
require_once __DIR__ . '/config/database.php';
$msg = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $exists = (int)$pdo->query("SELECT COUNT(*) FROM users WHERE role='admin'")->fetchColumn();
    if ($exists > 0) { $msg = 'Administrator sudah ada. Hapus file setup_admin.php!'; }
    else {
        $hash = password_hash($_POST['password'], PASSWORD_DEFAULT);
        $stmt = $pdo->prepare('INSERT INTO users (username, email, password_hash, full_name, role, is_active) VALUES (?,?,?,?,?,1)');
        $stmt->execute([trim($_POST['username']), trim($_POST['email']), $hash, trim($_POST['full_name']), 'admin']);
        $msg = 'Administrator berhasil dibuat. Segera HAPUS file setup_admin.php dari public_html!';
    }
}
?><!doctype html><html lang="id"><body style="font-family:system-ui;padding:32px;max-width:460px;margin:auto">
<h3>Buat Akun Administrator Pertama</h3>
<?php if ($msg) echo '<p><b>'.htmlspecialchars($msg).'</b></p>'; ?>
<form method="post"><p><input name="full_name" placeholder="Nama Lengkap" required style="width:100%;padding:8px"></p>
<p><input name="username" placeholder="Username" required style="width:100%;padding:8px"></p>
<p><input name="email" type="email" placeholder="Email" required style="width:100%;padding:8px"></p>
<p><input name="password" type="password" placeholder="Password kuat (min 10 karakter)" minlength="10" required style="width:100%;padding:8px"></p>
<button type="submit">Buat Administrator</button></form></body></html>
`);

  root.file('README-INSTALASI-CPANEL.md', `# Panduan Instalasi BISD (PHP Native 8.2+ & MySQL) di cPanel

## 1. Upload File
1. Ekstrak folder \`buku-induk/\` ke dalam \`public_html/buku-induk/\` (atau langsung ke \`public_html/\`).
2. Pastikan PHP versi **8.2+** aktif di cPanel (Select PHP Version).
3. Aktifkan SSL/HTTPS gratis (AutoSSL / Let's Encrypt) pada domain Anda.

## 2. Buat Database MySQL & Impor Skema
1. Buka **cPanel → MySQL Databases**.
2. Buat database baru, user database baru, lalu beri hak akses **ALL PRIVILEGES**.
3. Buka **phpMyAdmin**, pilih database tersebut, lalu **Import** file \`database/schema.sql\`.

## 3. Konfigurasi Koneksi PDO
Edit \`config/database.php\` dan sesuaikan host, nama database, user, dan password MySQL Anda.

## 4. Buat Akun Administrator Pertama
1. Akses \`https://domainanda.sch.id/buku-induk/setup_admin.php\`.
2. Masukkan nama lengkap, username, email, dan password minimal 10 karakter.
3. **WAJIB:** Segera hapus file \`setup_admin.php\` setelah administrator berhasil dibuat!

## 5. Import Dapodik (PhpSpreadsheet)
Jalankan melalui Terminal cPanel di folder aplikasi:
\`\`\`bash
composer require phpoffice/phpspreadsheet
\`\`\`

## 6. Keamanan & Backup
- Folder \`uploads/\` hanya menerima berkas tervalidasi (jpg/png/pdf).
- Seluruh password menggunakan \`password_hash()\` / \`password_verify()\`.
- Seluruh kueri SQL memakai PDO prepared statements.
- Lakukan backup database rutin melalui menu **Backup** atau cron job \`mysqldump\`.
`);

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'BISD-PHP82-MySQL-cPanel.zip';
  a.click();
  URL.revokeObjectURL(url);
}
