import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { useAppData } from '../../contexts/AppDataContext';
import { csvCell } from '../../lib/validation';
import { inputCls, primaryBtnCls, secondaryBtnCls, SectionHeader } from '../ui/Common';

type ReportType =
  | 'all'
  | 'aktif'
  | 'kelas'
  | 'gender'
  | 'tahun_masuk'
  | 'pindahan'
  | 'lulus'
  | 'keluar'
  | 'kelengkapan'
  | 'alumni';

export function ReportsView() {
  const { school, students, classes, graduations } = useAppData();
  const [reportType, setReportType] = useState<ReportType>('all');
  const [filterClass, setFilterClass] = useState('');

  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c.name])), [classes]);
  const gradMap = useMemo(() => new Map(graduations.map((g) => [g.studentId, g])), [graduations]);

  const tableData = useMemo((): { title: string; headers: string[]; rows: string[][] } => {
    const base = students.filter((s) => !s.archived);
    if (reportType === 'aktif') {
      const list = base.filter((s) => s.status === 'Aktif');
      return {
        title: 'Laporan Siswa Aktif',
        headers: ['NIS', 'NISN', 'Nama Lengkap', 'JK', 'Kelas', 'Tahun Masuk'],
        rows: list.map((s) => [s.nis, s.nisn || '', s.fullName, s.gender, classMap.get(s.currentClassId || '') || s.initialClassName || '', s.entryYear || '']),
      };
    }
    if (reportType === 'kelas') {
      const list = base.filter((s) => !filterClass || s.currentClassId === filterClass);
      return {
        title: `Laporan Siswa per Kelas${filterClass ? ` (${classMap.get(filterClass) || ''})` : ''}`,
        headers: ['Kelas', 'NIS', 'NISN', 'Nama Lengkap', 'JK', 'Status'],
        rows: list.map((s) => [classMap.get(s.currentClassId || '') || s.initialClassName || '—', s.nis, s.nisn || '', s.fullName, s.gender, s.status]),
      };
    }
    if (reportType === 'gender') {
      const l = base.filter((s) => s.gender === 'L').length;
      const p = base.filter((s) => s.gender === 'P').length;
      return {
        title: 'Rekap Jenis Kelamin',
        headers: ['Kategori', 'Jumlah', 'Persentase'],
        rows: [
          ['Laki-laki', String(l), base.length ? `${Math.round((l / base.length) * 100)}%` : '0%'],
          ['Perempuan', String(p), base.length ? `${Math.round((p / base.length) * 100)}%` : '0%'],
          ['Total', String(base.length), '100%'],
        ],
      };
    }
    if (reportType === 'tahun_masuk') {
      const m = new Map<string, number>();
      base.forEach((s) => {
        const y = s.entryYear || 'Tidak Tercatat';
        m.set(y, (m.get(y) || 0) + 1);
      });
      return {
        title: 'Rekap Tahun Masuk',
        headers: ['Tahun Masuk', 'Jumlah Siswa'],
        rows: Array.from(m.entries()).sort((a, b) => a[0].localeCompare(b[0])).map(([y, c]) => [y, String(c)]),
      };
    }
    if (reportType === 'pindahan') {
      const list = base.filter((s) => s.enrollmentType === 'pindahan' || s.status === 'Pindah');
      return {
        title: 'Laporan Siswa Pindahan',
        headers: ['NIS', 'Nama Lengkap', 'JK', 'Jenis Masuk', 'Status', 'Tahun Masuk'],
        rows: list.map((s) => [s.nis, s.fullName, s.gender, s.enrollmentType, s.status, s.entryYear || '']),
      };
    }
    if (reportType === 'lulus' || reportType === 'alumni') {
      const list = base.filter((s) => s.status === 'Lulus');
      return {
        title: reportType === 'alumni' ? 'Laporan Alumni' : 'Laporan Siswa Lulus',
        headers: ['NIS', 'NISN', 'Nama Lengkap', 'Tahun Lulus', 'No. Ijazah', 'Tujuan Lanjut'],
        rows: list.map((s) => {
          const g = gradMap.get(s.id);
          return [s.nis, s.nisn || '', s.fullName, g?.graduationYear || '', g?.certificateNumber || '', g?.nextInstitution || ''];
        }),
      };
    }
    if (reportType === 'keluar') {
      const list = base.filter((s) => s.status === 'Keluar');
      return {
        title: 'Laporan Siswa Keluar',
        headers: ['NIS', 'Nama Lengkap', 'JK', 'Kelas Terakhir', 'Status'],
        rows: list.map((s) => [s.nis, s.fullName, s.gender, classMap.get(s.currentClassId || '') || s.initialClassName || '', s.status]),
      };
    }
    if (reportType === 'kelengkapan') {
      return {
        title: 'Laporan Kelengkapan Data Siswa',
        headers: ['NIS', 'Nama Lengkap', 'Kelas', 'Skor Kelengkapan', 'Status'],
        rows: base.map((s) => [s.nis, s.fullName, classMap.get(s.currentClassId || '') || '', `${s.completenessScore ?? 0}%`, (s.completenessScore ?? 0) >= 80 ? 'Lengkap' : 'Perlu Dilengkapi']),
      };
    }
    return {
      title: 'Laporan Seluruh Siswa',
      headers: ['NIS', 'NISN', 'Nama Lengkap', 'JK', 'Kelas', 'Status', 'Tahun Masuk'],
      rows: base.map((s) => [s.nis, s.nisn || '', s.fullName, s.gender, classMap.get(s.currentClassId || '') || s.initialClassName || '', s.status, s.entryYear || '']),
    };
  }, [reportType, filterClass, students, classMap, gradMap]);

  const exportCsv = () => {
    const lines = [
      tableData.headers.map(csvCell).join(','),
      ...tableData.rows.map((r) => r.map(csvCell).join(',')),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${tableData.title.toLowerCase().replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportXlsx = () => {
    const ws = XLSX.utils.aoa_to_sheet([tableData.headers, ...tableData.rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Laporan');
    XLSX.writeFile(wb, `${tableData.title.toLowerCase().replace(/\s+/g, '_')}.xlsx`);
  };

  const exportPdf = () => {
    const doc = new jsPDF({ orientation: tableData.headers.length > 5 ? 'landscape' : 'portrait', format: 'a4' });
    doc.setFontSize(13);
    doc.text(school.name, 14, 15);
    doc.setFontSize(10);
    doc.text(tableData.title, 14, 22);
    doc.setFontSize(8);
    doc.text(`Dicetak: ${new Date().toLocaleDateString('id-ID')}`, 14, 27);
    autoTable(doc, {
      startY: 32,
      head: [tableData.headers],
      body: tableData.rows,
      styles: { fontSize: 8 },
      headStyles: { fillColor: [15, 41, 77] },
    });
    doc.save(`${tableData.title.toLowerCase().replace(/\s+/g, '_')}.pdf`);
  };

  return (
    <div>
      <SectionHeader
        title="Laporan & Ekspor"
        description="Ekspor laporan siswa dalam format PDF, Excel (XLSX), dan CSV."
        actions={
          <>
            <button type="button" onClick={exportCsv} className={secondaryBtnCls}><Download className="h-4 w-4" />CSV</button>
            <button type="button" onClick={exportXlsx} className={secondaryBtnCls}><FileSpreadsheet className="h-4 w-4" />XLSX</button>
            <button type="button" onClick={exportPdf} className={primaryBtnCls}><FileText className="h-4 w-4" />Export PDF</button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <select value={reportType} onChange={(e) => setReportType(e.target.value as ReportType)} className={`${inputCls} w-auto min-w-[240px]`}>
          <option value="all">Seluruh Siswa</option>
          <option value="aktif">Siswa Aktif</option>
          <option value="kelas">Per Kelas</option>
          <option value="gender">Jenis Kelamin</option>
          <option value="tahun_masuk">Tahun Masuk</option>
          <option value="pindahan">Pindahan</option>
          <option value="lulus">Lulus</option>
          <option value="keluar">Keluar</option>
          <option value="kelengkapan">Kelengkapan Data</option>
          <option value="alumni">Alumni</option>
        </select>
        {reportType === 'kelas' && (
          <select value={filterClass} onChange={(e) => setFilterClass(e.target.value)} className={`${inputCls} w-auto min-w-[180px]`}>
            <option value="">Semua Kelas</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
        <span className="text-xs text-slate-500 ml-auto tabular-nums">{tableData.rows.length} baris data</span>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
              <tr>
                {tableData.headers.map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-semibold whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tableData.rows.length === 0 ? (
                <tr><td colSpan={tableData.headers.length} className="px-4 py-10 text-center text-slate-500">Tidak ada data untuk laporan ini.</td></tr>
              ) : (
                tableData.rows.slice(0, 150).map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-4 py-2.5 text-slate-700 whitespace-nowrap tabular-nums">{cell || '—'}</td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
