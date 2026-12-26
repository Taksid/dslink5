import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  History,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';

export interface KbDocItem {
  id: string;
  title: string;
  category: string;
  language: 'en' | 'bn' | 'both';
  content: string;
  tags: string[];
  updatedBy: string;
  updatedAt: string;
  version: number;
  active: boolean;
}

interface KbVersionItem {
  version: number;
  note: string;
  author: string;
  createdAt: string;
  documentCount: number;
}

const KB_CATEGORIES = [
  'Products & Specs',
  'Pricing & Offers',
  'Orders & Payments',
  'Delivery & Tracking',
  'Installation & Activation',
  'Troubleshooting',
  'Warranty & Returns',
  'Accounts & Subscriptions',
  'FAQs',
  'Company & Policies',
  'Resolved Tickets',
];

interface AdminKbDocumentsSectionProps {
  adminHeaders: () => Record<string, string>;
}

export const AdminKbDocumentsSection: React.FC<AdminKbDocumentsSectionProps> = ({
  adminHeaders,
}) => {
  const [docs, setDocs] = useState<KbDocItem[]>([]);
  const [versions, setVersions] = useState<KbVersionItem[]>([]);
  const [kbVersion, setKbVersion] = useState<number>(1);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const [notice, setNotice] = useState<string>('');

  const [editingDoc, setEditingDoc] = useState<KbDocItem | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState('FAQs');
  const [formLanguage, setFormLanguage] = useState<'both' | 'en' | 'bn'>('both');
  const [formTags, setFormTags] = useState('');
  const [formContent, setFormContent] = useState('');
  const [saving, setSaving] = useState(false);

  const loadDocs = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('q', search.trim());
      if (categoryFilter !== 'ALL') qs.set('category', categoryFilter);
      const res = await fetch(`/api/admin/kb/documents?${qs.toString()}`, {
        headers: adminHeaders(),
        cache: 'no-store',
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.success) {
          setDocs(json.documents || []);
          setKbVersion(json.version || 1);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const loadVersions = async () => {
    const res = await fetch('/api/admin/kb/versions', {
      headers: adminHeaders(),
      cache: 'no-store',
    });
    if (res.ok) {
      const json = await res.json();
      if (json?.success) setVersions(json.versions || []);
    }
  };

  useEffect(() => {
    loadDocs();
  }, [categoryFilter]);

  const openCreateForm = () => {
    setEditingDoc(null);
    setFormTitle('');
    setFormCategory('FAQs');
    setFormLanguage('both');
    setFormTags('');
    setFormContent('');
    setShowForm(true);
  };

  const openEditForm = (doc: KbDocItem) => {
    setEditingDoc(doc);
    setFormTitle(doc.title);
    setFormCategory(doc.category);
    setFormLanguage(doc.language);
    setFormTags(doc.tags.join(', '));
    setFormContent(doc.content);
    setShowForm(true);
  };

  const handleSaveDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formContent.trim()) return;
    setSaving(true);
    setNotice('');
    try {
      const payload = {
        title: formTitle.trim(),
        category: formCategory,
        language: formLanguage,
        tags: formTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        content: formContent.trim(),
      };
      const url = editingDoc
        ? `/api/admin/kb/documents/${encodeURIComponent(editingDoc.id)}`
        : '/api/admin/kb/documents';
      const res = await fetch(url, {
        method: editingDoc ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', ...adminHeaders() },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setShowForm(false);
        setNotice(editingDoc ? 'Document updated.' : 'Document added to Knowledge Base.');
        await loadDocs();
        if (showVersions) await loadVersions();
      } else {
        setNotice(json?.error || 'Could not save document.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDoc = async (id: string) => {
    setNotice('');
    const res = await fetch(`/api/admin/kb/documents/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: adminHeaders(),
    });
    if (res.ok) {
      setNotice('Document removed.');
      await loadDocs();
      if (showVersions) await loadVersions();
    }
  };

  const handleRestoreVersion = async (ver: number) => {
    setNotice('');
    const res = await fetch(`/api/admin/kb/versions/${ver}/restore`, {
      method: 'POST',
      headers: adminHeaders(),
    });
    if (res.ok) {
      setNotice(`Restored Knowledge Base from v${ver}.`);
      await loadDocs();
      await loadVersions();
    }
  };

  return (
    <div className="p-5 rounded-2xl bg-slate-900/80 border border-cyan-500/25 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-white flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-cyan-400" />
            <span>Central RAG Knowledge Base Documents (v{kbVersion})</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Add, edit, or delete articles directly. The AI Support Assistant retrieves relevant documents before every answer.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !showVersions;
              setShowVersions(next);
              if (next) loadVersions();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            <span>Version History</span>
          </button>
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Document</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-200 text-xs font-semibold">
          {notice}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadDocs()}
            placeholder="Search documents or tags..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
        >
          <option value="ALL">All Categories</option>
          {KB_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={loadDocs}
          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSaveDoc}
          className="p-4 rounded-xl bg-slate-950 border border-cyan-500/40 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-extrabold text-cyan-300 uppercase">
              {editingDoc ? 'Edit Knowledge Base Document' : 'New Knowledge Base Document'}
            </h4>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            <input
              required
              type="text"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="Document Title"
              className="md:col-span-2 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
            />
            <select
              value={formCategory}
              onChange={(e) => setFormCategory(e.target.value)}
              className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
            >
              {KB_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={formTags}
              onChange={(e) => setFormTags(e.target.value)}
              placeholder="Keywords / tags (comma separated)"
              className="md:col-span-2 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
            />
            <select
              value={formLanguage}
              onChange={(e) => setFormLanguage(e.target.value as 'both' | 'en' | 'bn')}
              className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
            >
              <option value="both">Bengali & English</option>
              <option value="en">English</option>
              <option value="bn">Bengali</option>
            </select>
          </div>
          <textarea
            required
            rows={5}
            value={formContent}
            onChange={(e) => setFormContent(e.target.value)}
            placeholder="Write accurate product specs, pricing rules, troubleshooting steps, or policies..."
            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white resize-y"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingDoc ? 'Update Document' : 'Save Document'}
            </button>
          </div>
        </form>
      )}

      {showVersions && (
        <div className="p-3 rounded-xl bg-slate-950 border border-slate-700 space-y-2 max-h-56 overflow-y-auto">
          <div className="text-xs font-bold text-slate-300">Version Snapshots</div>
          {versions.length === 0 ? (
            <p className="text-xs text-slate-500">No version snapshots yet.</p>
          ) : (
            versions.map((v) => (
              <div
                key={v.version}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-cyan-300">v{v.version}</span>{' '}
                  <span className="text-slate-200">{v.note}</span>
                  <div className="text-[11px] text-slate-500">
                    {v.author} · {v.documentCount} docs · {new Date(v.createdAt).toLocaleString()}
                  </div>
                </div>
                {v.version !== kbVersion && (
                  <button
                    type="button"
                    onClick={() => handleRestoreVersion(v.version)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 text-[11px] font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Restore</span>
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {docs.map((doc) => (
          <div
            key={doc.id}
            className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-bold text-white text-xs truncate">{doc.title}</div>
                <div className="text-[11px] text-cyan-300 mt-0.5">{doc.category}</div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditForm(doc)}
                  className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  title="Edit"
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteDoc(doc.id)}
                  className="p-1.5 rounded bg-slate-800 hover:bg-rose-900/60 text-rose-300 cursor-pointer"
                  title="Delete"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
            <p className="text-[11px] text-slate-300 line-clamp-3 whitespace-pre-line">
              {doc.content}
            </p>
            {doc.tags.length > 0 && (
              <div className="text-[10px] text-slate-500 truncate">
                Tags: {doc.tags.slice(0, 8).join(', ')}
              </div>
            )}
          </div>
        ))}
        {docs.length === 0 && (
          <div className="col-span-full py-8 text-center text-xs text-slate-500">
            No matching Knowledge Base documents found.
          </div>
        )}
      </div>
    </div>
  );
};
