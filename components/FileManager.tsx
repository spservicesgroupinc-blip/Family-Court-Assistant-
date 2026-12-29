import React, { useState, useEffect, useMemo } from 'react';
import { Upload, Search, Printer, Copy, Check, Trash2, X } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import mammoth from 'mammoth';
import { CaseFile } from '../types';
import {
  FileCategoryFilter,
  countWords,
  filterCaseFiles,
  formatShortDate,
} from '../utils/legalFormatting';

pdfjsLib.GlobalWorkerOptions.workerSrc =
  'https://esm.sh/pdfjs-dist@3.11.174/build/pdf.worker.min.js';

interface FileManagerProps {
  files: CaseFile[];
  onUpload: (file: CaseFile) => void;
  onDelete: (id: string) => void;
  onNotify: (tone: 'success' | 'error' | 'info', message: string) => void;
  initialSelectedFileId?: string | null;
  onClearInitialSelection?: () => void;
}

const CATEGORIES: FileCategoryFilter[] = ['All', 'Evidence', 'Motion', 'Research', 'Proposal'];

const FileManager: React.FC<FileManagerProps> = ({
  files,
  onUpload,
  onDelete,
  onNotify,
  initialSelectedFileId,
  onClearInitialSelection,
}) => {
  const [selectedFile, setSelectedFile] = useState<CaseFile | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<FileCategoryFilter>('All');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (initialSelectedFileId) {
      const target = files.find((f) => f.id === initialSelectedFileId);
      if (target) setSelectedFile(target);
      onClearInitialSelection?.();
    }
  }, [initialSelectedFileId, files, onClearInitialSelection]);

  useEffect(() => {
    if (!selectedFile) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedFile(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedFile]);

  const filteredFiles = useMemo(
    () =>
      filterCaseFiles(files, searchQuery, activeCategory).sort(
        (a, b) => b.dateAdded - a.dateAdded
      ),
    [files, searchQuery, activeCategory]
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsProcessing(true);
    try {
      let content = '';
      let type = 'Text File';

      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        type = 'PDF Evidence';
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        let fullText = '';
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const textContent = await page.getTextContent();
          const pageText = textContent.items.map((item: any) => item.str).join(' ');
          fullText += `--- Page ${i} ---\n${pageText}\n\n`;
        }
        content = fullText.trim();
      } else if (
        file.type ===
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
        file.name.toLowerCase().endsWith('.docx')
      ) {
        type = 'Word Document';
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        content = result.value.trim();
      } else {
        type = 'Text File';
        content = (await file.text()).trim();
      }

      if (!content) {
        onNotify('error', 'No readable text could be extracted from that document.');
        return;
      }

      const newFile: CaseFile = {
        id: Date.now().toString(),
        name: file.name,
        type,
        content,
        dateAdded: Date.now(),
      };
      onUpload(newFile);
      onNotify('success', `Added "${file.name}" to your case repository.`);
    } catch (error) {
      console.error('File processing error:', error);
      onNotify(
        'error',
        'Could not process that file. Please upload a valid PDF, Word (.docx), or plain text file.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopy = async (file: CaseFile) => {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopiedId(file.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      onNotify('error', 'Clipboard copy is unavailable in this browser context.');
    }
  };

  const handlePrintFile = () => {
    window.print();
  };

  const confirmDelete = (id: string, name: string) => {
    onDelete(id);
    setConfirmDeleteId(null);
    if (selectedFile?.id === id) setSelectedFile(null);
    onNotify('info', `Removed "${name}" from case files.`);
  };

  return (
    <div className="h-full overflow-y-auto legal-scroll">
      {/* Document Reader Modal */}
      {selectedFile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reader-doc-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-0 md:p-6"
        >
          <div
            className="absolute inset-0 bg-legal-950/60 backdrop-blur-[2px]"
            onClick={() => setSelectedFile(null)}
          />
          <div className="relative bg-white md:rounded-lg border border-slate-200 w-full h-full md:h-auto md:max-w-4xl md:max-h-[90vh] flex flex-col overflow-hidden animate-sheet-enter">
            <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 bg-slate-50 no-print">
              <div className="min-w-0">
                <h3
                  id="reader-doc-title"
                  className="font-serif text-lg font-bold text-legal-900 truncate"
                >
                  {selectedFile.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  <span>{selectedFile.type}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono tabular-nums">
                    {formatShortDate(selectedFile.dateAdded)}
                  </span>
                  <span aria-hidden="true"> · </span>
                  <span className="tabular-nums">
                    {countWords(selectedFile.content).toLocaleString()} words
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopy(selectedFile)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:border-legal-500 rounded-md transition-colors cursor-pointer"
                >
                  {copiedId === selectedFile.id ? (
                    <Check className="w-3.5 h-3.5 text-emerald-700" strokeWidth={2} aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span>{copiedId === selectedFile.id ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintFile}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:border-legal-500 rounded-md transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedFile(null)}
                  aria-label="Close document reader"
                  className="p-2 text-slate-500 hover:text-legal-900 hover:bg-slate-200/60 rounded-md transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div
              id="print-document-sheet"
              className="flex-1 overflow-y-auto p-6 md:p-10 bg-white legal-scroll"
            >
              <div className="max-w-[68ch] mx-auto font-serif text-slate-800 text-sm md:text-base leading-[1.75] whitespace-pre-wrap">
                {selectedFile.content}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-6xl mx-auto px-6 md:px-10 py-8 md:py-10 pb-24 md:pb-12">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200 mb-6">
          <div>
            <p className="text-xs font-medium text-legal-600 mb-2">
              Evidence &amp; Filing Index · Context Repository
            </p>
            <h1 className="font-serif text-3xl font-bold text-legal-900 tracking-tight">
              Case Files
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Upload PDF exhibits, Word documents (.docx), or plain text logs to ground your
              motions and mediation sessions.
            </p>
          </div>

          <label
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-legal-900 hover:bg-legal-800 active:scale-[0.98] text-white text-sm font-semibold rounded-md transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              isProcessing ? 'opacity-60 pointer-events-none' : ''
            }`}
          >
            <Upload className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            <span>{isProcessing ? 'Extracting text…' : 'Upload Document'}</span>
            <input
              type="file"
              className="sr-only"
              onChange={handleFileChange}
              accept=".txt,.md,.json,.csv,.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              disabled={isProcessing}
            />
          </label>
        </header>

        {/* Search & Category Filter Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search case files"
              placeholder="Search titles or extracted text…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 focus:border-legal-600 rounded-md text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-colors"
            />
          </div>

          <div
            role="tablist"
            aria-label="Filter files by category"
            className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md overflow-x-auto"
          >
            {CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={activeCategory === category}
                onClick={() => setActiveCategory(category)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeCategory === category
                    ? 'bg-white text-legal-900 shadow-xs'
                    : 'text-slate-600 hover:text-legal-900'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        {/* File List — Receipt Rule Ledger */}
        {files.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg py-16 px-6 text-center">
            <p className="font-serif text-lg font-semibold text-legal-900 mb-2">
              Your case repository is empty
            </p>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Upload court orders, parenting time schedules, financial declarations, or saved notes
              using the Upload Document button above.
            </p>
          </div>
        ) : filteredFiles.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg py-12 px-6 text-center">
            <p className="text-sm font-semibold text-legal-900 mb-1">
              No matching case files found
            </p>
            <p className="text-sm text-slate-600 mb-4">
              Try clearing your search term or switching back to all document categories.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveCategory('All');
              }}
              className="px-4 py-2 text-xs font-semibold text-legal-900 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
            {filteredFiles.map((file) => {
              const isConfirming = confirmDeleteId === file.id;
              return (
                <div
                  key={file.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedFile(file)}
                    className="flex-1 min-w-0 text-left cursor-pointer group"
                  >
                    <p className="text-sm md:text-base font-semibold text-legal-900 group-hover:text-legal-700 truncate">
                      {file.name}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      <span>{file.type}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="tabular-nums">
                        {countWords(file.content).toLocaleString()} words
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums">
                        {formatShortDate(file.dateAdded)}
                      </span>
                    </p>
                  </button>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    {isConfirming ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => confirmDelete(file.id, file.name)}
                          className="px-3 py-1.5 text-xs font-semibold bg-red-700 hover:bg-red-800 text-white rounded-md transition-colors cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setSelectedFile(file)}
                          className="px-3 py-1.5 text-xs font-medium text-legal-800 bg-white border border-slate-300 hover:border-legal-500 rounded-md transition-colors cursor-pointer"
                        >
                          Read
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(file.id)}
                          aria-label={`Delete ${file.name}`}
                          className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default FileManager;
