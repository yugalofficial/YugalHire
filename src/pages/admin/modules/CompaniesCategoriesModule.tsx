import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { usePublicData } from '../../../context/PublicDataContext';
import { useAdminWorkspace } from '../../../context/AdminWorkspaceContext';
import { CompanyLogo } from '../../../components/CompanyLogo';
import { deleteCategoryDoc, upsertCategory, upsertCompany } from '../../../services/firestoreService';
import { isSafeHttpUrl, slugify } from '../../../utils/deterministic';

export function CompaniesCategoriesModule() {
  const { user } = useAuth();
  const { refreshPublicData } = usePublicData();
  const { companies, categories, jobs, refreshAll, notify } = useAdminWorkspace();

  const [compForm, setCompForm] = useState({
    name: '',
    industry: '',
    headquarters: '',
    official_careers_url: '',
    logo: '',
    brand_color: '#0B1F3A',
    description: '',
  });
  const [catForm, setCatForm] = useState({ name: '', description: '' });

  const handleAddCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!compForm.name.trim() || !isSafeHttpUrl(compForm.official_careers_url)) {
      notify('error', 'Company name and a valid https:// official careers URL are required.');
      return;
    }
    const slug = slugify(compForm.name, 80);
    const id = `comp_${slug.replace(/-/g, '_')}`.slice(0, 120);
    const exists = companies.some((c) => c.id === id);
    try {
      await upsertCompany(
        {
          id,
          name: compForm.name.trim(),
          slug,
          logo: compForm.logo.trim(),
          brand_color: compForm.brand_color || '#0B1F3A',
          industry: compForm.industry.trim() || 'Corporate & Technology',
          headquarters: compForm.headquarters.trim() || 'Global',
          description:
            compForm.description.trim() ||
            `${compForm.name.trim()} careers, jobs, internships, and apprenticeships curated on YugalHire.`,
          official_careers_url: compForm.official_careers_url.trim(),
        },
        !exists,
        user.uid,
        user.email || ''
      );
      setCompForm({
        name: '',
        industry: '',
        headquarters: '',
        official_careers_url: '',
        logo: '',
        brand_color: '#0B1F3A',
        description: '',
      });
      notify('success', `Saved company hub for ${compForm.name.trim()}.`);
      await Promise.all([refreshAll(), refreshPublicData()]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to save company.');
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !catForm.name.trim()) return;
    const slug = slugify(catForm.name, 60);
    const id = `cat_${slug.replace(/-/g, '_')}`.slice(0, 120);
    const exists = categories.some((c) => c.id === id);
    try {
      await upsertCategory(
        {
          id,
          name: catForm.name.trim(),
          slug,
          description: catForm.description.trim(),
          sort_order: categories.length + 1,
        },
        !exists,
        user.uid,
        user.email || ''
      );
      setCatForm({ name: '', description: '' });
      notify('success', `Saved category "${catForm.name.trim()}".`);
      await Promise.all([refreshAll(), refreshPublicData()]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to save category.');
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!user) return;
    try {
      await deleteCategoryDoc(id, user.uid, user.email || '');
      notify('info', 'Category deleted.');
      await Promise.all([refreshAll(), refreshPublicData()]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to delete category.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Companies Management */}
      <div className="lg:col-span-7 space-y-6">
        <form onSubmit={handleAddCompany} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-display font-bold text-[#0B1F3A]">Create or Update Company Hub</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={compForm.name}
              onChange={(e) => setCompForm({ ...compForm, name: e.target.value })}
              placeholder="Company name (e.g. Deloitte)"
              className="px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs"
            />
            <input
              type="url"
              required
              value={compForm.official_careers_url}
              onChange={(e) => setCompForm({ ...compForm, official_careers_url: e.target.value })}
              placeholder="Official Careers URL (https://...)"
              className="px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs"
            />
            <input
              type="text"
              value={compForm.industry}
              onChange={(e) => setCompForm({ ...compForm, industry: e.target.value })}
              placeholder="Industry"
              className="px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs"
            />
            <input
              type="text"
              value={compForm.headquarters}
              onChange={(e) => setCompForm({ ...compForm, headquarters: e.target.value })}
              placeholder="Headquarters / Hiring Hubs"
              className="px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs"
            />
          </div>
          <textarea
            rows={2}
            value={compForm.description}
            onChange={(e) => setCompForm({ ...compForm, description: e.target.value })}
            placeholder="Short employer introduction..."
            className="w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] rounded-lg hover:bg-[#132C4E]"
          >
            <Plus className="w-3.5 h-3.5" /> Save Company Hub
          </button>
        </form>

        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {companies.map((c) => {
            const count = jobs.filter((j) => j.company_slug === c.slug).length;
            return (
              <div key={c.id} className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <CompanyLogo name={c.name} logo={c.logo} brandColor={c.brand_color} size="sm" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#0B1F3A] truncate">{c.name}</div>
                    <div className="text-xs text-slate-500 truncate">
                      /companies/{c.slug} · {count} record(s)
                    </div>
                  </div>
                </div>
                <Link
                  to={`/companies/${c.slug}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline whitespace-nowrap"
                >
                  View page <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            );
          })}
        </div>
      </div>

      {/* Categories Management */}
      <div className="lg:col-span-5 space-y-6">
        <form onSubmit={handleAddCategory} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-display font-bold text-[#0B1F3A]">Manage Job Categories</h2>
          <input
            type="text"
            required
            value={catForm.name}
            onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
            placeholder="Category name (e.g. Off-Campus)"
            className="w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs"
          />
          <input
            type="text"
            value={catForm.description}
            onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
            placeholder="Short description..."
            className="w-full px-3 py-2 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] rounded-lg hover:bg-[#132C4E]"
          >
            <Plus className="w-3.5 h-3.5" /> Save Category
          </button>
        </form>

        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {categories.map((cat) => (
            <div key={cat.id} className="p-4 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-[#0B1F3A]">{cat.name}</div>
                <div className="text-xs text-slate-500">/categories/{cat.slug}</div>
              </div>
              <button
                type="button"
                onClick={() => void handleDeleteCategory(cat.id)}
                className="text-slate-400 hover:text-red-600 p-1"
                aria-label={`Delete ${cat.name}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
