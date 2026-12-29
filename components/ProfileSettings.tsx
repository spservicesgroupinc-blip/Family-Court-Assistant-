import { FREE, LEGAL, getSettings, saveSettings } from '../services/openRouterService';
import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { UserProfile } from '../types';
import { buildIndianaCaption, getProfileCompleteness } from '../utils/legalFormatting';

interface ProfileSettingsProps {
  profile: UserProfile;
  onSave: (profile: UserProfile) => Promise<boolean>;
  onNotify: (tone: 'success' | 'error' | 'info', message: string) => void;
}

const ProfileSettings: React.FC<ProfileSettingsProps> = ({ profile, onSave, onNotify }) => {
  const [formData, setFormData] = useState<UserProfile>(profile);
  const [justSaved, setJustSaved] = useState(false);

  const [ai, setAi] = useState(getSettings);
  const [configured,setConfigured] = useState<boolean | null>(null);
  React.useEffect(()=>{
    fetch('/api/openrouter',{cache:'no-store'}).then(r=>r.json())
      .then(data=>setConfigured(data.configured===true)).catch(()=>setConfigured(false));
  },[]);

  const caption = buildIndianaCaption(formData);
  const completeness = getProfileCompleteness(formData);

  const handleChange = (field: keyof UserProfile, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (justSaved) setJustSaved(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(await onSave(formData))) return;
    setJustSaved(true);
    onNotify('success', 'Case caption profile saved.');
    setTimeout(() => setJustSaved(false), 3000);
  };

  return (
    <div className="h-full overflow-y-auto legal-scroll">
      <div className="max-w-6xl mx-auto px-6 md:px-10 py-8 md:py-10 pb-24 md:pb-12">
        <header className="pb-6 border-b border-slate-200 mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-legal-600 mb-2">
              Indiana Pleading Header · Local Browser Session
            </p>
            <h1 className="font-serif text-3xl font-bold text-legal-900 tracking-tight">Case Profile</h1>
            <p className="text-sm text-slate-600 mt-1">
              Details entered here populate your court captions and pro se signature blocks automatically.
            </p>
          </div>
          <p className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
            {completeness.filledCount} / {completeness.totalRequired} required fields complete
          </p>
        </header>

        <form
          className="mb-8 rounded-lg border border-slate-200 bg-white p-6"
          onSubmit={(e) => {
            e.preventDefault();
            saveSettings(configured ? '' : ai.key, ai.model);
            onNotify('success', 'OpenRouter settings applied.');
          }}
        >
          <h2 className="font-serif text-xl font-bold text-legal-900">OpenRouter</h2>
          <div className="mt-3 flex flex-wrap items-end gap-4 text-sm">
            <label className="flex-1 min-w-48">
              AI model
              <select
                className="mt-1 block w-full rounded border border-slate-300 p-2"
                value={ai.model}
                onChange={(e) => setAi({ ...ai, model: e.target.value })}
              >
                <option value={FREE}>Free Auto</option>
                <option value={LEGAL}>GLM 5.3 FlashX Legal (paid)</option>
              </select>
            </label>
            {configured === false && <label className="flex-1 min-w-48">
              Temporary OpenRouter key
              <input
                className="mt-1 block w-full rounded border border-slate-300 p-2"
                type="password"
                autoComplete="off"
                placeholder="sk-or-…"
                value={ai.key}
                onChange={(e) => setAi({ ...ai, key: e.target.value })}
              />
            </label>}
            <button type="submit" className="rounded bg-legal-900 px-4 py-2 text-white">
              Apply AI settings
            </button>
          </div>
          <p className="mt-3 text-xs text-slate-600">
            {configured === null ? 'Checking server settings…' : configured ? 'Server key configured.' : 'Server key missing. Set OPENROUTER_API_KEY on the server. A temporary key clears on refresh.'} AI requests send prompts and relevant case data to OpenRouter and its
            providers.
            {ai.model === FREE
              ? ' Free Auto uses free models without live search.'
              : ' GLM uses credits. Research and chat web searches can cost extra.'}
          </p>
        </form>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 md:p-8 space-y-6"
          >
            <div>
              <span className="block text-sm font-semibold text-slate-800 mb-2">
                Your Role in This Cause
              </span>
              <div className="grid grid-cols-2 gap-3">
                {(['Petitioner', 'Respondent'] as const).map((roleOption) => {
                  const selected = formData.role === roleOption;
                  return (
                    <label
                      key={roleOption}
                      className={`flex items-center gap-3 px-4 py-3 rounded-md border text-sm font-medium cursor-pointer transition-colors ${
                        selected
                          ? 'bg-legal-50 border-legal-600 text-legal-900'
                          : 'bg-white border-slate-300 text-slate-700 hover:border-slate-400'
                      }`}
                    >
                      <input
                        type="radio"
                        name="role"
                        checked={selected}
                        onChange={() => handleChange('role', roleOption)}
                        className="w-4 h-4 accent-legal-900 focus:ring-brass-600"
                      />
                      <span>{roleOption}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label
                  htmlFor="profile-full-name"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Your Full Legal Name
                </label>
                <input
                  id="profile-full-name"
                  type="text"
                  value={formData.fullName}
                  onChange={(e) => handleChange('fullName', e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 focus:border-legal-600 rounded-md text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-opponent"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Opposing Party Name
                </label>
                <input
                  id="profile-opponent"
                  type="text"
                  value={formData.opponentName}
                  onChange={(e) => handleChange('opponentName', e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 focus:border-legal-600 rounded-md text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-cause"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Cause Number
                </label>
                <input
                  id="profile-cause"
                  type="text"
                  value={formData.causeNumber}
                  onChange={(e) => handleChange('causeNumber', e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 focus:border-legal-600 rounded-md font-mono text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-county"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Indiana County
                </label>
                <input
                  id="profile-county"
                  type="text"
                  value={formData.county}
                  onChange={(e) => handleChange('county', e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 focus:border-legal-600 rounded-md text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-colors"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-children"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Minor Children (Initials &amp; Year of Birth recommended for filings)
              </label>
              <input
                id="profile-children"
                type="text"
                value={formData.children}
                onChange={(e) => handleChange('children', e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-slate-300 focus:border-legal-600 rounded-md text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-colors"
              />
            </div>

            <div className="pt-2 flex items-center gap-4">
              <button
                type="submit"
                className="px-6 py-3 bg-legal-900 hover:bg-legal-800 active:scale-[0.98] text-white text-sm font-semibold rounded-md transition-all duration-150 cursor-pointer"
              >
                Save Case Profile
              </button>
              {justSaved && (
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
                  <Check className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                  <span>Saved</span>
                </span>
              )}
            </div>
          </form>

          {/* Live Real-Time Court Caption Preview */}
          <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 md:p-8">
            <p className="text-xs font-medium text-brass-700 mb-4">Live Indiana Court Caption Preview</p>
            <div className="border-t border-b border-slate-200 py-5 space-y-4 font-serif text-sm text-slate-800">
              <div className="font-mono text-xs text-slate-700 space-y-1">
                <p>{caption.stateLine}</p>
                <p>{caption.countyLine}</p>
                <p className="pt-1 text-legal-900 font-medium">{caption.courtLine}</p>
                <p className="tabular-nums text-legal-800">{caption.causeNumberLine}</p>
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-1">
                <p className="font-mono text-[11px] text-slate-500 mb-1.5">
                  IN RE THE MARRIAGE / PATERNITY OF:
                </p>
                <p className="font-medium text-legal-900">{caption.petitionerLine}</p>
                <p className="font-mono text-[11px] text-slate-400">AND</p>
                <p className="font-medium text-legal-900">{caption.respondentLine}</p>
                {caption.childrenLine && (
                  <p className="pt-2 text-xs text-slate-600">{caption.childrenLine}</p>
                )}
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-4 leading-relaxed">
              Indiana Administrative Rule 9 recommends using initials for minor children in public court
              filings.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
};

export default ProfileSettings;
