import {
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import { useNavigate } from 'react-router-dom';
import Papa from 'papaparse';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Plus,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/authStore';
import { useWorkspace } from '../context/workspaceStore';
import {
  downloadSampleCsv,
  downloadSampleExcel,
  SAMPLE_IMPORT_COLUMNS,
  SAMPLE_IMPORT_ROWS,
} from '../lib/sampleImportFiles';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { LeadInsert, LeadRow } from '../types/database';
import type { Cohort, Lead } from '../types/outbound';

type DbFieldKey =
  | 'full_name'
  | 'company'
  | 'title'
  | 'email'
  | 'linkedin_url'
  | 'signal_note'
  | 'notes';

interface FieldSpec {
  key: DbFieldKey;
  label: string;
  required: boolean;
  aliases: string[];
}

const DB_FIELDS: FieldSpec[] = [
  {
    key: 'full_name',
    label: 'Full Name',
    required: true,
    aliases: [
      'fullname',
      'name',
      'leadname',
      'contactname',
      'prospectname',
      'person',
    ],
  },
  {
    key: 'company',
    label: 'Company',
    required: false,
    aliases: [
      'company',
      'companyname',
      'organization',
      'org',
      'account',
      'accountname',
      'employer',
    ],
  },
  {
    key: 'title',
    label: 'Title / Role',
    required: false,
    aliases: ['title', 'jobtitle', 'role', 'position', 'headline', 'designation'],
  },
  {
    key: 'email',
    label: 'Email',
    required: false,
    aliases: ['email', 'emailaddress', 'workemail', 'mail'],
  },
  {
    key: 'linkedin_url',
    label: 'LinkedIn URL',
    required: false,
    aliases: [
      'linkedin',
      'linkedinurl',
      'profileurl',
      'linkedinprofile',
      'liurl',
      'linkedinlink',
    ],
  },
  {
    key: 'signal_note',
    label: 'Signal Note',
    required: false,
    aliases: [
      'signal',
      'signalnote',
      'trigger',
      'hook',
      'personalization',
      'icebreaker',
      'context',
    ],
  },
  {
    key: 'notes',
    label: 'Notes',
    required: false,
    aliases: ['notes', 'note', 'comments', 'comment', 'description'],
  },
];

const BATCH_SIZE = 50;

type StepNumber = 1 | 2 | 3 | 4 | 5;

interface ParsedCsvData {
  fileName: string;
  headers: string[];
  rows: Record<string, string>[];
}

interface MappedPreviewRow {
  rowIndex: number;
  fullName: string;
  company: string;
  title: string;
  email: string;
  linkedinUrl: string;
  signalNote: string;
  notes: string;
  duplicateReason: string | null;
  missingName: boolean;
}

function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function normalizeLinkedIn(url: string): string {
  return url
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(www\.)?/, '')
    .replace(/\/+$/, '')
    .split('?')[0];
}

function getLocalTodayDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function autoMatchHeaders(headers: string[]): Record<DbFieldKey, string> {
  const usedHeaders = new Set<string>();
  const mapping: Record<DbFieldKey, string> = {
    full_name: '',
    company: '',
    title: '',
    email: '',
    linkedin_url: '',
    signal_note: '',
    notes: '',
  };

  const normalizedMap = headers.map((h) => ({
    raw: h,
    norm: normalizeHeader(h),
  }));

  for (const field of DB_FIELDS) {
    const exactMatch = normalizedMap.find(
      (h) => !usedHeaders.has(h.raw) && field.aliases.includes(h.norm)
    );
    if (exactMatch) {
      mapping[field.key] = exactMatch.raw;
      usedHeaders.add(exactMatch.raw);
      continue;
    }

    const partialMatch = normalizedMap.find(
      (h) =>
        !usedHeaders.has(h.raw) &&
        field.aliases.some((alias) => h.norm.includes(alias))
    );
    if (partialMatch) {
      mapping[field.key] = partialMatch.raw;
      usedHeaders.add(partialMatch.raw);
    }
  }

  return mapping;
}

function mapSupabaseLeadRow(row: LeadRow, cohortName: string): Lead {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    cohortId: row.cohort_id,
    cohortName,
    userId: row.user_id,
    fullName: row.full_name,
    company: row.company ?? '',
    title: row.title ?? '',
    email: row.email ?? '',
    linkedinUrl: row.linkedin_url ?? '',
    linkedinStatus:
      row.status === 'connected'
        ? 'accepted'
        : (row.linkedin_status ?? 'not_sent'),
    linkedinConnectedOn: row.linkedin_connected_on ?? null,
    signalNote: row.signal_note ?? '',
    status: row.status,
    touch1At: row.touch1_at,
    touch2At: row.touch2_at,
    touch3At: row.touch3_at,
    nextFollowupDate: row.next_followup_date,
    notes: row.notes ?? '',
    createdAt: row.created_at,
  };
}

export function ImportCsv() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    activeWorkspace,
    cohorts,
    leads,
    createCohort,
    appendImportedLeads,
  } = useWorkspace();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<StepNumber>(1);
  const [isDragging, setIsDragging] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [csvData, setCsvData] = useState<ParsedCsvData | null>(null);

  // Step 1: Cohort target
  const [cohortMode, setCohortMode] = useState<'existing' | 'new'>(() =>
    cohorts.length > 0 ? 'existing' : 'new'
  );
  const [selectedCohortId, setSelectedCohortId] = useState<string>(
    () => cohorts[0]?.id ?? ''
  );
  const [newCohortName, setNewCohortName] = useState('');
  const [newCohortTarget, setNewCohortTarget] = useState('');
  const [creatingCohort, setCreatingCohort] = useState(false);
  const [targetCohort, setTargetCohort] = useState<Cohort | null>(null);

  // Step 2: Column mapping
  const [mapping, setMapping] = useState<Record<DbFieldKey, string>>({
    full_name: '',
    company: '',
    title: '',
    email: '',
    linkedin_url: '',
    signal_note: '',
    notes: '',
  });

  // Step 3: Dedupe option
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  // Step 4 & 5: Import progress & result
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [progress, setProgress] = useState({
    processed: 0,
    total: 0,
    batchIndex: 0,
    totalBatches: 0,
  });
  const [summary, setSummary] = useState<{
    imported: number;
    skipped: number;
    cohortName: string;
  } | null>(null);

  const effectiveSelectedCohortId =
    selectedCohortId && cohorts.some((c) => c.id === selectedCohortId)
      ? selectedCohortId
      : cohorts[0]?.id ?? '';

  const mappedRows = useMemo<MappedPreviewRow[]>(() => {
    if (!csvData) return [];

    const existingEmails = new Set(
      leads
        .map((l) => (l.email ? normalizeEmail(l.email) : ''))
        .filter(Boolean)
    );
    const existingLinkedIn = new Set(
      leads
        .map((l) => (l.linkedinUrl ? normalizeLinkedIn(l.linkedinUrl) : ''))
        .filter(Boolean)
    );

    const seenCsvEmails = new Set<string>();
    const seenCsvLinkedIn = new Set<string>();

    return csvData.rows.map((raw, idx) => {
      const getVal = (field: DbFieldKey) => {
        const header = mapping[field];
        return header ? (raw[header] ?? '').trim() : '';
      };

      const fullName = getVal('full_name');
      const email = getVal('email');
      const linkedinUrl = getVal('linkedin_url');

      const normEmail = email ? normalizeEmail(email) : '';
      const normLi = linkedinUrl ? normalizeLinkedIn(linkedinUrl) : '';

      let duplicateReason: string | null = null;
      if (normEmail && existingEmails.has(normEmail)) {
        duplicateReason = 'Email already in workspace';
      } else if (normLi && existingLinkedIn.has(normLi)) {
        duplicateReason = 'LinkedIn already in workspace';
      } else if (normEmail && seenCsvEmails.has(normEmail)) {
        duplicateReason = 'Duplicate email in CSV';
      } else if (normLi && seenCsvLinkedIn.has(normLi)) {
        duplicateReason = 'Duplicate LinkedIn in CSV';
      }

      if (normEmail) seenCsvEmails.add(normEmail);
      if (normLi) seenCsvLinkedIn.add(normLi);

      return {
        rowIndex: idx + 1,
        fullName,
        company: getVal('company'),
        title: getVal('title'),
        email,
        linkedinUrl,
        signalNote: getVal('signal_note'),
        notes: getVal('notes'),
        duplicateReason,
        missingName: fullName.length === 0,
      };
    });
  }, [csvData, leads, mapping]);

  const dedupeStats = useMemo(() => {
    const missingNameCount = mappedRows.filter((r) => r.missingName).length;
    const duplicateCount = mappedRows.filter(
      (r) => !r.missingName && r.duplicateReason !== null
    ).length;
    const toImport = mappedRows.filter((r) => {
      if (r.missingName) return false;
      if (skipDuplicates && r.duplicateReason !== null) return false;
      return true;
    });
    return {
      total: mappedRows.length,
      missingNameCount,
      duplicateCount,
      toImportCount: toImport.length,
      skippedCount: mappedRows.length - toImport.length,
      toImportRows: toImport,
    };
  }, [mappedRows, skipDuplicates]);

  if (!activeWorkspace) {
    return (
      <div className="text-[12px] text-zinc-500">Loading workspace...</div>
    );
  }

  const processFile = (file: File) => {
    setParseError(null);
    setImportError(null);

    const isCsvName = file.name.toLowerCase().endsWith('.csv');
    const isCsvMime =
      file.type === 'text/csv' ||
      file.type === 'application/vnd.ms-excel' ||
      file.type === '';

    if (!isCsvName || !isCsvMime) {
      setParseError(
        `Invalid file "${file.name}". Please upload a valid .csv file.`
      );
      return;
    }

    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: 'greedy',
      complete: (result) => {
        const headers = (result.meta.fields ?? [])
          .map((h) => h.trim())
          .filter(Boolean);

        if (headers.length === 0 || result.data.length === 0) {
          setParseError(
            'This CSV has no headers or rows. Export a non-empty CSV and try again.'
          );
          return;
        }

        if (result.errors.length > 0 && result.data.length === 0) {
          setParseError(result.errors[0].message);
          return;
        }

        setCsvData({
          fileName: file.name,
          headers,
          rows: result.data,
        });
        setMapping(autoMatchHeaders(headers));
        setSummary(null);
        setStep(1);
      },
      error: (err) => {
        setParseError(err.message || 'Failed to parse CSV file.');
      },
    });
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      processFile(file);
    }
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleResolveStep1 = async () => {
    setParseError(null);

    if (cohortMode === 'existing') {
      const found = cohorts.find((c) => c.id === effectiveSelectedCohortId);
      if (!found) {
        setParseError('Select an existing cohort or create a new one.');
        return;
      }
      setTargetCohort(found);
      setStep(2);
      return;
    }

    const trimmed = newCohortName.trim();
    if (!trimmed) {
      setParseError('Enter a cohort name to continue.');
      return;
    }

    setCreatingCohort(true);
    try {
      const res = await createCohort(trimmed, newCohortTarget);
      if (res.error || !res.cohort) {
        setParseError(res.error || 'Could not create cohort.');
        return;
      }
      setTargetCohort(res.cohort);
      setSelectedCohortId(res.cohort.id);
      setCohortMode('existing');
      setNewCohortName('');
      setNewCohortTarget('');
      setStep(2);
    } finally {
      setCreatingCohort(false);
    }
  };

  const handleRunBatchImport = async () => {
    if (!user || !activeWorkspace || !targetCohort) return;
    if (dedupeStats.toImportRows.length === 0) {
      setImportError('There are no eligible rows to import.');
      return;
    }

    setStep(4);
    setImporting(true);
    setImportError(null);

    const today = getLocalTodayDate();
    const rowsToInsert = dedupeStats.toImportRows;
    const totalBatches = Math.ceil(rowsToInsert.length / BATCH_SIZE);

    setProgress({
      processed: 0,
      total: rowsToInsert.length,
      batchIndex: 0,
      totalBatches,
    });

    const insertedUiLeads: Lead[] = [];

    try {
      for (let i = 0; i < totalBatches; i++) {
        const start = i * BATCH_SIZE;
        const slice = rowsToInsert.slice(start, start + BATCH_SIZE);

        const payload: LeadInsert[] = slice.map((row) => ({
          user_id: user.id,
          workspace_id: activeWorkspace.id,
          cohort_id: targetCohort.id,
          full_name: row.fullName,
          company: row.company || null,
          title: row.title || null,
          email: row.email || null,
          linkedin_url: row.linkedinUrl || null,
          signal_note: row.signalNote || null,
          notes: row.notes || null,
          status: 'queued',
          next_followup_date: today,
        }));

        if (isSupabaseConfigured && supabase) {
          const { data, error } = await supabase
            .from('leads')
            .insert(payload)
            .select('*');

          if (error) {
            throw new Error(error.message);
          }

          if (data) {
            for (const row of data) {
              insertedUiLeads.push(mapSupabaseLeadRow(row, targetCohort.name));
            }
          }
        } else {
          await new Promise((resolve) => setTimeout(resolve, 120));
          for (const item of slice) {
            insertedUiLeads.push({
              id: `ld_${crypto.randomUUID()}`,
              workspaceId: activeWorkspace.id,
              cohortId: targetCohort.id,
              cohortName: targetCohort.name,
              userId: user.id,
              fullName: item.fullName,
              company: item.company,
              title: item.title,
              email: item.email,
              linkedinUrl: item.linkedinUrl,
              linkedinStatus: 'not_sent',
              linkedinConnectedOn: null,
              signalNote: item.signalNote,
              status: 'queued',
              touch1At: null,
              touch2At: null,
              touch3At: null,
              nextFollowupDate: today,
              notes: item.notes,
              createdAt: new Date().toISOString(),
            });
          }
        }

        setProgress({
          processed: Math.min(start + slice.length, rowsToInsert.length),
          total: rowsToInsert.length,
          batchIndex: i + 1,
          totalBatches,
        });
      }

      appendImportedLeads(insertedUiLeads, targetCohort.id);
      setSummary({
        imported: insertedUiLeads.length,
        skipped: dedupeStats.skippedCount,
        cohortName: targetCohort.name,
      });
      setStep(5);
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Batch insert failed.'
      );
    } finally {
      setImporting(false);
    }
  };

  const resetAll = () => {
    setCsvData(null);
    setParseError(null);
    setImportError(null);
    setSummary(null);
    setStep(1);
  };

  const progressPct =
    progress.total > 0
      ? Math.round((progress.processed / progress.total) * 100)
      : 0;

  return (
    <div className="space-y-4 max-w-4xl">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-[16px] font-semibold tracking-tight text-zinc-900">
            Import CSV
          </h2>
          <p className="text-[12px] text-zinc-500">
            Migrate a Google Sheets list into {activeWorkspace.name} in under 60
            seconds.
          </p>
        </div>

        {csvData && step < 5 && (
          <button
            type="button"
            onClick={resetAll}
            className="px-2.5 py-1 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-[12px] font-medium text-zinc-600"
          >
            Choose different CSV
          </button>
        )}
      </div>

      {/* Stepper */}
      {csvData && (
        <div className="flex items-center gap-2 text-[11px] font-medium">
          {[
            { n: 1, label: '1. Target Cohort' },
            { n: 2, label: '2. Map Columns' },
            { n: 3, label: '3. Preview & Dedupe' },
            { n: 4, label: '4. Import' },
          ].map((item) => {
            const active = step === item.n;
            const done = step > item.n;
            return (
              <div
                key={item.n}
                className={`px-2.5 py-1 rounded border ${
                  active
                    ? 'bg-zinc-900 text-white border-zinc-900'
                    : done
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-white text-zinc-500 border-zinc-200'
                }`}
              >
                {item.label}
              </div>
            );
          })}
        </div>
      )}

      {parseError && (
        <div
          role="alert"
          className="flex items-start gap-2 px-3 py-2 rounded-md bg-rose-50 border border-rose-200 text-[12px] text-rose-700"
        >
          <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>{parseError}</span>
        </div>
      )}

      {/* Dropzone & sample templates when no CSV loaded yet */}
      {!csvData && (
        <div className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`bg-white border border-dashed rounded-lg p-10 text-center cursor-pointer transition-colors ${
              isDragging
                ? 'border-zinc-900 bg-zinc-50'
                : 'border-zinc-300 hover:border-zinc-400'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="sr-only"
            />
            <div className="inline-flex flex-col items-center gap-2">
              <div className="w-10 h-10 rounded-md bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-700">
                <Upload className="w-4 h-4" />
              </div>
              <div className="text-[13px] font-medium text-zinc-900">
                Drop your Google Sheets .csv export here, or click to browse
              </div>
              <div className="text-[11px] text-zinc-500">
                Only .csv files accepted · Headers auto-matched to SprintPulse
                fields
              </div>
            </div>
          </div>

          <div className="bg-white border border-zinc-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-[13px] font-semibold text-zinc-900">
                  Import Format &amp; Sample Files
                </h3>
                <p className="text-[11px] text-zinc-500">
                  Download a template with the exact columns expected for
                  import. If you edit the Excel file, export/save as{' '}
                  <span className="font-mono text-zinc-700">.csv</span> before
                  uploading.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={downloadSampleCsv}
                  className="px-3 py-1.5 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-[12px] font-medium text-zinc-700 inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-zinc-500" />
                  <span>Sample CSV (.csv)</span>
                </button>
                <button
                  type="button"
                  onClick={downloadSampleExcel}
                  className="px-3 py-1.5 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-[12px] font-medium text-zinc-700 inline-flex items-center gap-1.5"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Sample Excel (.xlsx)</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50/70 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                    {SAMPLE_IMPORT_COLUMNS.map((col) => (
                      <th
                        key={col.header}
                        title={col.description}
                        className="py-2 px-3 whitespace-nowrap"
                      >
                        {col.header}
                        {col.required && (
                          <span className="text-rose-600 ml-0.5">*</span>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-[12px] text-zinc-600">
                  {SAMPLE_IMPORT_ROWS.slice(0, 2).map((row, idx) => (
                    <tr key={idx} className="hover:bg-zinc-50/60">
                      {row.map((cell, cellIdx) => (
                        <td
                          key={cellIdx}
                          className={`py-2 px-3 whitespace-nowrap max-w-[210px] truncate ${
                            cellIdx === 0 ? 'font-medium text-zinc-900' : ''
                          }`}
                        >
                          {cell || '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Step 1: Target Cohort */}
      {csvData && step === 1 && (
        <div className="bg-white border border-zinc-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
            <div className="flex items-center gap-2 text-[12px]">
              <FileSpreadsheet className="w-4 h-4 text-zinc-500" />
              <span className="font-medium text-zinc-900">
                {csvData.fileName}
              </span>
              <span className="text-zinc-400">·</span>
              <span className="text-zinc-500 tabular-nums">
                {csvData.rows.length} rows, {csvData.headers.length} columns
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <div className="text-[13px] font-medium text-zinc-900">
              Step 1: Select or create target cohort in {activeWorkspace.name}
            </div>

            <div className="inline-flex p-0.5 bg-zinc-100 rounded-md border border-zinc-200/70">
              <button
                type="button"
                disabled={cohorts.length === 0}
                onClick={() => setCohortMode('existing')}
                className={`px-3 py-1 text-[12px] font-medium rounded transition-colors disabled:opacity-50 ${
                  cohortMode === 'existing'
                    ? 'bg-white text-zinc-900 shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                Existing Cohort ({cohorts.length})
              </button>
              <button
                type="button"
                onClick={() => setCohortMode('new')}
                className={`px-3 py-1 text-[12px] font-medium rounded inline-flex items-center gap-1 transition-colors ${
                  cohortMode === 'new'
                    ? 'bg-white text-zinc-900 shadow-xs'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                <Plus className="w-3 h-3" />
                <span>Create New Cohort</span>
              </button>
            </div>

            {cohortMode === 'existing' ? (
              <div className="max-w-md">
                <label
                  htmlFor="existing-cohort-select"
                  className="block text-[11px] font-medium text-zinc-600 mb-1"
                >
                  Cohort
                </label>
                <select
                  id="existing-cohort-select"
                  value={effectiveSelectedCohortId}
                  onChange={(e) => setSelectedCohortId(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
                >
                  {cohorts.map((cohort) => (
                    <option key={cohort.id} value={cohort.id}>
                      {cohort.name} ({cohort.totalLeads} leads)
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl">
                <div>
                  <label
                    htmlFor="new-cohort-name"
                    className="block text-[11px] font-medium text-zinc-600 mb-1"
                  >
                    New Cohort Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="new-cohort-name"
                    type="text"
                    value={newCohortName}
                    onChange={(e) => setNewCohortName(e.target.value)}
                    placeholder="e.g., Dec W4 — Series B VPs Sales"
                    className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-cohort-target"
                    className="block text-[11px] font-medium text-zinc-600 mb-1"
                  >
                    Target ICP Note (Optional)
                  </label>
                  <input
                    id="new-cohort-target"
                    type="text"
                    value={newCohortTarget}
                    onChange={(e) => setNewCohortTarget(e.target.value)}
                    placeholder="e.g., US SaaS 50-200 employees"
                    className="w-full px-2.5 py-1.5 text-[13px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-zinc-100 flex justify-end">
            <button
              type="button"
              disabled={creatingCohort}
              onClick={handleResolveStep1}
              className="px-3.5 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-[12px] font-medium inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {creatingCohort && (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              )}
              <span>Continue to Column Mapper</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Column Mapper */}
      {csvData && step === 2 && (
        <div className="bg-white border border-zinc-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between">
            <div>
              <h3 className="text-[13px] font-semibold text-zinc-900">
                Step 2: Map CSV Columns
              </h3>
              <p className="text-[11px] text-zinc-500">
                Target cohort: <span className="font-medium text-zinc-700">{targetCohort?.name}</span>.
                Full Name is required.
              </p>
            </div>
          </div>

          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50/80 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                <th className="py-2 px-4">Database Field</th>
                <th className="py-2 px-4">CSV Column</th>
                <th className="py-2 px-4">Sample (Row 1)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-[12px]">
              {DB_FIELDS.map((field) => {
                const selectedHeader = mapping[field.key];
                const sampleValue = selectedHeader
                  ? csvData.rows[0]?.[selectedHeader] || '—'
                  : '—';

                return (
                  <tr key={field.key} className="hover:bg-zinc-50/60">
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-zinc-900">
                        {field.label}{' '}
                        {field.required && (
                          <span className="text-rose-600">*</span>
                        )}
                      </div>
                      <div className="text-[11px] text-zinc-400 font-mono">
                        {field.key}
                      </div>
                    </td>
                    <td className="py-2.5 px-4">
                      <select
                        aria-label={`Map ${field.label}`}
                        value={selectedHeader}
                        onChange={(e) =>
                          setMapping((prev) => ({
                            ...prev,
                            [field.key]: e.target.value,
                          }))
                        }
                        className="w-full max-w-xs px-2.5 py-1.5 text-[12px] bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
                      >
                        <option value="">-- Skip field --</option>
                        {csvData.headers.map((header) => (
                          <option key={header} value={header}>
                            {header}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-4 text-zinc-600 max-w-[220px] truncate">
                      {sampleValue}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="px-4 py-3 border-t border-zinc-200 bg-zinc-50/50 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="px-3 py-1.5 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-[12px] font-medium text-zinc-700 inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
            <button
              type="button"
              disabled={!mapping.full_name}
              onClick={() => setStep(3)}
              className="px-3.5 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-[12px] font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <span>Preview &amp; Dedupe</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Preview & Dedupe */}
      {csvData && step === 3 && (
        <div className="space-y-3">
          <div className="bg-white border border-zinc-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-[12px] tabular-nums">
              <span className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 font-medium">
                {dedupeStats.total} total rows
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                {dedupeStats.toImportCount} ready to import
              </span>
              {dedupeStats.duplicateCount > 0 && (
                <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 font-medium">
                  {dedupeStats.duplicateCount} duplicates flagged
                </span>
              )}
              {dedupeStats.missingNameCount > 0 && (
                <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 font-medium">
                  {dedupeStats.missingNameCount} missing name (skipped)
                </span>
              )}
            </div>

            <label className="inline-flex items-center gap-2 text-[12px] font-medium text-zinc-800 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={skipDuplicates}
                onChange={(e) => setSkipDuplicates(e.target.checked)}
                className="rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900"
              />
              <span>Skip duplicates</span>
            </label>
          </div>

          <div className="bg-white border border-zinc-200 rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 border-b border-zinc-200 bg-zinc-50/70 flex items-center justify-between">
              <span className="text-[12px] font-semibold text-zinc-900">
                First 5 Mapped Rows
              </span>
              <span className="text-[11px] text-zinc-500">
                Checked against existing leads in {activeWorkspace.name}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50/50 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                    <th className="py-2 px-3">Row</th>
                    <th className="py-2 px-3">Full Name</th>
                    <th className="py-2 px-3">Company</th>
                    <th className="py-2 px-3">Title</th>
                    <th className="py-2 px-3">Email</th>
                    <th className="py-2 px-3">LinkedIn</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-[12px]">
                  {mappedRows.slice(0, 5).map((row) => (
                    <tr key={row.rowIndex} className="hover:bg-zinc-50/80">
                      <td className="py-2 px-3 text-zinc-400 tabular-nums">
                        {row.rowIndex}
                      </td>
                      <td className="py-2 px-3 font-medium text-zinc-900">
                        {row.fullName || (
                          <span className="text-rose-600">Missing</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-zinc-700">
                        {row.company || '—'}
                      </td>
                      <td className="py-2 px-3 text-zinc-600">
                        {row.title || '—'}
                      </td>
                      <td className="py-2 px-3 text-zinc-600">
                        {row.email || '—'}
                      </td>
                      <td className="py-2 px-3 text-zinc-500 max-w-[160px] truncate">
                        {row.linkedinUrl || '—'}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        {row.missingName ? (
                          <span className="px-1.5 py-0.5 text-[11px] font-medium rounded bg-rose-50 text-rose-700 border border-rose-200">
                            Missing Name
                          </span>
                        ) : row.duplicateReason ? (
                          <span className="px-1.5 py-0.5 text-[11px] font-medium rounded bg-amber-50 text-amber-700 border border-amber-200">
                            {row.duplicateReason}
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 text-[11px] font-medium rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Ready
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-4 py-3 border-t border-zinc-200 bg-zinc-50/50 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-3 py-1.5 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-[12px] font-medium text-zinc-700 inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <button
                type="button"
                disabled={dedupeStats.toImportCount === 0}
                onClick={handleRunBatchImport}
                className="px-3.5 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-[12px] font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <span>
                  Import {dedupeStats.toImportCount} Leads to{' '}
                  {targetCohort?.name}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Step 4: Batch Insert Progress */}
      {step === 4 && (
        <div className="bg-white border border-zinc-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-[14px] font-semibold text-zinc-900">
                {importing ? 'Importing leads in batches of 50...' : 'Import Interrupted'}
              </h3>
              <p className="text-[12px] text-zinc-500 tabular-nums">
                Batch {progress.batchIndex} of {progress.totalBatches} ·{' '}
                {progress.processed} / {progress.total} rows processed
              </p>
            </div>
            <span className="text-[14px] font-semibold text-zinc-900 tabular-nums">
              {progressPct}%
            </span>
          </div>

          <div className="w-full h-2 bg-zinc-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-zinc-900 transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {importError && (
            <div className="space-y-3">
              <div
                role="alert"
                className="flex items-start gap-2 px-3 py-2 rounded-md bg-rose-50 border border-rose-200 text-[12px] text-rose-700"
              >
                <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <span>{importError}</span>
              </div>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="px-3 py-1.5 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-[12px] font-medium text-zinc-700"
              >
                Back to Preview
              </button>
            </div>
          )}
        </div>
      )}

      {/* Step 5: Success Summary */}
      {step === 5 && summary && (
        <div className="bg-white border border-zinc-200 rounded-lg p-6 space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-[15px] font-semibold text-zinc-900">
                CSV Import Complete
              </h3>
              <p className="text-[12px] text-zinc-500">
                Leads added to{' '}
                <span className="font-medium text-zinc-800">
                  {summary.cohortName}
                </span>{' '}
                in {activeWorkspace.name} with status{' '}
                <span className="font-mono text-[11px]">queued</span> and due
                today.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 max-w-sm">
            <div className="p-3 rounded-md bg-emerald-50/70 border border-emerald-200">
              <div className="text-[11px] font-medium text-emerald-700">
                Imported
              </div>
              <div className="text-[22px] font-semibold text-emerald-900 tabular-nums">
                {summary.imported}
              </div>
            </div>
            <div className="p-3 rounded-md bg-zinc-50 border border-zinc-200">
              <div className="text-[11px] font-medium text-zinc-600">
                Skipped
              </div>
              <div className="text-[22px] font-semibold text-zinc-900 tabular-nums">
                {summary.skipped}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 pt-2 border-t border-zinc-100">
            <button
              type="button"
              onClick={() => navigate('/queue')}
              className="px-4 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-[12px] font-medium inline-flex items-center gap-1.5"
            >
              <span>Go to Daily Queue</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={resetAll}
              className="px-3.5 py-1.5 rounded-md border border-zinc-200 bg-white hover:bg-zinc-50 text-[12px] font-medium text-zinc-700"
            >
              Import Another CSV
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
