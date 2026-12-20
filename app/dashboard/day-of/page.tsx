'use client';

import React, { useState, useMemo } from 'react';
import { useWedding } from '@/lib/store';
import {
  SangeetPerformance,
  McPronunciationEntry,
  PhotoShotItem,
  PhotoShotPhase,
  EmergencyContact,
} from '@/lib/types';
import {
  Music,
  Mic,
  Camera,
  FileText,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Printer,
  CheckCircle2,
  Circle,
  Sparkles,
  Phone,
  Clock,
  Users,
  ShieldCheck,
  ExternalLink,
} from 'lucide-react';

type StudioTab = 'sangeet' | 'mc' | 'shots' | 'callsheet';

const PHOTO_PHASES: { id: PhotoShotPhase; label: string }[] = [
  { id: 'getting_ready', label: 'Getting Ready & Details' },
  { id: 'first_look', label: 'First Look & Couple Portraits' },
  { id: 'baraat', label: 'Baraat & Milni' },
  { id: 'ceremony', label: 'Ceremony & Pheras' },
  { id: 'mandap_family', label: 'Mandap Family Combinations' },
  { id: 'cocktail', label: 'Cocktail & Bridal Party' },
  { id: 'reception', label: 'Reception & Grand Entrances' },
];

const STARTER_DESI_SHOTS: Omit<PhotoShotItem, 'id'>[] = [
  { title: 'Bridal Lehenga, Jewelry, Chooda & Kalire Flat-Lay', phase: 'getting_ready', participants: 'Details', priority: 'must_have', completed: false },
  { title: 'Groom Sehra Bandi & Turban Tying with Family', phase: 'getting_ready', participants: 'Groom, Parents, Siblings', priority: 'must_have', completed: false },
  { title: 'Bride First Look with Parents & Siblings', phase: 'first_look', participants: 'Bride, Bride Parents, Siblings', priority: 'must_have', completed: false },
  { title: 'Couple Private First Look & Portraits', phase: 'first_look', participants: 'Bride & Groom', priority: 'must_have', completed: false },
  { title: 'Baraat Procession, Dhol & Groom Entry', phase: 'baraat', participants: 'Groom, Groomsmen, Groom Family', priority: 'must_have', completed: false },
  { title: 'Milni — Fathers, Mothers & Siblings Garland Exchange', phase: 'baraat', participants: 'Both Immediate Families', priority: 'must_have', completed: false },
  { title: 'Kanyadaan, Varmala & Mangal Pheras', phase: 'ceremony', participants: 'Bride, Groom, Parents, Pandit Ji', priority: 'must_have', completed: false },
  { title: 'Mandap Shot #1: Couple + Bride Immediate Family', phase: 'mandap_family', participants: 'Bride Parents & Siblings', priority: 'must_have', completed: false },
  { title: 'Mandap Shot #2: Couple + Groom Immediate Family', phase: 'mandap_family', participants: 'Groom Parents & Siblings', priority: 'must_have', completed: false },
  { title: 'Mandap Shot #3: Couple + Both Parents Together', phase: 'mandap_family', participants: 'All 4 Parents', priority: 'must_have', completed: false },
  { title: 'Mandap Shot #4: Couple + Grandparents & Extended Elders', phase: 'mandap_family', participants: 'Grandparents, Uncles, Aunts', priority: 'must_have', completed: false },
  { title: 'Full Bridal Party (Bridesmaids & Groomsmen)', phase: 'cocktail', participants: 'Bridal Party', priority: 'must_have', completed: false },
  { title: 'Reception Grand Entrances, First Dance & Cake Cutting', phase: 'reception', participants: 'Couple, Bridal Party, Parents', priority: 'must_have', completed: false },
];

export default function DayOfStudioPage() {
  const { wedding, events, vendors, venues, dayOfStudio, updateDayOfStudio, isReadOnly } =
    useWedding();
  const [activeTab, setActiveTab] = useState<StudioTab>('sangeet');

  // Sangeet form
  const [perfForm, setPerfForm] = useState({
    title: '',
    performers: '',
    groupLabel: 'Bridesmaids',
    songName: '',
    songUrl: '',
    durationMinutes: 4,
    rehearsalStatus: 'practicing' as SangeetPerformance['rehearsalStatus'],
    mcIntro: '',
    lightingCue: '',
  });

  // MC Pronunciation form
  const [mcForm, setMcForm] = useState({
    personName: '',
    phoneticGuide: '',
    role: "Bride's Parents",
    entranceSong: '',
    notes: '',
  });

  // Photo shot form
  const [shotForm, setShotForm] = useState({
    title: '',
    phase: 'mandap_family' as PhotoShotPhase,
    participants: '',
    wranglerName: '',
    priority: 'must_have' as PhotoShotItem['priority'],
  });

  // Emergency Contact form
  const [contactForm, setContactForm] = useState({
    name: '',
    role: '',
    phone: '',
    notes: '',
  });

  const performances = dayOfStudio.sangeetPerformances || [];
  const mcEntries = dayOfStudio.mcPronunciations || [];
  const shots = dayOfStudio.photoShotList || [];
  const emergencyContacts = dayOfStudio.emergencyContacts || [];

  const totalSangeetMins = useMemo(
    () => performances.reduce((s, p) => s + (Number(p.durationMinutes) || 0), 0),
    [performances]
  );

  const confirmedVendors = useMemo(
    () => vendors.filter((v) => v.status === 'confirmed' || v.status === 'completed'),
    [vendors]
  );

  const coupleTitle =
    wedding?.brideName && wedding?.groomName
      ? `${wedding.brideName} & ${wedding.groomName}`
      : 'Our Wedding';

  // --- Handlers: Sangeet ---
  const handleAddPerf = (e: React.FormEvent) => {
    e.preventDefault();
    if (!perfForm.title.trim()) return;
    const item: SangeetPerformance = {
      id: `perf-${Date.now()}`,
      title: perfForm.title.trim(),
      performers: perfForm.performers.trim(),
      groupLabel: perfForm.groupLabel.trim() || 'Family',
      songName: perfForm.songName.trim(),
      songUrl: perfForm.songUrl.trim() || undefined,
      durationMinutes: Math.max(1, Number(perfForm.durationMinutes) || 3),
      rehearsalStatus: perfForm.rehearsalStatus,
      mcIntro: perfForm.mcIntro.trim() || undefined,
      lightingCue: perfForm.lightingCue.trim() || undefined,
    };
    updateDayOfStudio({ sangeetPerformances: [...performances, item] });
    setPerfForm({
      title: '',
      performers: '',
      groupLabel: 'Bridesmaids',
      songName: '',
      songUrl: '',
      durationMinutes: 4,
      rehearsalStatus: 'practicing',
      mcIntro: '',
      lightingCue: '',
    });
  };

  const movePerf = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= performances.length) return;
    const next = [...performances];
    [next[idx], next[target]] = [next[target], next[idx]];
    updateDayOfStudio({ sangeetPerformances: next });
  };

  // --- Handlers: MC Pronunciations ---
  const handleAddMc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mcForm.personName.trim()) return;
    const item: McPronunciationEntry = {
      id: `mc-${Date.now()}`,
      personName: mcForm.personName.trim(),
      phoneticGuide: mcForm.phoneticGuide.trim(),
      role: mcForm.role.trim() || 'VIP Family',
      entranceSong: mcForm.entranceSong.trim() || undefined,
      notes: mcForm.notes.trim() || undefined,
    };
    updateDayOfStudio({ mcPronunciations: [...mcEntries, item] });
    setMcForm({ personName: '', phoneticGuide: '', role: 'Bridal Party', entranceSong: '', notes: '' });
  };

  const moveMc = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= mcEntries.length) return;
    const next = [...mcEntries];
    [next[idx], next[target]] = [next[target], next[idx]];
    updateDayOfStudio({ mcPronunciations: next });
  };

  // --- Handlers: Photo Shots ---
  const handleAddShot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shotForm.title.trim()) return;
    const item: PhotoShotItem = {
      id: `shot-${Date.now()}`,
      title: shotForm.title.trim(),
      phase: shotForm.phase,
      participants: shotForm.participants.trim(),
      wranglerName: shotForm.wranglerName.trim() || undefined,
      priority: shotForm.priority,
      completed: false,
    };
    updateDayOfStudio({ photoShotList: [...shots, item] });
    setShotForm({ title: '', phase: shotForm.phase, participants: '', wranglerName: shotForm.wranglerName, priority: 'must_have' });
  };

  const handleLoadStarterShots = () => {
    const existingTitles = new Set(shots.map((s) => s.title.toLowerCase()));
    const toAdd: PhotoShotItem[] = STARTER_DESI_SHOTS.filter(
      (s) => !existingTitles.has(s.title.toLowerCase())
    ).map((s, i) => ({ ...s, id: `shot-starter-${Date.now()}-${i}` }));
    if (toAdd.length > 0) {
      updateDayOfStudio({ photoShotList: [...shots, ...toAdd] });
    }
  };

  // --- Handlers: Emergency Contacts ---
  const handleAddEmergencyContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.name.trim() || !contactForm.phone.trim()) return;
    const item: EmergencyContact = {
      id: `em-${Date.now()}`,
      name: contactForm.name.trim(),
      role: contactForm.role.trim() || 'Family Point-of-Contact',
      phone: contactForm.phone.trim(),
      notes: contactForm.notes.trim() || undefined,
    };
    updateDayOfStudio({ emergencyContacts: [...emergencyContacts, item] });
    setContactForm({ name: '', role: '', phone: '', notes: '' });
  };

  return (
    <div className="space-y-6 pb-12 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-stone-900">
            Day-Of Execution Studio
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-1">
            Sangeet show order, MC name pronunciations, family photo shot lists, and a 1-page price-free Vendor Call Sheet.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-black text-amber-200 font-bold text-xs shadow-sm cursor-pointer self-start"
        >
          <Printer className="w-4 h-4 text-amber-400" />
          <span>Print / Save Active Sheet as PDF</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 bg-white p-1.5 rounded-2xl border border-stone-200 shadow-2xs print:hidden">
        {(
          [
            { id: 'sangeet', label: 'Sangeet Show & Cues', icon: Music, count: performances.length },
            { id: 'mc', label: 'MC Pronunciation & Entrances', icon: Mic, count: mcEntries.length },
            { id: 'shots', label: 'Family Photo Shot List', icon: Camera, count: shots.length },
            { id: 'callsheet', label: '1-Page Vendor Call Sheet', icon: FileText, count: confirmedVendors.length },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-amber-600 to-rose-700 text-white shadow-sm'
                  : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                  active ? 'bg-white/20 text-white' : 'bg-stone-100 text-stone-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* TAB 1: SANGEET PERFORMANCE & MUSIC CUE MANAGER                    */}
      {/* ================================================================= */}
      {activeTab === 'sangeet' && (
        <div className="space-y-5">
          {!isReadOnly && (
            <form
              onSubmit={handleAddPerf}
              className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 text-xs shadow-2xs print:hidden"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-stone-900 text-sm flex items-center gap-2">
                  <Music className="w-4 h-4 text-purple-600" />
                  <span>Add Sangeet / Reception Dance Performance</span>
                </h2>
                <span className="text-[11px] font-semibold text-purple-800 bg-purple-50 px-2.5 py-1 rounded-full border border-purple-200">
                  Total Show Runtime: ~{totalSangeetMins} min
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={perfForm.title}
                  onChange={(e) => setPerfForm({ ...perfForm, title: e.target.value })}
                  placeholder="Act Title (e.g. Bridesmaids Bollywood Medley) *"
                  className="px-3 py-2 rounded-xl border border-stone-300"
                />
                <input
                  type="text"
                  value={perfForm.performers}
                  onChange={(e) => setPerfForm({ ...perfForm, performers: e.target.value })}
                  placeholder="Performers (e.g. Priya, Meera, Rhea)"
                  className="px-3 py-2 rounded-xl border border-stone-300"
                />
                <input
                  type="text"
                  value={perfForm.songName}
                  onChange={(e) => setPerfForm({ ...perfForm, songName: e.target.value })}
                  placeholder="Song / Mix Title (e.g. London Thumakda Mix)"
                  className="px-3 py-2 rounded-xl border border-stone-300"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="url"
                  value={perfForm.songUrl}
                  onChange={(e) => setPerfForm({ ...perfForm, songUrl: e.target.value })}
                  placeholder="MP3 / Drive / Spotify Link (optional)"
                  className="px-3 py-2 rounded-xl border border-stone-300"
                />
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={perfForm.durationMinutes}
                  onChange={(e) => setPerfForm({ ...perfForm, durationMinutes: Number(e.target.value) })}
                  placeholder="Duration (min)"
                  className="px-3 py-2 rounded-xl border border-stone-300"
                />
                <select
                  value={perfForm.rehearsalStatus}
                  onChange={(e) => setPerfForm({ ...perfForm, rehearsalStatus: e.target.value as any })}
                  className="px-3 py-2 rounded-xl border border-stone-300 bg-white"
                >
                  <option value="not_started">Not Started</option>
                  <option value="practicing">Practicing</option>
                  <option value="ready">Stage Ready ✓</option>
                </select>
                <input
                  type="text"
                  value={perfForm.mcIntro}
                  onChange={(e) => setPerfForm({ ...perfForm, mcIntro: e.target.value })}
                  placeholder="MC Intro Line / Lighting Cue"
                  className="px-3 py-2 rounded-xl border border-stone-300"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add to Show Lineup</span>
                </button>
              </div>
            </form>
          )}

          <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <h3 className="font-bold font-serif text-lg text-stone-900">
                  {coupleTitle} — DJ &amp; MC Performance Show Sheet
                </h3>
                <p className="text-xs text-stone-500">
                  {performances.length} Acts · Estimated Total Runtime: {totalSangeetMins} minutes
                </p>
              </div>
            </div>

            {performances.length === 0 ? (
              <p className="text-xs text-stone-400 text-center py-8">
                No performances added yet. Add your Bridesmaids, Groomsmen, Siblings, and Parents acts above to build a clean DJ Show Sheet!
              </p>
            ) : (
              <div className="space-y-2.5">
                {performances.map((p, idx) => (
                  <div
                    key={p.id}
                    className="p-3.5 rounded-xl border border-stone-200 bg-stone-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-900 font-bold flex items-center justify-center shrink-0">
                        #{idx + 1}
                      </div>
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-stone-900 text-sm">{p.title}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-200 text-stone-700">
                            {p.durationMinutes} min
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              p.rehearsalStatus === 'ready'
                                ? 'bg-emerald-100 text-emerald-800'
                                : p.rehearsalStatus === 'practicing'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-stone-100 text-stone-600'
                            }`}
                          >
                            {p.rehearsalStatus === 'ready'
                              ? 'Stage Ready'
                              : p.rehearsalStatus === 'practicing'
                              ? 'Practicing'
                              : 'Not Started'}
                          </span>
                        </div>
                        {p.performers && (
                          <p className="text-stone-600">
                            <strong>Performers:</strong> {p.performers}
                          </p>
                        )}
                        <div className="flex items-center gap-3 flex-wrap text-stone-500">
                          {p.songName && <span>🎵 {p.songName}</span>}
                          {p.songUrl && (
                            <a
                              href={p.songUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-purple-700 hover:underline font-semibold"
                            >
                              <span>Track Link</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          {p.mcIntro && <span>🎤 &quot;{p.mcIntro}&quot;</span>}
                        </div>
                      </div>
                    </div>

                    {!isReadOnly && (
                      <div className="flex items-center gap-1 shrink-0 print:hidden">
                        <button
                          type="button"
                          onClick={() => movePerf(idx, -1)}
                          disabled={idx === 0}
                          className="p-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => movePerf(idx, 1)}
                          disabled={idx === performances.length - 1}
                          className="p-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 disabled:opacity-30 cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateDayOfStudio({
                              sangeetPerformances: performances.map((item) =>
                                item.id === p.id
                                  ? {
                                      ...item,
                                      rehearsalStatus:
                                        item.rehearsalStatus === 'ready' ? 'practicing' : 'ready',
                                    }
                                  : item
                              ),
                            })
                          }
                          className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-semibold text-[11px] cursor-pointer"
                        >
                          {p.rehearsalStatus === 'ready' ? 'Ready ✓' : 'Mark Ready'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateDayOfStudio({
                              sangeetPerformances: performances.filter((x) => x.id !== p.id),
                            })
                          }
                          className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: MC PRONUNCIATION GUIDE & GRAND ENTRANCE SCRIPT             */}
      {/* ================================================================= */}
      {activeTab === 'mc' && (
        <div className="space-y-5">
          {!isReadOnly && (
            <form
              onSubmit={handleAddMc}
              className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 text-xs shadow-2xs print:hidden"
            >
              <h2 className="font-bold text-stone-900 text-sm flex items-center gap-2">
                <Mic className="w-4 h-4 text-rose-600" />
                <span>Add Grand Entrance / VIP Name Pronunciation</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={mcForm.personName}
                  onChange={(e) => setMcForm({ ...mcForm, personName: e.target.value })}
                  placeholder="Full Name(s) (e.g. Rajesh & Sunita Shah) *"
                  className="px-3 py-2 rounded-xl border border-stone-300"
                />
                <input
                  type="text"
                  value={mcForm.phoneticGuide}
                  onChange={(e) => setMcForm({ ...mcForm, phoneticGuide: e.target.value })}
                  placeholder="Phonetic Guide (e.g. Rah-jesh & Soo-nee-tah)"
                  className="px-3 py-2 rounded-xl border border-stone-300"
                />
                <input
                  type="text"
                  value={mcForm.role}
                  onChange={(e) => setMcForm({ ...mcForm, role: e.target.value })}
                  placeholder="Role (e.g. Bride's Parents / Pair #1)"
                  className="px-3 py-2 rounded-xl border border-stone-300"
                />
                <input
                  type="text"
                  value={mcForm.entranceSong}
                  onChange={(e) => setMcForm({ ...mcForm, entranceSong: e.target.value })}
                  placeholder="Walk-In Song & Timestamp (e.g. 0:45)"
                  className="px-3 py-2 rounded-xl border border-stone-300"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add to MC Script</span>
                </button>
              </div>
            </form>
          )}

          <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 shadow-2xs">
            <h3 className="font-bold font-serif text-lg text-stone-900 border-b border-stone-100 pb-3">
              {coupleTitle} — MC Name Pronunciation &amp; Grand Entrance Script
            </h3>
            {mcEntries.length === 0 ? (
              <p className="text-xs text-stone-400 text-center py-8">
                Add your parents, siblings, bridal party pairs, and couple entrance above so your MC pronounces every single name flawlessly!
              </p>
            ) : (
              <div className="space-y-2">
                {mcEntries.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className="p-3.5 rounded-xl border border-stone-200 bg-stone-50/50 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-lg bg-rose-100 text-rose-800 font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-stone-900 text-sm">{entry.personName}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900">
                            {entry.role}
                          </span>
                        </div>
                        {entry.phoneticGuide && (
                          <p className="text-rose-800 font-semibold mt-0.5">
                            Say: &quot;{entry.phoneticGuide}&quot;
                          </p>
                        )}
                        {entry.entranceSong && (
                          <p className="text-stone-500 mt-0.5">🎵 Song Cue: {entry.entranceSong}</p>
                        )}
                      </div>
                    </div>
                    {!isReadOnly && (
                      <div className="flex items-center gap-1 print:hidden">
                        <button
                          type="button"
                          onClick={() => moveMc(idx, -1)}
                          disabled={idx === 0}
                          className="p-1.5 rounded-lg border border-stone-200 bg-white disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveMc(idx, 1)}
                          disabled={idx === mcEntries.length - 1}
                          className="p-1.5 rounded-lg border border-stone-200 bg-white disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateDayOfStudio({
                              mcPronunciations: mcEntries.filter((x) => x.id !== entry.id),
                            })
                          }
                          className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: FAMILY PHOTO SHOT LIST BUILDER                             */}
      {/* ================================================================= */}
      {activeTab === 'shots' && (
        <div className="space-y-5">
          {!isReadOnly && (
            <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3 text-xs shadow-2xs print:hidden">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-stone-900 text-sm flex items-center gap-2">
                  <Camera className="w-4 h-4 text-amber-600" />
                  <span>Add Must-Have Photo / Mandap Group Shot</span>
                </h2>
                <button
                  type="button"
                  onClick={handleLoadStarterShots}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold text-[11px] cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Load Desi Wedding Starter Shot List (13 Shots)</span>
                </button>
              </div>
              <form onSubmit={handleAddShot} className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                <input
                  type="text"
                  required
                  value={shotForm.title}
                  onChange={(e) => setShotForm({ ...shotForm, title: e.target.value })}
                  placeholder="Shot Title (e.g. Couple + Maternal Uncles) *"
                  className="sm:col-span-2 px-3 py-2 rounded-xl border border-stone-300"
                />
                <select
                  value={shotForm.phase}
                  onChange={(e) => setShotForm({ ...shotForm, phase: e.target.value as PhotoShotPhase })}
                  className="px-3 py-2 rounded-xl border border-stone-300 bg-white"
                >
                  {PHOTO_PHASES.map((ph) => (
                    <option key={ph.id} value={ph.id}>
                      {ph.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={shotForm.participants}
                  onChange={(e) => setShotForm({ ...shotForm, participants: e.target.value })}
                  placeholder="People Needed"
                  className="px-3 py-2 rounded-xl border border-stone-300"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
                >
                  + Add Shot
                </button>
              </form>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4 shadow-2xs">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <h3 className="font-bold font-serif text-lg text-stone-900">
                {coupleTitle} — Photographer &amp; Family Wrangler Shot List
              </h3>
              <span className="text-xs font-bold text-emerald-700">
                {shots.filter((s) => s.completed).length} / {shots.length} Captured
              </span>
            </div>

            {shots.length === 0 ? (
              <p className="text-xs text-stone-400 text-center py-8">
                Click &quot;Load Desi Wedding Starter Shot List&quot; above to pre-populate key South Asian ceremony &amp; Mandap family combinations!
              </p>
            ) : (
              PHOTO_PHASES.map((phase) => {
                const phaseShots = shots.filter((s) => s.phase === phase.id);
                if (phaseShots.length === 0) return null;
                return (
                  <div key={phase.id} className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800 bg-amber-50 px-3 py-1.5 rounded-lg">
                      {phase.label} ({phaseShots.length})
                    </h4>
                    <div className="space-y-1.5">
                      {phaseShots.map((shot) => (
                        <div
                          key={shot.id}
                          className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-stone-200 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              !isReadOnly &&
                              updateDayOfStudio({
                                photoShotList: shots.map((x) =>
                                  x.id === shot.id ? { ...x, completed: !x.completed } : x
                                ),
                              })
                            }
                            className="flex items-center gap-2.5 text-left cursor-pointer"
                          >
                            {shot.completed ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            ) : (
                              <Circle className="w-4 h-4 text-stone-300 shrink-0" />
                            )}
                            <div>
                              <span
                                className={`font-semibold ${
                                  shot.completed ? 'line-through text-stone-400' : 'text-stone-900'
                                }`}
                              >
                                {shot.title}
                              </span>
                              {shot.participants && (
                                <span className="text-stone-500 ml-2">· {shot.participants}</span>
                              )}
                            </div>
                          </button>
                          {!isReadOnly && (
                            <button
                              type="button"
                              onClick={() =>
                                updateDayOfStudio({
                                  photoShotList: shots.filter((x) => x.id !== shot.id),
                                })
                              }
                              className="p-1 text-stone-400 hover:text-rose-600 cursor-pointer print:hidden"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: 1-PAGE PRICE-FREE VENDOR & COORDINATOR DAY-OF CALL SHEET   */}
      {/* ================================================================= */}
      {activeTab === 'callsheet' && (
        <div className="space-y-5">
          {!isReadOnly && (
            <form
              onSubmit={handleAddEmergencyContact}
              className="bg-white rounded-2xl border border-stone-200 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs shadow-2xs print:hidden"
            >
              <input
                type="text"
                required
                value={contactForm.name}
                onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                placeholder="Emergency / Family Contact Name *"
                className="px-3 py-2 rounded-xl border border-stone-300"
              />
              <input
                type="text"
                value={contactForm.role}
                onChange={(e) => setContactForm({ ...contactForm, role: e.target.value })}
                placeholder="Role (e.g. Best Man, Bride's Brother)"
                className="px-3 py-2 rounded-xl border border-stone-300"
              />
              <input
                type="text"
                required
                value={contactForm.phone}
                onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
                placeholder="Cell Phone *"
                className="px-3 py-2 rounded-xl border border-stone-300"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-black text-amber-200 font-bold cursor-pointer"
              >
                + Add Emergency Contact
              </button>
            </form>
          )}

          <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-6 shadow-xs">
            <div className="flex items-start justify-between border-b-2 border-amber-500 pb-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-amber-700">
                  Official Vendor &amp; Coordinator Packet • Price-Free
                </span>
                <h2 className="text-2xl font-bold font-serif text-stone-900 mt-0.5">
                  {coupleTitle} — Day-Of Call Sheet
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  {wedding?.startDate || 'Dates TBD'} – {wedding?.endDate || ''} · {wedding?.venueName || wedding?.city || ''}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                <ShieldCheck className="w-3.5 h-3.5" />
                Zero Pricing Shown
              </span>
            </div>

            {/* Events Schedule */}
            <div className="space-y-2">
              <h3 className="font-bold text-stone-900 text-sm flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-amber-600" />
                <span>Event Schedule &amp; Venues ({events.length})</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                {events.map((ev) => (
                  <div key={ev.id} className="p-3 rounded-xl bg-stone-50 border border-stone-200">
                    <div className="font-bold text-stone-900">{ev.name}</div>
                    <div className="text-stone-600 mt-0.5">
                      {ev.date || 'TBD'} · {ev.startTime} – {ev.endTime}
                    </div>
                    <div className="text-stone-500 mt-0.5">
                      📍 {ev.venueName || 'TBD'} {ev.venueAddress ? `(${ev.venueAddress})` : ''}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Emergency Family Contacts */}
            <div className="space-y-2">
              <h3 className="font-bold text-stone-900 text-sm flex items-center gap-1.5">
                <Users className="w-4 h-4 text-rose-600" />
                <span>Day-Of Emergency &amp; Family Contacts</span>
              </h3>
              {emergencyContacts.length === 0 ? (
                <p className="text-xs text-stone-400">
                  Add your Best Man, Maid of Honor, Siblings, or Day Coordinator above so vendors never call the Bride/Groom on wedding day.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  {emergencyContacts.map((c) => (
                    <div
                      key={c.id}
                      className="p-3 rounded-xl bg-rose-50/50 border border-rose-200 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-bold text-stone-900">{c.name}</div>
                        <div className="text-[11px] text-rose-800 font-semibold">{c.role}</div>
                        <div className="text-stone-700 font-mono mt-0.5">{c.phone}</div>
                      </div>
                      {!isReadOnly && (
                        <button
                          type="button"
                          onClick={() =>
                            updateDayOfStudio({
                              emergencyContacts: emergencyContacts.filter((x) => x.id !== c.id),
                            })
                          }
                          className="p-1 text-stone-400 hover:text-rose-600 print:hidden cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Confirmed Vendor Contacts (Strict Price-Free) */}
            <div className="space-y-2">
              <h3 className="font-bold text-stone-900 text-sm flex items-center gap-1.5">
                <Phone className="w-4 h-4 text-emerald-600" />
                <span>Confirmed Vendor Directory ({confirmedVendors.length})</span>
              </h3>
              {confirmedVendors.length === 0 ? (
                <p className="text-xs text-stone-400">No confirmed vendors yet.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {confirmedVendors.map((v) => (
                    <div key={v.id} className="p-3 rounded-xl border border-stone-200 bg-white">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-stone-900">{v.name}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-700">
                          {v.category}
                        </span>
                      </div>
                      <div className="text-stone-600 mt-1">
                        {v.contactPerson ? `${v.contactPerson} · ` : ''}
                        {v.phone || 'Phone TBD'} {v.email ? `· ${v.email}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Main Venues */}
            {venues.filter((v) => v.isSelectedOfficialVenue).length > 0 && (
              <div className="text-xs text-stone-500 pt-2 border-t border-stone-100">
                Primary Venue Contact:{' '}
                {venues
                  .filter((v) => v.isSelectedOfficialVenue)
                  .map((v) => `${v.name} (${v.address}, ${v.city}, ${v.state})`)
                  .join(' · ')}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
