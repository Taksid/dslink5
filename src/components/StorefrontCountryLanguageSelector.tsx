import React, { useState } from 'react';
import {
  STOREFRONT_COUNTRIES,
  WORLDWIDE_MARKET,
  getStorefrontCountry,
  getSavedCountryPreference,
  saveCountryPreference,
  getSavedLangPreference,
  saveLangPreference,
  isRtlLanguage,
  type StorefrontCountryMarket,
} from '../lib/storefrontLocalization';
import { RETAILER_LANGUAGES } from '../data/isoCountries';
import { Globe, Check, ChevronDown, X, ShieldCheck } from 'lucide-react';

interface SelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentCountry: string;
  currentLang: string;
  onUpdate: (country: string, lang: string) => void;
}

export const StorefrontCountryLanguageModal: React.FC<SelectorModalProps> = ({
  isOpen,
  onClose,
  currentCountry,
  currentLang,
  onUpdate,
}) => {
  const [selectedCountry, setSelectedCountry] = useState(currentCountry);
  const [selectedLang, setSelectedLang] = useState(currentLang);
  const [searchQuery, setSearchQuery] = useState('');

  if (!isOpen) return null;

  const countryMarket = getStorefrontCountry(selectedCountry);
  const availableLangs = countryMarket.supportedLangs.length > 0
    ? countryMarket.supportedLangs
    : ['en', 'bn', 'my', 'zh-hans'];

  const filteredCountries = STOREFRONT_COUNTRIES.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.iso2.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.currency.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSave = () => {
    saveCountryPreference(selectedCountry);
    saveLangPreference(selectedLang);
    onUpdate(selectedCountry, selectedLang);
    onClose();
    window.location.reload();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-2xl bg-[#0b0f19] border border-cyan-500/30 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/70 bg-black/40">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <Globe className="w-5 h-5 animate-spin-slow" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Select Country & Language</h2>
              <p className="text-xs text-slate-400">
                Choose your delivery market and preferred local language. Currency remains locked to your delivery country.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Country Selection */}
          <div className="space-y-3">
            <label className="text-sm font-semibold text-cyan-300 flex items-center justify-between">
              <span>Delivery Country / Market</span>
              <span className="text-xs text-slate-400 font-normal">
                Determines currency ({countryMarket.currency}) & fulfillment
              </span>
            </label>
            <input
              type="text"
              placeholder="Search country by name or currency..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-4 py-2.5 bg-black/50 border border-slate-800/70 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 transition text-sm"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
              {filteredCountries.map((c) => {
                const isSelected = selectedCountry === c.iso2;
                return (
                  <button
                    key={c.iso2}
                    type="button"
                    onClick={() => {
                      setSelectedCountry(c.iso2);
                      if (!c.supportedLangs.includes(selectedLang)) {
                        setSelectedLang(c.defaultLang);
                      }
                    }}
                    className={`flex items-center justify-between p-3 rounded-xl border text-left transition ${
                      isSelected
                        ? 'bg-cyan-500/20 border-cyan-500 text-white shadow-lg shadow-cyan-500/10'
                        : 'bg-black/30 border-white/5 text-slate-300 hover:bg-white/5 hover:border-slate-800/70'
                    }`}
                  >
                    <div>
                      <div className="font-medium text-sm flex items-center gap-2">
                        <span>{c.name}</span>
                        <span className="text-xs px-1.5 py-0.5 rounded bg-white/10 font-mono text-cyan-300">
                          {c.currency}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400">{c.region}</div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-cyan-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Language Selection */}
          <div className="space-y-3 pt-2 border-t border-slate-800/70">
            <label className="text-sm font-semibold text-cyan-300 flex items-center justify-between">
              <span>Display Language</span>
              <span className="text-xs text-slate-400 font-normal">
                Independent of currency & pricing
              </span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {availableLangs.map((langCode) => {
                const meta = RETAILER_LANGUAGES[langCode] || {
                  nativeLabel: langCode.toUpperCase(),
                  englishName: langCode,
                  dir: 'ltr',
                };
                const isSelected = selectedLang === langCode;
                return (
                  <button
                    key={langCode}
                    type="button"
                    onClick={() => setSelectedLang(langCode)}
                    className={`flex items-center justify-between p-3 rounded-xl border text-left transition ${
                      isSelected
                        ? 'bg-cyan-500/20 border-cyan-500 text-white'
                        : 'bg-black/30 border-white/5 text-slate-300 hover:bg-white/5 hover:border-slate-800/70'
                    }`}
                  >
                    <div>
                      <div className="font-medium text-sm">{meta.nativeLabel}</div>
                      <div className="text-xs text-slate-400">{meta.englishName}</div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-cyan-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Summary Box */}
          <div className="p-4 rounded-xl bg-cyan-950/30 border border-cyan-500/20 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
            <div className="text-xs text-slate-300 space-y-1">
              <p className="font-semibold text-white">
                Market: {countryMarket.name} ({countryMarket.currency})
              </p>
              <p className="text-slate-400">
                Prices and checkout will be computed in {countryMarket.currency}. Bangladesh orders remain strictly in BDT with zero FX conversion.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-800/70 bg-black/60">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-white/10 transition"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-6 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 text-white rounded-xl text-sm font-semibold shadow-lg shadow-cyan-500/25 hover:brightness-110 transition"
          >
            Apply & Update Store
          </button>
        </div>
      </div>
    </div>
  );
};
