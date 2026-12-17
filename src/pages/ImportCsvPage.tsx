import { useState, type ChangeEvent } from 'react';
import Papa from 'papaparse';
import { FileSpreadsheet, Upload } from 'lucide-react';
import { useWorkspace } from '../lib/workspaceContext';

interface ParsedPreview {
  fileName: string;
  headers: string[];
  rows: Record<string, string>[];
  totalRows: number;
}

export function ImportCsvPage() {
  const { activeWorkspace } = useWorkspace();
  const [preview, setPreview] = useState<ParsedPreview | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError(null);
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (result) => {
        if (result.errors.length > 0) {
          setError(result.errors[0].message);
          return;
        }
        setPreview({
          fileName: file.name,
          headers: result.meta.fields ?? [],
          rows: result.data.slice(0, 8),
          totalRows: result.data.length,
        });
      },
      error: (err) => {
        setError(err.message);
      },
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-[16px] font-semibold tracking-tight text-zinc-900">
          Import CSV
        </h2>
        <p className="text-[12px] text-zinc-500">
          Upload a lead list into a new Touch 1–3 cohort for{' '}
          {activeWorkspace.name}.
        </p>
      </div>

      <label className="block bg-white border border-dashed border-zinc-300 hover:border-zinc-400 rounded-lg p-8 text-center cursor-pointer transition-colors">
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={handleFileChange}
          className="sr-only"
        />
        <div className="inline-flex flex-col items-center gap-2">
          <div className="w-9 h-9 rounded-md bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-600">
            <Upload className="w-4 h-4" />
          </div>
          <div className="text-[13px] font-medium text-zinc-900">
            Select a CSV file to preview
          </div>
          <div className="text-[11px] text-zinc-500">
            Expected columns: full_name, email, company, role (parsed locally
            with PapaParse)
          </div>
        </div>
      </label>

      {error && (
        <div className="px-3 py-2 rounded-md bg-rose-50 border border-rose-200 text-[12px] text-rose-700">
          CSV parse error: {error}
        </div>
      )}

      {preview && (
        <div className="bg-white border border-zinc-200 rounded-lg overflow-hidden">
          <div className="px-3 py-2 border-b border-zinc-200 bg-zinc-50 flex items-center justify-between text-[12px]">
            <div className="flex items-center gap-2 font-medium text-zinc-900">
              <FileSpreadsheet className="w-3.5 h-3.5 text-zinc-500" />
              <span>{preview.fileName}</span>
            </div>
            <span className="text-zinc-500 tabular-nums">
              Showing {preview.rows.length} of {preview.totalRows} rows
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50/60 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                  {preview.headers.map((header) => (
                    <th key={header} className="py-2 px-3 whitespace-nowrap">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-[12px]">
                {preview.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-zinc-50/80">
                    {preview.headers.map((header) => (
                      <td
                        key={header}
                        className="py-2 px-3 text-zinc-700 whitespace-nowrap max-w-[200px] truncate"
                      >
                        {row[header] || '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
