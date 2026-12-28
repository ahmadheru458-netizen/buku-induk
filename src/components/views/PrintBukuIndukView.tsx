import React, { useEffect, useMemo, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { useAppData } from '../../contexts/AppDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { fetchStudentBundle } from '../../lib/firestoreService';
import { getLocalFile } from '../../lib/localFiles';
import { DEFAULT_LOGO, formatDateId, isSafeHttpUrl } from '../../lib/validation';
import type { StudentBundle } from '../../types/bisd';
import { inputCls, labelCls, primaryBtnCls, secondaryBtnCls, SectionHeader } from '../ui/Common';

type PrintScope = 'single' | 'class' | 'all';

export function PrintBukuIndukView({ initialStudentId }: { initialStudentId?: string }) {
  const { school, students, classes, notify } = useAppData();
  const { canReadPII } = useAuth();

  const [scope, setScope] = useState<PrintScope>('single');
  const [studentId, setStudentId] = useState<string>(initialStudentId || '');
  const [classId, setClassId] = useState<string>('');
  const [paperSize, setPaperSize] = useState<'A4' | 'F4'>(school.printFormat || 'A4');
  const [bundles, setBundles] = useState<StudentBundle[]>([]);
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialStudentId) {
      setScope('single');
      setStudentId(initialStudentId);
    } else if (!studentId && students.length > 0) {
      setStudentId(students[0].id);
    }
  }, [initialStudentId, students, studentId]);

  const targetStudents = useMemo(() => {
    if (scope === 'single') {
      const s = students.find((x) => x.id === studentId);
      return s ? [s] : [];
    }
    if (scope === 'class') {
      return students.filter((s) => !s.archived && s.currentClassId === classId);
    }
    return students.filter((s) => !s.archived).slice(0, 40);
  }, [scope, studentId, classId, students]);

  useEffect(() => {
    if (targetStudents.length === 0) {
      setBundles([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    Promise.all(targetStudents.map((s) => fetchStudentBundle(s, canReadPII)))
      .then(async (res) => {
        if (cancelled) return;
        setBundles(res);
        const photoMap: Record<string, string> = {};
        for (const b of res) {
          if (b.student.photoUrl?.startsWith('idb://')) {
            const f = await getLocalFile(b.student.photoUrl.replace('idb://', ''));
            if (f) photoMap[b.student.id] = f.dataUrl;
          } else if (isSafeHttpUrl(b.student.photoUrl)) {
            photoMap[b.student.id] = b.student.photoUrl!;
          }
        }
        if (!cancelled) setPhotos(photoMap);
      })
      .catch(() => {
        if (!cancelled) notify('error', 'Gagal memuat detail buku induk untuk dicetak.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [targetStudents, canReadPII, notify]);

  const logoSrc = isSafeHttpUrl(school.logoUrl) ? school.logoUrl! : DEFAULT_LOGO;
  const printDateStr = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const handlePrintPdf = () => {
    if (bundles.length === 0) return;
    const format: [number, number] | string = paperSize === 'F4' ? [215, 330] : 'a4';
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format });

    bundles.forEach((b, index) => {
      if (index > 0) doc.addPage(format, 'portrait');
      const s = b.student;
      doc.setFontSize(13);
      doc.text(school.name.toUpperCase(), 105, 16, { align: 'center' });
      doc.setFontSize(8.5);
      doc.text(`${school.address || ''} · NPSN: ${school.npsn || '-'} · Telp: ${school.phone || '-'}`, 105, 21, { align: 'center' });
      doc.line(14, 24, 196, 24);
      doc.setFontSize(11);
      doc.text(`BUKU INDUK PESERTA DIDIK — NIS: ${s.nis}`, 105, 31, { align: 'center' });

      autoTable(doc, {
        startY: 36,
        theme: 'grid',
        styles: { fontSize: 8, cellPadding: 1.8 },
        headStyles: { fillColor: [15, 41, 77] },
        head: [['1. Identitas Peserta Didik', 'Keterangan']],
        body: [
          ['NIS / NISN / NIK', `${s.nis} / ${s.nisn || '-'} / ${s.nik || '-'}`],
          ['Nama Lengkap', s.fullName],
          ['Jenis Kelamin', s.gender === 'L' ? 'Laki-laki' : 'Perempuan'],
          ['Tempat, Tanggal Lahir', `${s.birthPlace || '-'}, ${formatDateId(s.birthDate)}`],
          ['Agama / Kewarganegaraan', `${s.religion || '-'} / ${s.nationality || 'Indonesia'}`],
          ['Alamat Lengkap', s.address || '-'],
          ['Telepon / Email', `${s.phone || '-'} / ${s.email || '-'}`],
        ],
      });

      const after1 = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;
      autoTable(doc, {
        startY: after1,
        theme: 'grid',
        styles: { fontSize: 8, cellPadding: 1.8 },
        headStyles: { fillColor: [15, 41, 77] },
        head: [['2. Orang Tua & Wali', 'Ayah', 'Ibu']],
        body: [
          ['Nama', b.family?.fatherName || '-', b.family?.motherName || '-'],
          ['Pendidikan / Pekerjaan', `${b.family?.fatherEducation || '-'} / ${b.family?.fatherOccupation || '-'}`, `${b.family?.motherEducation || '-'} / ${b.family?.motherOccupation || '-'}`],
          ['Telepon / Status', `${b.family?.fatherPhone || '-'} (${b.family?.fatherStatus || '-'})`, `${b.family?.motherPhone || '-'} (${b.family?.motherStatus || '-'})`],
          ['Wali', `${b.family?.guardianName || '-'} (${b.family?.guardianRelation || '-'})`, b.family?.guardianPhone || '-'],
        ],
      });

      const after2 = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;
      autoTable(doc, {
        startY: after2,
        theme: 'grid',
        styles: { fontSize: 8, cellPadding: 1.8 },
        headStyles: { fillColor: [15, 41, 77] },
        head: [['3. Pendidikan & 4. Kesehatan / Prestasi', 'Keterangan']],
        body: [
          ['Sekolah Asal / NPSN', `${b.education?.originSchool || '-'} / ${b.education?.originNpsn || '-'}`],
          ['Tanggal Diterima / Jalur', `${formatDateId(b.education?.acceptedDate)} / ${b.education?.admissionPath || '-'}`],
          ['Golongan Darah / TB / BB', `${b.health?.bloodType || '-'} / ${b.health?.heightCm || '-'} cm / ${b.health?.weightKg || '-'} kg`],
          ['Riwayat Penyakit / Khusus', `${b.health?.illnessHistory || '-'} / ${b.health?.specialNeeds || '-'}`],
          ['Jumlah Prestasi Tercatat', `${b.achievements.length} prestasi`],
        ],
      });

      const after3 = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;
      autoTable(doc, {
        startY: after3,
        theme: 'grid',
        styles: { fontSize: 8, cellPadding: 1.8 },
        headStyles: { fillColor: [15, 41, 77] },
        head: [['5. Riwayat Kelas', 'Tahun Pelajaran', 'Status']],
        body:
          b.enrollments.length > 0
            ? b.enrollments.map((e) => [e.className || e.classId, e.academicYearName || e.academicYearId, e.status])
            : [['Belum ada riwayat kelas', '-', '-']],
      });

      const after4 = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;
      autoTable(doc, {
        startY: after4,
        theme: 'grid',
        styles: { fontSize: 8, cellPadding: 1.8 },
        headStyles: { fillColor: [15, 41, 77] },
        head: [['6. Mutasi & Kelulusan', 'Keterangan']],
        body: [
          ['Mutasi Tercatat', b.transfers.length > 0 ? b.transfers.map((t) => `${t.type}: ${t.schoolName} (${t.transferDate})`).join('; ') : '-'],
          ['Kelulusan / Ijazah / SKL', b.graduation ? `Tahun ${b.graduation.graduationYear} · Ijazah: ${b.graduation.certificateNumber || '-'} · SKL: ${b.graduation.sklNumber || '-'}` : '-'],
        ],
      });

      const sigY = Math.min(paperSize === 'F4' ? 290 : 255, (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 14);
      doc.setFontSize(8.5);
      doc.text(`${school.districtCity || 'Kota'}, ${printDateStr}`, 140, sigY);
      doc.text('Kepala Sekolah,', 140, sigY + 5);
      doc.text(school.principalName || '.........................', 140, sigY + 23);
      doc.text(`NIP. ${school.principalNip || '.........................'}`, 140, sigY + 28);
      doc.setFontSize(7.5);
      doc.text(`Halaman ${index + 1} dari ${bundles.length}`, 14, paperSize === 'F4' ? 320 : 287);
    });

    doc.save(`buku_induk_${scope}_${paperSize}.pdf`);
  };

  const handleExportExcel = () => {
    const ws = XLSX.utils.aoa_to_sheet([
      ['NIS', 'NISN', 'Nama', 'JK', 'Tempat Lahir', 'Tanggal Lahir', 'Ayah', 'Ibu', 'Sekolah Asal', 'Status', 'Tahun Lulus', 'No. Ijazah'],
      ...bundles.map((b) => [
        b.student.nis,
        b.student.nisn || '',
        b.student.fullName,
        b.student.gender,
        b.student.birthPlace || '',
        b.student.birthDate || '',
        b.family?.fatherName || '',
        b.family?.motherName || '',
        b.education?.originSchool || '',
        b.student.status,
        b.graduation?.graduationYear || '',
        b.graduation?.certificateNumber || '',
      ]),
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Buku Induk');
    XLSX.writeFile(wb, `buku_induk_${scope}.xlsx`);
  };

  return (
    <div>
      <div className="no-print">
        <SectionHeader
          title="Cetak Buku Induk Siswa"
          description="Dokumen formal enam bagian (Identitas, Keluarga, Pendidikan, Kesehatan & Prestasi, Riwayat Kelas, Mutasi & Kelulusan) dengan kop sekolah, tanda tangan, dan format A4/F4."
          actions={
            <>
              <button type="button" onClick={handleExportExcel} disabled={bundles.length === 0} className={secondaryBtnCls}>
                <FileSpreadsheet className="h-4 w-4" />
                Excel
              </button>
              <button type="button" onClick={handlePrintPdf} disabled={bundles.length === 0} className={secondaryBtnCls}>
                <FileText className="h-4 w-4" />
                Unduh PDF
              </button>
              <button type="button" onClick={() => window.print()} disabled={bundles.length === 0} className={primaryBtnCls}>
                <Printer className="h-4 w-4" />
                Cetak ({paperSize})
              </button>
            </>
          }
        />

        <div className="mb-6 grid grid-cols-1 md:grid-cols-4 gap-4 rounded-xl border border-slate-200 bg-white p-4">
          <div>
            <label className={labelCls}>Cakupan Cetak</label>
            <select value={scope} onChange={(e) => setScope(e.target.value as PrintScope)} className={inputCls}>
              <option value="single">Per Siswa</option>
              <option value="class">Per Kelas / Rombel</option>
              <option value="all">Massal (Maks. 40 siswa/sesi)</option>
            </select>
          </div>
          {scope === 'single' && (
            <div className="md:col-span-2">
              <label className={labelCls}>Pilih Siswa</label>
              <select value={studentId} onChange={(e) => setStudentId(e.target.value)} className={inputCls}>
                {students.map((s) => <option key={s.id} value={s.id}>{s.nis} — {s.fullName}</option>)}
              </select>
            </div>
          )}
          {scope === 'class' && (
            <div className="md:col-span-2">
              <label className={labelCls}>Pilih Kelas</label>
              <select value={classId} onChange={(e) => setClassId(e.target.value)} className={inputCls}>
                <option value="">Pilih kelas...</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          )}
          {scope === 'all' && <div className="md:col-span-2 flex items-end text-xs text-slate-500 pb-2">Menampilkan hingga 40 siswa aktif/arsip pertama untuk menjaga performa cetak.</div>}
          <div>
            <label className={labelCls}>Ukuran Kertas</label>
            <select value={paperSize} onChange={(e) => setPaperSize(e.target.value as 'A4' | 'F4')} className={inputCls}>
              <option value="A4">A4 (210 × 297 mm)</option>
              <option value="F4">F4 / Folio (215 × 330 mm)</option>
            </select>
          </div>
        </div>
      </div>

      {loading && <p className="py-12 text-center text-sm text-slate-500 no-print">Menyiapkan pratinjau dokumen buku induk...</p>}

      {!loading && bundles.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 no-print">
          Pilih siswa atau kelas yang memiliki data untuk menampilkan pratinjau buku induk.
        </div>
      )}

      <div className="space-y-8">
        {bundles.map((b, pageIdx) => {
          const s = b.student;
          return (
            <article
              key={s.id}
              className="print-sheet print-page-break mx-auto max-w-[210mm] rounded-xl border border-slate-200 bg-white p-8 text-slate-900 shadow-sm"
            >
              {/* Kop Sekolah */}
              <div className="flex items-center gap-4 border-b-2 border-navy-900 pb-3 mb-5">
                <img src={logoSrc} alt="Logo" referrerPolicy="no-referrer" className="h-16 w-16 object-contain shrink-0" />
                <div className="flex-1 text-center">
                  <p className="text-xs font-medium text-slate-600">{school.foundationName || `JENJANG ${school.level} · ${school.status.toUpperCase()}`}</p>
                  <h2 className="text-xl font-bold text-navy-900 tracking-tight">{school.name.toUpperCase()}</h2>
                  <p className="text-xs text-slate-600">{school.address || ''} {school.districtCity ? `· ${school.districtCity}` : ''}</p>
                  <p className="text-[11px] text-slate-500">NPSN: {school.npsn || '—'} · Telp: {school.phone || '—'} · Email: {school.email || '—'}</p>
                </div>
              </div>

              <div className="text-center mb-4">
                <h3 className="text-sm font-bold tracking-wide text-navy-900">LEMBAR BUKU INDUK PESERTA DIDIK</h3>
                <p className="text-xs font-mono text-slate-600 tabular-nums">NIS: {s.nis} · NISN: {s.nisn || '—'}</p>
              </div>

              {/* Section 1 */}
              <section className="mb-4 print-avoid-break">
                <h4 className="bg-navy-900 text-white px-3 py-1 text-xs font-semibold">1. IDENTITAS PESERTA DIDIK</h4>
                <div className="grid grid-cols-12 border border-slate-300 border-t-0">
                  <div className="col-span-9 divide-y divide-slate-200 text-xs">
                    {[
                      ['Nama Lengkap / Panggilan', `${s.fullName}${s.nickname ? ` (${s.nickname})` : ''}`],
                      ['NIS / NISN / NIK', `${s.nis} / ${s.nisn || '—'} / ${s.nik || '—'}`],
                      ['Jenis Kelamin', s.gender === 'L' ? 'Laki-laki' : 'Perempuan'],
                      ['Tempat, Tanggal Lahir', `${s.birthPlace || '—'}, ${formatDateId(s.birthDate)}`],
                      ['Agama / Kewarganegaraan', `${s.religion || '—'} / ${s.nationality || 'Indonesia'}`],
                      ['Anak ke / Jumlah Saudara', `${s.childOrder ?? '—'} / ${s.siblingsCount ?? '—'}`],
                      ['Alamat Lengkap', s.address || '—'],
                      ['Telepon / Email', `${s.phone || '—'} / ${s.email || '—'}`],
                    ].map(([k, v]) => (
                      <div key={k} className="grid grid-cols-12 px-3 py-1.5">
                        <span className="col-span-5 text-slate-600">{k}</span>
                        <span className="col-span-7 font-medium text-slate-900">: {v}</span>
                      </div>
                    ))}
                  </div>
                  <div className="col-span-3 flex items-center justify-center border-l border-slate-300 p-3">
                    {photos[s.id] ? (
                      <img src={photos[s.id]} alt={s.fullName} referrerPolicy="no-referrer" className="h-32 w-24 object-cover border border-slate-300" />
                    ) : (
                      <div className="h-32 w-24 border border-dashed border-slate-300 flex items-center justify-center text-[10px] text-slate-400">Pas Foto 3x4</div>
                    )}
                  </div>
                </div>
              </section>

              {/* Section 2 */}
              <section className="mb-4 print-avoid-break">
                <h4 className="bg-navy-900 text-white px-3 py-1 text-xs font-semibold">2. KETERANGAN ORANG TUA / WALI</h4>
                <table className="w-full border-collapse border border-slate-300 text-xs">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-300 px-2.5 py-1 text-left w-1/4">Uraian</th>
                      <th className="border border-slate-300 px-2.5 py-1 text-left w-3/8">Ayah Kandung</th>
                      <th className="border border-slate-300 px-2.5 py-1 text-left w-3/8">Ibu Kandung</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr><td className="border border-slate-300 px-2.5 py-1">Nama</td><td className="border border-slate-300 px-2.5 py-1">{b.family?.fatherName || '—'}</td><td className="border border-slate-300 px-2.5 py-1">{b.family?.motherName || '—'}</td></tr>
                    <tr><td className="border border-slate-300 px-2.5 py-1">NIK</td><td className="border border-slate-300 px-2.5 py-1 font-mono">{b.family?.fatherNik || '—'}</td><td className="border border-slate-300 px-2.5 py-1 font-mono">{b.family?.motherNik || '—'}</td></tr>
                    <tr><td className="border border-slate-300 px-2.5 py-1">Pendidikan / Pekerjaan</td><td className="border border-slate-300 px-2.5 py-1">{b.family?.fatherEducation || '—'} / {b.family?.fatherOccupation || '—'}</td><td className="border border-slate-300 px-2.5 py-1">{b.family?.motherEducation || '—'} / {b.family?.motherOccupation || '—'}</td></tr>
                    <tr><td className="border border-slate-300 px-2.5 py-1">Penghasilan / Telepon</td><td className="border border-slate-300 px-2.5 py-1">{b.family?.fatherIncome || '—'} / {b.family?.fatherPhone || '—'}</td><td className="border border-slate-300 px-2.5 py-1">{b.family?.motherIncome || '—'} / {b.family?.motherPhone || '—'}</td></tr>
                    <tr><td className="border border-slate-300 px-2.5 py-1">Wali (Hubungan)</td><td colSpan={2} className="border border-slate-300 px-2.5 py-1">{b.family?.guardianName || '—'}{b.family?.guardianRelation ? ` (${b.family.guardianRelation})` : ''} · Telp: {b.family?.guardianPhone || '—'}</td></tr>
                  </tbody>
                </table>
              </section>

              {/* Section 3 */}
              <section className="mb-4 print-avoid-break">
                <h4 className="bg-navy-900 text-white px-3 py-1 text-xs font-semibold">3. PENDIDIKAN SEBELUMNYA & PENERIMAAN</h4>
                <div className="grid grid-cols-2 border border-slate-300 border-t-0 text-xs">
                  <div className="px-3 py-1.5 border-b border-r border-slate-200"><span className="text-slate-600">Sekolah Asal:</span> <strong>{b.education?.originSchool || '—'}</strong></div>
                  <div className="px-3 py-1.5 border-b border-slate-200"><span className="text-slate-600">NPSN Asal:</span> <strong>{b.education?.originNpsn || '—'}</strong></div>
                  <div className="px-3 py-1.5 border-b border-r border-slate-200"><span className="text-slate-600">No. / Tgl Ijazah:</span> <strong>{b.education?.diplomaNumber || '—'} ({formatDateId(b.education?.diplomaDate)})</strong></div>
                  <div className="px-3 py-1.5 border-b border-slate-200"><span className="text-slate-600">Tanggal Diterima:</span> <strong>{formatDateId(b.education?.acceptedDate)}</strong></div>
                  <div className="px-3 py-1.5 border-r border-slate-200"><span className="text-slate-600">Jalur / No. Daftar:</span> <strong>{b.education?.admissionPath || '—'} / {b.education?.registrationNumber || '—'}</strong></div>
                  <div className="px-3 py-1.5"><span className="text-slate-600">Kelas Awal / Thn Masuk:</span> <strong>{b.education?.initialClass || s.initialClassName || '—'} / {s.entryYear || '—'}</strong></div>
                </div>
              </section>

              {/* Section 4 */}
              <section className="mb-4 print-avoid-break">
                <h4 className="bg-navy-900 text-white px-3 py-1 text-xs font-semibold">4. KESEHATAN & PRESTASI</h4>
                <div className="border border-slate-300 border-t-0 px-3 py-2 text-xs space-y-1">
                  <p>Golongan Darah: <strong>{b.health?.bloodType || '—'}</strong> · Tinggi: <strong>{b.health?.heightCm ?? '—'} cm</strong> · Berat: <strong>{b.health?.weightKg ?? '—'} kg</strong></p>
                  <p>Riwayat Penyakit: <strong>{b.health?.illnessHistory || 'Tidak ada'}</strong> · Kelainan/Kebutuhan Khusus: <strong>{b.health?.specialNeeds || b.health?.physicalDisability || 'Tidak ada'}</strong></p>
                  <p>Prestasi: <strong>{b.achievements.length > 0 ? b.achievements.map((a) => `${a.activity} (${a.rank || ''} ${a.level || ''} ${a.year || ''})`).join('; ') : 'Belum ada catatan prestasi'}</strong></p>
                </div>
              </section>

              {/* Section 5 */}
              <section className="mb-4 print-avoid-break">
                <h4 className="bg-navy-900 text-white px-3 py-1 text-xs font-semibold">5. RIWAYAT PENEMPATAN KELAS</h4>
                <table className="w-full border-collapse border border-slate-300 text-xs">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-300 px-2.5 py-1 text-left">Kelas / Rombel</th>
                      <th className="border border-slate-300 px-2.5 py-1 text-left">Tahun Pelajaran</th>
                      <th className="border border-slate-300 px-2.5 py-1 text-left">Tanggal</th>
                      <th className="border border-slate-300 px-2.5 py-1 text-left">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {b.enrollments.length === 0 ? (
                      <tr><td colSpan={4} className="border border-slate-300 px-2.5 py-1.5 text-center text-slate-500">Belum ada riwayat kelas.</td></tr>
                    ) : b.enrollments.map((e) => (
                      <tr key={e.id}>
                        <td className="border border-slate-300 px-2.5 py-1">{e.className || e.classId}</td>
                        <td className="border border-slate-300 px-2.5 py-1">{e.academicYearName || e.academicYearId}</td>
                        <td className="border border-slate-300 px-2.5 py-1 tabular-nums">{e.startDate || '—'}</td>
                        <td className="border border-slate-300 px-2.5 py-1">{e.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              {/* Section 6 */}
              <section className="mb-6 print-avoid-break">
                <h4 className="bg-navy-900 text-white px-3 py-1 text-xs font-semibold">6. MUTASI & KELULUSAN</h4>
                <div className="border border-slate-300 border-t-0 px-3 py-2 text-xs space-y-1">
                  <p>Mutasi: <strong>{b.transfers.length > 0 ? b.transfers.map((t) => `Mutasi ${t.type} — ${t.schoolName} (${formatDateId(t.transferDate)}, No. ${t.letterNumber || '-'})`).join('; ') : 'Tidak ada'}</strong></p>
                  <p>Kelulusan: <strong>{b.graduation ? `Lulus Tahun ${b.graduation.graduationYear} (${formatDateId(b.graduation.graduationDate)}) · No. Ijazah: ${b.graduation.certificateNumber || '—'} · No. SKL: ${b.graduation.sklNumber || '—'}` : 'Belum lulus / Masih aktif'}</strong></p>
                </div>
              </section>

              {/* Signature & Footer */}
              <div className="flex items-end justify-between text-xs mt-8 print-avoid-break">
                <div className="text-[11px] text-slate-500 tabular-nums">
                  <p>Dicetak pada: {printDateStr}</p>
                  <p>Halaman {pageIdx + 1} dari {bundles.length} · Format {paperSize}</p>
                </div>
                <div className="text-center min-w-[220px]">
                  <p>{school.districtCity || 'Kota'}, {printDateStr}</p>
                  <p className="mt-1">Kepala Sekolah,</p>
                  <div className="h-14" />
                  <p className="font-bold underline">{school.principalName || '.........................'}</p>
                  <p className="font-mono text-[11px] tabular-nums">NIP. {school.principalNip || '.........................'}</p>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
