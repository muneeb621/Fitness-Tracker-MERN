import { useEffect, useState } from 'react';
import {
  Calendar,
  Loader2,
  FileSpreadsheet,
  FileText,
  FileDown,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { lengthUnit, toDisplayLength, toDisplayWeight, weightUnit } from '../utils/units';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const Reports = () => {
  const toast = useToast();
  const { user } = useAuth();
  const units = user?.preferences?.units || 'metric';

  const [loading, setLoading] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(null);
  const [activeRange, setActiveRange] = useState(null);
  const [customRange, setCustomRange] = useState({ start: '', end: '' });
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [exportFormat, setExportFormat] = useState('xlsx');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const now = new Date();
    setSelectedMonth({
      month: now.getMonth() + 1,
      year: now.getFullYear(),
    });
  }, []);

  const loadMonthlyData = async (month, year) => {
    setLoading(true);
    try {
      // FIXED: Removed duplicate '/api' prefix since baseURL already includes '/api'
      const response = await api.get('/reports/monthly', {
        params: { month, year },
      });

      // Safely unwrap nested data if backend wraps response inside { data: ... }
      const payload = response?.data?.data ?? response?.data ?? null;
      return payload;
    } catch (error) {
      toast.error(getErrorMessage(error));
      return null;
    } finally {
      setLoading(false);
    }
  };

  const loadRangeData = async (from, to) => {
    setLoading(true);
    try {
      const response = await api.get('/reports/range', { params: { from, to } });
      return response?.data?.data ?? response?.data ?? null;
    } catch (error) {
      toast.error(getErrorMessage(error));
      return null;
    } finally {
      setLoading(false);
    }
  };

  const safeArray = (value) => (Array.isArray(value) ? value : []);
  const fmtDate = (value) => (value ? String(value).slice(0, 10) : '');

  const generateExcel = (data, filename) => {
    const workbook = XLSX.utils.book_new();

    const workouts = safeArray(data.workouts);
    const workoutRows = workouts.map((workout) => [
      fmtDate(workout.date),
      workout.duration ?? 0,
      workout.caloriesBurned ?? 0,
      workout.type || 'Workout',
      workout.notes || '',
    ]);
    const workoutSheet = XLSX.utils.aoa_to_sheet([
      ['Date', 'Duration (min)', 'Calories', 'Type', 'Notes'],
      ...workoutRows,
    ]);
    XLSX.utils.book_append_sheet(workbook, workoutSheet, 'Workouts');

    const nutrition = safeArray(data.nutrition);
    const nutritionRows = nutrition.map((item) => [
      fmtDate(item.date),
      item.mealType || '',
      item.calories ?? 0,
      item.protein ?? 0,
      item.carbs ?? 0,
      item.fats ?? 0,
    ]);
    const nutritionSheet = XLSX.utils.aoa_to_sheet([
      ['Date', 'Meal', 'Calories', 'Protein (g)', 'Carbs (g)', 'Fats (g)'],
      ...nutritionRows,
    ]);
    XLSX.utils.book_append_sheet(workbook, nutritionSheet, 'Nutrition');

    const progress = safeArray(data.progress);
    const progressRows = progress.map((item) => [
      fmtDate(item.date),
      item.weight != null ? toDisplayWeight(item.weight, units) : '',
      item.bodyFat ?? '',
      item.waist != null ? toDisplayLength(item.waist, units) : '',
      item.chest != null ? toDisplayLength(item.chest, units) : '',
      item.arms != null ? toDisplayLength(item.arms, units) : '',
    ]);
    const progressSheet = XLSX.utils.aoa_to_sheet([
      [
        'Date',
        `Weight (${weightUnit(units)})`,
        'Body Fat (%)',
        `Waist (${lengthUnit(units)})`,
        `Chest (${lengthUnit(units)})`,
        `Arms (${lengthUnit(units)})`,
      ],
      ...progressRows,
    ]);
    XLSX.utils.book_append_sheet(workbook, progressSheet, 'Progress');

    const excelBuffer = XLSX.write(workbook, {
      bookType: 'xlsx',
      type: 'array',
    });
    saveAs(
      new Blob([excelBuffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      filename,
    );
  };

  const csvCell = (value) => {
    const text = String(value ?? '');
    return `"${text.replace(/"/g, '""')}"`;
  };

  const generateCSV = (data, filename) => {
    const workouts = safeArray(data.workouts);
    const nutrition = safeArray(data.nutrition);
    const progress = safeArray(data.progress);

    const sections = [
      [
        'WORKOUTS',
        ['Date', 'Duration (min)', 'Calories', 'Type', 'Notes'].map(csvCell).join(','),
        ...workouts.map((item) =>
          [
            fmtDate(item.date),
            item.duration ?? 0,
            item.caloriesBurned ?? 0,
            item.type || 'Workout',
            item.notes || '',
          ]
            .map(csvCell)
            .join(','),
        ),
      ].join('\n'),
      [
        'NUTRITION',
        ['Date', 'Meal', 'Calories', 'Protein (g)', 'Carbs (g)', 'Fats (g)']
          .map(csvCell)
          .join(','),
        ...nutrition.map((item) =>
          [
            fmtDate(item.date),
            item.mealType || '',
            item.calories ?? 0,
            item.protein ?? 0,
            item.carbs ?? 0,
            item.fats ?? 0,
          ]
            .map(csvCell)
            .join(','),
        ),
      ].join('\n'),
      [
        'BODY PROGRESS',
        [
          'Date',
          `Weight (${weightUnit(units)})`,
          'Body Fat (%)',
          `Waist (${lengthUnit(units)})`,
          `Chest (${lengthUnit(units)})`,
          `Arms (${lengthUnit(units)})`,
        ]
          .map(csvCell)
          .join(','),
        ...progress.map((item) =>
          [
            fmtDate(item.date),
            item.weight != null ? toDisplayWeight(item.weight, units) : '',
            item.bodyFat ?? '',
            item.waist != null ? toDisplayLength(item.waist, units) : '',
            item.chest != null ? toDisplayLength(item.chest, units) : '',
            item.arms != null ? toDisplayLength(item.arms, units) : '',
          ]
            .map(csvCell)
            .join(','),
        ),
      ].join('\n'),
    ];

    const blob = new Blob(['\uFEFF', sections.join('\n\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    saveAs(blob, filename);
  };

  const generatePDF = (data, filename, periodLabel) => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 15;
    const contentWidth = pageWidth - margin * 2;

    // Report header
    doc.setFillColor(20, 20, 20);
    doc.rect(margin, margin, contentWidth, 30, 'F');
    doc.setDrawColor(212, 163, 89);
    doc.setLineWidth(0.7);
    doc.rect(margin, margin, contentWidth, 30, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(255, 255, 255);
    doc.text('FITTRACK', margin + 8, margin + 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text('Fitness & Nutrition Report', margin + 8, margin + 22);

    doc.setFontSize(9);
    doc.setTextColor(90, 90, 90);
    doc.text(`Period: ${periodLabel}`, margin, margin + 39);

    let y = margin + 48;
    const sectionHeading = (heading) => {
      if (y > doc.internal.pageSize.getHeight() - 30) {
        doc.addPage();
        y = margin;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(170, 120, 45);
      doc.text(heading, margin, y);
      y += 5;
    };

    const tableOptions = {
      theme: 'grid',
      margin: { left: margin, right: margin },
      styles: { fontSize: 8, cellPadding: 2.5 },
      headStyles: { fillColor: [212, 163, 89], textColor: [25, 25, 25] },
      alternateRowStyles: { fillColor: [248, 248, 248] },
    };

    sectionHeading('Workouts');
    const workouts = safeArray(data.workouts);
    autoTable(doc, {
      ...tableOptions,
      startY: y,
      head: [['Date', 'Duration', 'Calories', 'Type']],
      body: workouts.length
        ? workouts.map((item) => [
            fmtDate(item.date),
            `${item.duration ?? 0} min`,
            `${item.caloriesBurned ?? 0} kcal`,
            item.type || 'Workout',
          ])
        : [['No workout data for this period', '', '', '']],
    });
    y = (doc.lastAutoTable?.finalY ?? y) + 10;

    sectionHeading('Nutrition');
    const nutrition = safeArray(data.nutrition);
    autoTable(doc, {
      ...tableOptions,
      startY: y,
      head: [['Date', 'Meal', 'Calories', 'Protein', 'Carbs', 'Fats']],
      body: nutrition.length
        ? nutrition.map((item) => [
            fmtDate(item.date),
            item.mealType || '',
            `${item.calories ?? 0} kcal`,
            `${item.protein ?? 0} g`,
            `${item.carbs ?? 0} g`,
            `${item.fats ?? 0} g`,
          ])
        : [['No nutrition data for this period', '', '', '', '', '']],
    });
    y = (doc.lastAutoTable?.finalY ?? y) + 10;

    sectionHeading('Body Progress');
    const progress = safeArray(data.progress);
    autoTable(doc, {
      ...tableOptions,
      startY: y,
      head: [['Date', `Weight (${weightUnit(units)})`, 'Body Fat', `Waist (${lengthUnit(units)})`]],
      body: progress.length
        ? progress.map((item) => [
            fmtDate(item.date),
            item.weight != null ? `${toDisplayWeight(item.weight, units)} ${weightUnit(units)}` : '—',
            item.bodyFat != null ? `${item.bodyFat} %` : '—',
            item.waist != null ? `${toDisplayLength(item.waist, units)} ${lengthUnit(units)}` : '—',
          ])
        : [['No progress data for this period', '', '', '']],
    });

    doc.save(filename);
  };

  const handleMonthChange = (month, year) => {
    setSelectedMonth({ month, year });
    setActiveRange(null);
    setCustomRange({ start: '', end: '' });
  };

  const applyCustomRange = () => {
    const { start, end } = customRange;

    if (!start || !end) {
      toast.error('Please select both start and end dates.');
      return;
    }

    const startDate = new Date(`${start}T00:00:00`);
    const endDate = new Date(`${end}T00:00:00`);

    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      toast.error('Invalid date selected.');
      return;
    }

    if (startDate > endDate) {
      toast.error('Start date cannot be after end date.');
      return;
    }

    setActiveRange({ from: start, to: end });
    setShowDatePicker(false);
    toast.success(`Custom range applied: ${start} → ${end}`);
  };

  const getPeriodLabel = () => {
    if (activeRange) return `${activeRange.from} → ${activeRange.to}`;
    if (!selectedMonth) return 'Current Month';
    return `${MONTHS[selectedMonth.month - 1]} ${selectedMonth.year}`;
  };

  const handleExport = async (format = exportFormat) => {
    if (!selectedMonth || exporting || loading) return;

    setExportFormat(format);
    setExporting(true);

    try {
      const data = activeRange
        ? await loadRangeData(activeRange.from, activeRange.to)
        : await loadMonthlyData(selectedMonth.month, selectedMonth.year);

      if (!data) return;

      const filenameBase = activeRange
        ? `fittrack-range-${activeRange.from}-to-${activeRange.to}`
        : `fittrack-monthly-${selectedMonth.year}-${String(selectedMonth.month).padStart(2, '0')}`;

      if (format === 'xlsx') {
        generateExcel(data, `${filenameBase}.xlsx`);
      } else if (format === 'csv') {
        generateCSV(data, `${filenameBase}.csv`);
      } else {
        generatePDF(data, `${filenameBase}.pdf`, getPeriodLabel());
      }

      toast.success(`${format.toUpperCase()} report downloaded successfully.`);
    } catch (error) {
      toast.error(getErrorMessage(error) || 'Unable to generate the report.');
    } finally {
      setExporting(false);
    }
  };

  const years = Array.from(
    { length: 7 },
    (_, index) => new Date().getFullYear() - 3 + index,
  );

  return (
    <div className="reports-page min-h-screen">
      <header className="border-b border-line/25 bg-surface/40 px-6 py-4">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <h1 className="text-2xl font-display font-semibold text-body">
            <Calendar className="mr-2 inline-block text-gold" />
            Monthly Report
          </h1>
          <button
            type="button"
            onClick={() => setShowDatePicker((current) => !current)}
            className="rounded-lg border border-line/20 bg-surface2 px-3 py-2 text-[10px] uppercase tracking-wider transition hover:bg-gold/5 hover:text-gold focus:outline-none focus:ring-2 focus:ring-gold/25"
            aria-label="Select custom date range"
          >
            Custom Range
          </button>
        </div>
      </header>

      <section className="border-b border-line/25 p-6">
        <div className="mx-auto max-w-2xl">
          <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="report-month"
                className="label mb-1 block text-[10px] uppercase tracking-wider text-muted"
              >
                Month
              </label>
              <select
                id="report-month"
                value={selectedMonth?.month ?? ''}
                onChange={(event) =>
                  handleMonthChange(
                    Number(event.target.value),
                    selectedMonth?.year || new Date().getFullYear(),
                  )
                }
                className="select w-full rounded-lg border border-line/20 bg-surface2 pl-3 !pr-10 py-2 text-sm"
              >
                <option value="" disabled>
                  Select month
                </option>
                {MONTHS.map((month, index) => (
                  <option key={month} value={index + 1}>
                    {month}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="report-year"
                className="label mb-1 block text-[10px] uppercase tracking-wider text-muted"
              >
                Year
              </label>
              <select
                id="report-year"
                value={selectedMonth?.year ?? new Date().getFullYear()}
                onChange={(event) =>
                  handleMonthChange(
                    selectedMonth?.month || new Date().getMonth() + 1,
                    Number(event.target.value),
                  )
                }
                className="select w-full rounded-lg border border-line/20 bg-surface2 pl-3 !pr-10 py-2 text-sm"
              >
                {years.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {showDatePicker && (
            <div className="mt-4 rounded-lg border border-line/15 bg-surface2 p-4">
              <p className="mb-3 text-[10px] uppercase tracking-wider text-body">
                Custom Date Range
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="range-start"
                    className="mb-1 block text-xs text-muted"
                  >
                    Start date
                  </label>
                  <input
                    id="range-start"
                    type="date"
                    value={customRange.start}
                    max={customRange.end || undefined}
                    onChange={(event) =>
                      setCustomRange((current) => ({
                        ...current,
                        start: event.target.value,
                      }))
                    }
                    className="select w-full rounded-lg border border-line/20 bg-surface2 px-2 py-2 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="range-end"
                    className="mb-1 block text-xs text-muted"
                  >
                    End date
                  </label>
                  <input
                    id="range-end"
                    type="date"
                    value={customRange.end}
                    min={customRange.start || undefined}
                    onChange={(event) =>
                      setCustomRange((current) => ({
                        ...current,
                        end: event.target.value,
                      }))
                    }
                    className="select w-full rounded-lg border border-line/20 bg-surface2 px-2 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={applyCustomRange}
                  className="btn-gold rounded-lg px-4 py-2 text-[10px] uppercase transition"
                >
                  Apply
                </button>
                <button
                  type="button"
                  onClick={() => setShowDatePicker(false)}
                  className="btn-outline rounded-lg px-4 py-2 text-[10px] uppercase transition"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {selectedMonth ? (
            <div className="mt-8 border-t border-line/10 pt-8">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[10px] uppercase tracking-wider text-body">
                  Download {getPeriodLabel()} Summary
                </h3>
                {activeRange && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveRange(null);
                      setCustomRange({ start: '', end: '' });
                    }}
                    className="rounded-lg border border-line/20 px-3 py-1.5 text-[10px] uppercase tracking-wider text-muted transition hover:text-gold"
                  >
                    Clear range
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <button
                  type="button"
                  disabled={exporting || loading}
                  onClick={() => handleExport('xlsx')}
                  className={`flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    exportFormat === 'xlsx'
                      ? 'border-gold/30 bg-gold/15 text-gold hover:bg-gold/25'
                      : 'border-line/20 text-gold hover:bg-gold/10'
                  }`}
                >
                  {exporting && exportFormat === 'xlsx' ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <FileSpreadsheet size={16} />
                  )}
                  Excel (.xlsx)
                </button>

                <button
                  type="button"
                  disabled={exporting || loading}
                  onClick={() => handleExport('csv')}
                  className={`flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    exportFormat === 'csv'
                      ? 'border-gold/30 bg-gold/15 text-gold hover:bg-gold/25'
                      : 'border-line/20 text-gold hover:bg-gold/10'
                  }`}
                >
                  {exporting && exportFormat === 'csv' ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <FileText size={16} />
                  )}
                  CSV (.csv)
                </button>

                <button
                  type="button"
                  disabled={exporting || loading}
                  onClick={() => handleExport('pdf')}
                  className={`flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-3 text-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    exportFormat === 'pdf'
                      ? 'border-gold/30 bg-gold/15 text-gold hover:bg-gold/25'
                      : 'border-line/20 text-gold hover:bg-gold/10'
                  }`}
                >
                  {exporting && exportFormat === 'pdf' ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <FileDown size={16} />
                  )}
                  PDF (.pdf)
                </button>
              </div>
              {(loading || exporting) && (
                <p className="mt-4 flex items-center justify-center gap-2 text-xs text-muted">
                  <Loader2 size={14} className="animate-spin" />
                  {loading
                    ? 'Loading report data...'
                    : 'Preparing your download...'}
                </p>
              )}
            </div>
          ) : (
            <div className="p-12 text-center text-muted">
              <Calendar className="mx-auto mb-3 h-12 w-12 text-gold/30" />
              <h3 className="text-xl font-display font-semibold">
                Select a month and year
              </h3>
              <p className="mt-2 text-body">
                Choose a specific month and year to generate your fitness and
                nutrition report.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default Reports;