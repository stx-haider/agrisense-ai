import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  Clock3,
  FileText,
  MapPin,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { getUserScopedStorageKey } from '../utils/activityHistory';

const STORAGE_KEY = 'agrisense_farm_notebooks';

const TAGS = [
  { id: 'general', label: 'Daily Diary', style: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  { id: 'expense', label: 'Kharcha / Hisaab', style: 'bg-amber-50 text-amber-800 border-amber-200' },
  { id: 'spray', label: 'Khad & Spray', style: 'bg-sky-50 text-sky-800 border-sky-200' },
  { id: 'health', label: 'Fasal ki Halat', style: 'bg-teal-50 text-teal-800 border-teal-200' },
  { id: 'yield', label: 'Paidawar / Mandi', style: 'bg-purple-50 text-purple-800 border-purple-200' },
];

const FILTERS = [{ id: 'all', label: 'All Pages' }, ...TAGS];

function createId() {
  return globalThis.crypto?.randomUUID?.() || `note-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function getTodayISO() {
  return new Date().toISOString().slice(0, 10);
}

function readNotebookState() {
  try {
    const stored = localStorage.getItem(getUserScopedStorageKey(STORAGE_KEY));
    if (!stored) return { pages: [], activeId: null };

    const parsed = JSON.parse(stored);
    const rawPages = Array.isArray(parsed) ? parsed : parsed?.pages;
    if (!Array.isArray(rawPages)) return { pages: [], activeId: null };

    const pages = rawPages
      .filter((p) => p && typeof p === 'object')
      .map((p) => ({
        id: String(p.id || createId()),
        title: String(p.title || 'Untitled Diary Page'),
        tag: TAGS.some((t) => t.id === p.tag) ? p.tag : 'general',
        entryDate: String(p.entryDate || getTodayISO()),
        locationNote: String(p.locationNote || ''),
        content: String(p.content || ''),
        expenses: Array.isArray(p.expenses)
          ? p.expenses.map((e) => ({
              id: String(e?.id || createId()),
              date: String(e?.date || getTodayISO()),
              detail: String(e?.detail ?? e?.item ?? ''),
              category: String(e?.category || 'Kharcha'),
              amount: e?.amount == null ? '' : String(e.amount),
            }))
          : [],
        updatedAt: p.updatedAt || new Date().toISOString(),
      }));

    const savedActiveId = !Array.isArray(parsed) ? parsed.activeId : null;
    const activeId = pages.some((p) => p.id === savedActiveId) ? savedActiveId : pages[0]?.id || null;
    return { pages, activeId };
  } catch {
    return { pages: [], activeId: null };
  }
}

function formatUpdatedAt(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return 'Just now';
  return new Intl.DateTimeFormat('en-PK', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function getExpenseTotal(page) {
  return (page?.expenses || []).reduce((sum, row) => {
    const val = Number(row.amount);
    return sum + (Number.isFinite(val) && val > 0 ? val : 0);
  }, 0);
}

export default function FarmNotebook() {
  const { setActivePage, t } = useLanguage();
  const [notebookState, setNotebookState] = useState(readNotebookState);
  const [searchText, setSearchText] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [isCreating, setIsCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [saveStatus, setSaveStatus] = useState('Saved Automatically');

  const { pages, activeId } = notebookState;
  const activePage = pages.find((p) => p.id === activeId) || null;
  const totalPKR = getExpenseTotal(activePage);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(getUserScopedStorageKey(STORAGE_KEY), JSON.stringify(notebookState));
        setSaveStatus('Saved Automatically');
      } catch {
        setSaveStatus('Save Error');
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [notebookState]);

  const updateActivePage = (patch) => {
    if (!activePage) return;
    setSaveStatus('Saving...');
    setNotebookState((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === prev.activeId ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p
      ),
    }));
  };

  const handleCreatePage = (e) => {
    e.preventDefault();
    const clean = newTitle.trim();
    if (!clean) return;
    const newPage = {
      id: createId(),
      title: clean,
      tag: 'general',
      entryDate: getTodayISO(),
      locationNote: '',
      content: '',
      expenses: [],
      updatedAt: new Date().toISOString(),
    };
    setNotebookState((prev) => ({
      pages: [newPage, ...prev.pages],
      activeId: newPage.id,
    }));
    setNewTitle('');
    setIsCreating(false);
  };

  const handleDeletePage = (page) => {
    if (!window.confirm(`Kya aap "${page.title}" ka safha delete karna chahte hain?`)) return;
    setNotebookState((prev) => {
      const remaining = prev.pages.filter((p) => p.id !== page.id);
      const nextId = prev.activeId === page.id ? remaining[0]?.id || null : prev.activeId;
      return { pages: remaining, activeId: nextId };
    });
  };

  const handleSaveNow = () => {
    try {
      localStorage.setItem(getUserScopedStorageKey(STORAGE_KEY), JSON.stringify(notebookState));
      setSaveStatus('Saved Automatically');
    } catch {
      setSaveStatus('Save Error');
    }
  };

  const addExpenseRow = () => {
    updateActivePage({
      expenses: [
        ...(activePage?.expenses || []),
        { id: createId(), date: getTodayISO(), detail: '', category: 'Kharcha', amount: '' },
      ],
    });
  };

  const updateExpenseRow = (rowId, patch) => {
    updateActivePage({
      expenses: (activePage?.expenses || []).map((r) => (r.id === rowId ? { ...r, ...patch } : r)),
    });
  };

  const removeExpenseRow = (rowId) => {
    updateActivePage({
      expenses: (activePage?.expenses || []).filter((r) => r.id !== rowId),
    });
  };

  const query = searchText.trim().toLowerCase();
  const filteredPages = pages.filter((p) => {
    const matchTag = activeFilter === 'all' || p.tag === activeFilter;
    const matchText =
      !query ||
      p.title.toLowerCase().includes(query) ||
      p.content.toLowerCase().includes(query) ||
      (p.locationNote || '').toLowerCase().includes(query);
    return matchTag && matchText;
  });

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-10">
      {/* Top Executive Emerald Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#14452F] px-6 py-5 text-white shadow-sm">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => setActivePage('dashboard')}
            className="rounded-xl bg-white/10 p-2.5 text-white transition hover:bg-white/20"
            title="Back to Dashboard"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="hidden rounded-xl bg-white/10 p-2.5 sm:flex">
            <BookOpen className="h-6 w-6 text-emerald-200" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-200">
              AgriSense AI • Personal & Farm Diary
            </p>
            <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">Farm Notebook</h1>
            <p className="text-xs text-emerald-100/80 sm:text-sm">
              Apni rozana ki kheti-baari, zaati yaaddasht aur kharche ek khoobsurat diary mein mehfooz rakhein.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-emerald-50">
          <Check className="h-4 w-4 text-emerald-300" />
          <span>{saveStatus}</span>
        </div>
      </header>

      {/* Main 2-Column Diary Layout */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left Sidebar: Diary Index / Pages */}
        <aside className="space-y-4 rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm lg:col-span-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                Diary Index
              </span>
              <h2 className="text-lg font-extrabold text-gray-900">My Pages ({pages.length})</h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsCreating((v) => !v);
                setNewTitle('');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#14452F] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#0f3524]"
            >
              <Plus className="h-4 w-4" />
              New Page
            </button>
          </div>

          {isCreating && (
            <form
              onSubmit={handleCreatePage}
              className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5"
            >
              <label className="block text-xs font-bold text-emerald-950">Naye Safhe Ka Naam</label>
              <input
                autoFocus
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Maslan: Kapas Spray Ya Zaati Diary"
                className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-emerald-700"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newTitle.trim()}
                  className="rounded-lg bg-[#14452F] px-3.5 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                >
                  Create
                </button>
              </div>
            </form>
          )}

          {/* Search Box */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Safha ya note talash karein..."
              className="w-full rounded-xl border border-gray-200 bg-gray-50/70 py-2.5 pl-10 pr-9 text-sm text-gray-800 outline-none transition focus:border-emerald-600 focus:bg-white"
            />
            {searchText && (
              <button
                type="button"
                onClick={() => setSearchText('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-gray-400 hover:bg-gray-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Tag Filter Pills */}
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setActiveFilter(f.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  activeFilter === f.id
                    ? 'bg-[#14452F] text-white shadow-xs'
                    : 'bg-gray-100 text-gray-600 hover:bg-emerald-50 hover:text-emerald-800'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Pages List */}
          <div className="max-h-[34rem] space-y-2.5 overflow-y-auto pr-1">
            {filteredPages.length > 0 ? (
              filteredPages.map((p) => {
                const isSelected = p.id === activeId;
                const pageTotal = getExpenseTotal(p);
                const tagObj = TAGS.find((t) => t.id === p.tag) || TAGS[0];

                return (
                  <div
                    key={p.id}
                    className={`group rounded-xl border p-3.5 transition ${
                      isSelected
                        ? 'border-emerald-700 bg-emerald-50/60 shadow-xs'
                        : 'border-gray-200 bg-white hover:border-emerald-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setNotebookState((prev) => ({ ...prev, activeId: p.id }))}
                        className="min-w-0 flex-1 text-left"
                      >
                        <h3 className="truncate text-sm font-bold text-gray-900">{p.title}</h3>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${tagObj.style}`}>
                            {tagObj.label}
                          </span>
                          {pageTotal > 0 && (
                            <span className="text-[11px] font-bold text-amber-800">
                              PKR {pageTotal.toLocaleString()}
                            </span>
                          )}
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeletePage(p)}
                        title="Delete Page"
                        className="rounded-lg p-1.5 text-gray-400 transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-gray-400">
                      <Clock3 className="h-3 w-3" />
                      <span>{formatUpdatedAt(p.updatedAt)}</span>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="rounded-xl border border-dashed border-gray-200 py-8 text-center">
                <FileText className="mx-auto h-6 w-6 text-gray-400" />
                <p className="mt-2 text-xs font-medium text-gray-500">Koi safha nahi mila.</p>
              </div>
            )}
          </div>
        </aside>

        {/* Right Main Area: Clean Physical-Style Kisan Diary Sheet */}
        <section className="lg:col-span-8">
          {activePage ? (
            <div className="overflow-hidden rounded-2xl border border-amber-200/80 bg-[#FFFDF8] shadow-sm">
              {/* Top Diary Binding Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200/70 bg-[#FAF5E8] px-6 py-3.5">
                <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-gray-700">
                  <label className="flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-emerald-800" />
                    <input
                      type="date"
                      value={activePage.entryDate}
                      onChange={(e) => updateActivePage({ entryDate: e.target.value })}
                      className="rounded-lg border border-amber-200/80 bg-white px-2.5 py-1 text-xs font-semibold text-gray-800 outline-none focus:border-emerald-700"
                    />
                  </label>

                  <label className="flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-emerald-800" />
                    <input
                      type="text"
                      value={activePage.locationNote}
                      onChange={(e) => updateActivePage({ locationNote: e.target.value })}
                      placeholder="Location / Mausam"
                      className="w-44 rounded-lg border border-amber-200/80 bg-white px-2.5 py-1 text-xs font-semibold text-gray-800 outline-none focus:border-emerald-700"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  onClick={handleSaveNow}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#14452F] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#0f3524]"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Diary
                </button>
              </div>

              {/* Diary Title & Tag Bar */}
              <div className="border-b border-amber-200/60 px-6 py-5 sm:px-8">
                <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-800">
                  Diary Page Title
                </span>
                <input
                  type="text"
                  value={activePage.title}
                  onChange={(e) => updateActivePage({ title: e.target.value })}
                  placeholder="Safhe ka unwan likhein..."
                  className="mt-1 w-full bg-transparent text-2xl font-extrabold text-gray-900 outline-none placeholder:text-gray-300"
                />

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {TAGS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => updateActivePage({ tag: t.id })}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                        activePage.tag === t.id
                          ? `${t.style} ring-2 ring-emerald-800/15`
                          : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Ruled Diary Writing Pad */}
              <div className="relative px-6 py-5 sm:px-8">
                <div className="mb-2 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-900">
                    <Sparkles className="h-3.5 w-3.5 text-emerald-700" />
                    Roznamcha • Personal & Farm Notes
                  </span>
                  <span className="text-[11px] text-gray-400">Roman Urdu, Urdu ya English mein likhein</span>
                </div>

                <textarea
                  rows={10}
                  value={activePage.content}
                  onChange={(e) => updateActivePage({ content: e.target.value })}
                  placeholder="Aaj khet mein kya kaam hua, fasal ki kya halat hai, ya apni rozmarra ki koi bhi yaaddasht yahan likhein..."
                  style={{
                    backgroundImage: 'repeating-linear-gradient(transparent, transparent 31px, #EFE7D6 32px)',
                    lineHeight: '32px',
                  }}
                  className="w-full resize-y rounded-xl border border-amber-200/70 bg-[#FFFDF8] px-4 py-1 text-sm text-gray-800 outline-none placeholder:text-gray-400 focus:border-emerald-600"
                />
              </div>

              {/* Clean Ledger / Expense Table Inside Diary */}
              <div className="border-t border-amber-200/70 bg-[#FAF6EC]/70 px-6 py-5 sm:px-8">
                <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <div className="rounded-lg bg-amber-100 p-2 text-amber-800">
                      <Wallet className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-gray-900">Rozana Hisaab / Expense Table</h3>
                      <p className="text-xs text-gray-500">Khad, beej, spray, mazdoori ya zaati kharche darj karein</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={addExpenseRow}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-700 bg-white px-3.5 py-1.5 text-xs font-bold text-emerald-900 transition hover:bg-emerald-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Row
                  </button>
                </div>

                <div className="overflow-x-auto rounded-xl border border-amber-200/80 bg-white">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-amber-200/80 bg-[#F5EFE0] text-[11px] font-bold uppercase tracking-wider text-gray-700">
                        <th className="px-3.5 py-2.5">Date</th>
                        <th className="px-3.5 py-2.5">Details / Tafseel</th>
                        <th className="px-3.5 py-2.5">Category</th>
                        <th className="px-3.5 py-2.5 text-right">Amount (PKR)</th>
                        <th className="w-10 px-2 py-2.5"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {activePage.expenses.length > 0 ? (
                        activePage.expenses.map((row) => (
                          <tr key={row.id} className="hover:bg-amber-50/30">
                            <td className="px-3 py-2">
                              <input
                                type="date"
                                value={row.date}
                                onChange={(e) => updateExpenseRow(row.id, { date: e.target.value })}
                                className="rounded-lg border border-gray-200 px-2 py-1 text-xs text-gray-700 outline-none focus:border-emerald-600"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <input
                                type="text"
                                value={row.detail}
                                onChange={(e) => updateExpenseRow(row.id, { detail: e.target.value })}
                                placeholder="Maslan: 2 Bags Urea / Diesel"
                                className="w-full min-w-[160px] rounded-lg border border-gray-200 px-2.5 py-1 text-xs text-gray-900 outline-none focus:border-emerald-600"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <select
                                value={row.category}
                                onChange={(e) => updateExpenseRow(row.id, { category: e.target.value })}
                                className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 outline-none focus:border-emerald-600"
                              >
                                <option value="Kharcha">Kharcha</option>
                                <option value="Khad">Khad</option>
                                <option value="Spray">Spray</option>
                                <option value="Beej">Beej</option>
                                <option value="Mazdoori">Mazdoori</option>
                                <option value="Personal">Personal</option>
                              </select>
                            </td>
                            <td className="px-3 py-2 text-right">
                              <input
                                type="number"
                                min="0"
                                value={row.amount}
                                onChange={(e) => updateExpenseRow(row.id, { amount: e.target.value })}
                                placeholder="0"
                                className="w-28 rounded-lg border border-gray-200 px-2.5 py-1 text-right text-xs font-bold text-gray-900 outline-none focus:border-emerald-600"
                              />
                            </td>
                            <td className="px-2 py-2 text-center">
                              <button
                                type="button"
                                onClick={() => removeExpenseRow(row.id)}
                                className="rounded-lg p-1 text-gray-400 hover:bg-rose-50 hover:text-rose-600"
                                title="Delete Row"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={5} className="px-4 py-6 text-center text-xs text-gray-400">
                            Abhi koi hisaab darj nahi hai. Upar "Add Row" par click kar ke kharcha shamil karein.
                          </td>
                        </tr>
                      )}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-amber-200 bg-[#FAF5E8] font-extrabold text-gray-900">
                        <td colSpan={3} className="px-3.5 py-2.5 text-xs uppercase tracking-wider text-gray-600">
                          Total Kharcha (Is Safhe Ka)
                        </td>
                        <td className="px-3.5 py-2.5 text-right text-sm text-[#14452F]">
                          PKR {totalPKR.toLocaleString()}
                        </td>
                        <td></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex min-h-[28rem] flex-col items-center justify-center rounded-2xl border border-dashed border-emerald-200 bg-white p-8 text-center">
              <div className="rounded-2xl bg-emerald-50 p-4 text-[#14452F]">
                <BookOpen className="h-8 w-8" />
              </div>
              <h2 className="mt-4 text-lg font-extrabold text-gray-900">{t('Your Kisan Diary is Ready', 'آپ کی کسان ڈائری تیار ہے')}</h2>
              <p className="mt-1 max-w-sm text-xs text-gray-500 sm:text-sm">
                Naya safha banayein aur apni fasal, rozana kaam aur kharche ek jagah mehfooz karein.
              </p>
              <button
                type="button"
                onClick={() => setIsCreating(true)}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#14452F] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#0f3524]"
              >
                <Plus className="h-4 w-4" />
                {t('Create First Diary Page', 'پہلا ڈائری صفحہ بنائیں')}
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}