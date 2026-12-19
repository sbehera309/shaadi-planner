'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useWedding } from '@/lib/store';
import { useAuth } from '@/lib/authContext';
import { ContractCategory, ContractDocument } from '@/lib/types';
import {
  CONTRACT_CATEGORIES,
  MAX_CONTRACT_SIZE_BYTES,
  fetchContractBlob,
  formatFileSize,
  mapVendorCategoryToContractCategory,
} from '@/lib/contractVault';
import { scanContractViaApi } from '@/lib/scanContractClient';
import { PrivateFinancialLock } from '@/components/PrivateFinancialLock';
import { Modal } from '@/components/Modal';
import {
  FileText,
  Upload,
  Download,
  Eye,
  Trash2,
  Search,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  FolderOpen,
  ShieldCheck,
  Image as ImageIcon,
  Paperclip,
  Loader2,
  Building2,
  Briefcase,
  X,
  Wand2,
} from 'lucide-react';

export default function ContractsVaultPage() {
  const {
    contracts,
    vendors,
    venues,
    wedding,
    activeWeddingDocId,
    isReadOnly,
    uploadContract,
    updateContract,
    deleteContract,
    addVendor,
    updateVendor,
  } = useWedding();
  const { user } = useAuth();

  // Upload form state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ContractCategory>('Venue');
  const [linkChoice, setLinkChoice] = useState<string>('general'); // 'general' | 'vendor:<id>' | 'venue:<id>'
  const [notes, setNotes] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isScanningAndSettingUp, setIsScanningAndSettingUp] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  // Filter & search state
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Preview & download state
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{
    contract: ContractDocument;
    url: string;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewDoc?.url) {
        URL.revokeObjectURL(previewDoc.url);
      }
    };
  }, [previewDoc]);

  const filteredContracts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return contracts.filter((c) => {
      if (selectedCategory !== 'All' && c.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.fileName.toLowerCase().includes(q) ||
        (c.linkedName || '').toLowerCase().includes(q) ||
        (c.notes || '').toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      );
    });
  }, [contracts, selectedCategory, searchQuery]);

  if (isReadOnly) {
    return <PrivateFinancialLock sectionName="Contracts Vault" />;
  }

  const handleFilePicked = (file: File | null) => {
    setUploadError(null);
    if (!file) return;
    if (file.size > MAX_CONTRACT_SIZE_BYTES) {
      setUploadError('File exceeds the 10 MB limit. Please compress or upload a smaller PDF/image.');
      return;
    }
    setSelectedFile(file);
    if (!title.trim()) {
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
      setTitle(cleanName);
    }
  };

  const handleLinkChange = (value: string) => {
    setLinkChoice(value);
    if (value.startsWith('vendor:')) {
      const vid = value.slice('vendor:'.length);
      const found = vendors.find((v) => v.id === vid);
      if (found) {
        setCategory(mapVendorCategoryToContractCategory(found.category));
        if (!title.trim()) setTitle(`${found.name} — Signed Contract`);
      }
    } else if (value.startsWith('venue:')) {
      const vid = value.slice('venue:'.length);
      const found = venues.find((v) => v.id === vid);
      if (found) {
        setCategory('Venue');
        if (!title.trim()) setTitle(`${found.name} — Venue Contract`);
      }
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setUploadError('Please select a PDF or image file to store.');
      return;
    }

    setIsUploading(true);
    setUploadError(null);
    setUploadSuccess(null);

    try {
      let linkedType: 'vendor' | 'venue' | 'general' = 'general';
      let linkedId: string | undefined;
      let linkedName: string | undefined;

      if (linkChoice.startsWith('vendor:')) {
        const vid = linkChoice.slice('vendor:'.length);
        const found = vendors.find((v) => v.id === vid);
        if (found) {
          linkedType = 'vendor';
          linkedId = found.id;
          linkedName = found.name;
        }
      } else if (linkChoice.startsWith('venue:')) {
        const vid = linkChoice.slice('venue:'.length);
        const found = venues.find((v) => v.id === vid);
        if (found) {
          linkedType = 'venue';
          linkedId = found.id;
          linkedName = found.name;
        }
      }

      await uploadContract({
        file: selectedFile,
        title: title.trim() || selectedFile.name,
        category,
        linkedType,
        linkedId,
        linkedName,
        notes,
      });

      setUploadSuccess(`Saved "${title.trim() || selectedFile.name}" to your private Contract Vault!`);
      setSelectedFile(null);
      setTitle('');
      setNotes('');
      setLinkChoice('general');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setTimeout(() => setUploadSuccess(null), 4000);
    } catch (err: any) {
      setUploadError(err?.message || 'Failed to save contract.');
    } finally {
      setIsUploading(false);
    }
  };

  const mergePaymentSchedules = (
    existing?: Array<{ id: string; label: string; amount: number; dueDate: string; status: 'scheduled' | 'paid'; paidDate?: string; paidBy: any; paymentMethod?: any; notes?: string }>,
    incoming?: Array<{ id: string; label: string; amount: number; dueDate: string; status: 'scheduled' | 'paid'; paidDate?: string; paidBy: any; paymentMethod?: any; notes?: string }>
  ) => {
    const base = Array.isArray(existing) ? [...existing] : [];
    const added: typeof base = [];
    for (const ms of Array.isArray(incoming) ? incoming : []) {
      const alreadyExists = base.some(
        (m) => m.dueDate === ms.dueDate && Math.abs((m.amount || 0) - (ms.amount || 0)) < 1
      );
      if (!alreadyExists) {
        base.push(ms);
        added.push(ms);
      }
    }
    return { merged: base, addedCount: added.length };
  };

  const handleScanAndSetupVendor = async () => {
    if (!selectedFile) {
      setUploadError('Please select a contract PDF or image first.');
      return;
    }

    setIsScanningAndSettingUp(true);
    setUploadError(null);
    setUploadSuccess(null);

    try {
      const explicitlyLinkedVendorBefore = linkChoice.startsWith('vendor:')
        ? vendors.find((v) => v.id === linkChoice.slice('vendor:'.length))
        : undefined;
      const json = await scanContractViaApi({
        file: selectedFile,
        weddingDate: wedding?.endDate || wedding?.startDate,
        existingAgreedAmount: explicitlyLinkedVendorBefore?.agreedAmount,
        existingDepositPaid: explicitlyLinkedVendorBefore?.depositPaid,
      });
      const ext = json.extracted;
      const normName = (s: string) =>
        s
          .toLowerCase()
          .replace(/\b(llc|inc\.?|ltd\.?|co\.?|team)\b/g, '')
          .replace(/[^a-z0-9]/g, '');
      const scannedNorm = normName(String(ext.name || ''));

      // Prefer the explicitly selected vendor in the "Link to Vendor" dropdown if chosen, otherwise match by curatedId or normalized name
      const explicitlyLinkedVendor = linkChoice.startsWith('vendor:')
        ? vendors.find((v) => v.id === linkChoice.slice('vendor:'.length))
        : undefined;

      const existingVendor =
        explicitlyLinkedVendor ||
        vendors.find(
          (v) =>
            (ext.curatedVendorId && v.curatedVendorId === ext.curatedVendorId) ||
            (scannedNorm.length >= 4 &&
              (normName(v.name) === scannedNorm ||
                normName(v.name).includes(scannedNorm) ||
                scannedNorm.includes(normName(v.name))))
        );

      let vendorId: string;
      let vendorName: string = ext.name || title.trim() || selectedFile.name;

      let addedReminderCount = 0;
      if (existingVendor) {
        const { merged, addedCount } = mergePaymentSchedules(
          existingVendor.paymentSchedule,
          ext.paymentSchedule
        );
        addedReminderCount = addedCount;
        updateVendor(existingVendor.id, {
          category: ext.category || existingVendor.category,
          contactPerson: ext.contactPerson || existingVendor.contactPerson,
          phone: ext.phone || existingVendor.phone,
          email: ext.email || existingVendor.email,
          agreedAmount: ext.agreedAmount > 0 ? ext.agreedAmount : existingVendor.agreedAmount,
          depositPaid: ext.depositPaid > 0 ? ext.depositPaid : existingVendor.depositPaid,
          status: ext.status || existingVendor.status,
          notes: ext.notes || existingVendor.notes,
          deliverables: ext.deliverables?.length ? ext.deliverables : existingVendor.deliverables,
          categoryDetails: { ...(existingVendor.categoryDetails || {}), ...(ext.categoryDetails || {}) },
          eventBreakdown: ext.eventBreakdown?.length ? ext.eventBreakdown : existingVendor.eventBreakdown,
          addOns: ext.addOns?.length ? ext.addOns : existingVendor.addOns,
          paymentSchedule: merged.length > 0 ? merged : existingVendor.paymentSchedule,
        });
        vendorId = existingVendor.id;
        vendorName = existingVendor.name;
      } else {
        addedReminderCount = Array.isArray(ext.paymentSchedule) ? ext.paymentSchedule.length : 0;
        const created = addVendor({
          name: vendorName,
          category: ext.category || 'Wedding Planner & Coordinator',
          contactPerson: ext.contactPerson || '',
          phone: ext.phone || '',
          email: ext.email || '',
          agreedAmount: Number(ext.agreedAmount) || 0,
          depositPaid: Number(ext.depositPaid) || 0,
          status: ext.status || 'confirmed',
          notes: ext.notes || '',
          deliverables: Array.isArray(ext.deliverables) ? ext.deliverables : [],
          categoryDetails: ext.categoryDetails || {},
          eventBreakdown: Array.isArray(ext.eventBreakdown) ? ext.eventBreakdown : [],
          addOns: Array.isArray(ext.addOns) ? ext.addOns : [],
          paymentSchedule: Array.isArray(ext.paymentSchedule) && ext.paymentSchedule.length > 0 ? ext.paymentSchedule : undefined,
          curatedVendorId: ext.curatedVendorId,
        });
        vendorId = created.id;
      }

      const mappedCat = mapVendorCategoryToContractCategory(ext.category);
      await uploadContract({
        file: selectedFile,
        title: title.trim() || `${vendorName} — Signed Contract`,
        category: mappedCat,
        linkedType: 'vendor',
        linkedId: vendorId,
        linkedName: vendorName,
        notes: notes.trim() || (ext.notes ? String(ext.notes).slice(0, 200) : undefined),
      });

      const amtText = ext.agreedAmount > 0 ? ` ($${Number(ext.agreedAmount).toLocaleString()} contract` + (ext.depositPaid > 0 ? `, $${Number(ext.depositPaid).toLocaleString()} deposit` : '') + ')' : '';
      const remText = addedReminderCount > 0 ? ` + ${addedReminderCount} new payment ${addedReminderCount === 1 ? 'reminder' : 'reminders'}` : '';
      setUploadSuccess(
        `Scanned & ${existingVendor ? 'updated' : 'created'} "${vendorName}"${amtText}${remText} in Vendors + Budget & Payments, and archived the contract copy!`
      );
      setSelectedFile(null);
      setTitle('');
      setNotes('');
      setLinkChoice('general');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setTimeout(() => setUploadSuccess(null), 6000);
    } catch (err: any) {
      setUploadError(err?.message || 'Failed to scan and set up vendor.');
    } finally {
      setIsScanningAndSettingUp(false);
    }
  };

  const handlePreview = async (contract: ContractDocument) => {
    setActionError(null);
    setLoadingId(contract.id);
    try {
      const { url } = await fetchContractBlob({
        contract,
        weddingDocId: activeWeddingDocId || wedding?.id || null,
        userUid: user?.uid || null,
      });
      if (previewDoc?.url) URL.revokeObjectURL(previewDoc.url);
      setPreviewDoc({ contract, url });
    } catch (err: any) {
      setActionError(err?.message || 'Could not open contract file.');
    } finally {
      setLoadingId(null);
    }
  };

  const handleDownload = async (contract: ContractDocument) => {
    setActionError(null);
    setLoadingId(contract.id);
    try {
      const { url } = await fetchContractBlob({
        contract,
        weddingDocId: activeWeddingDocId || wedding?.id || null,
        userUid: user?.uid || null,
      });
      const a = document.createElement('a');
      a.href = url;
      a.download = contract.fileName || `${contract.title}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (err: any) {
      setActionError(err?.message || 'Could not download contract file.');
    } finally {
      setLoadingId(null);
    }
  };

  const handleDelete = async (contract: ContractDocument) => {
    if (!confirm(`Permanently remove "${contract.title}" from your Contract Vault?`)) return;
    await deleteContract(contract.id);
    if (previewDoc?.contract.id === contract.id) {
      URL.revokeObjectURL(previewDoc.url);
      setPreviewDoc(null);
    }
  };

  const handleScanStoredContract = async (contract: ContractDocument) => {
    setActionError(null);
    setUploadSuccess(null);
    setLoadingId(contract.id);
    try {
      const { blob, url } = await fetchContractBlob({
        contract,
        weddingDocId: activeWeddingDocId || wedding?.id || null,
        userUid: user?.uid || null,
      });
      URL.revokeObjectURL(url);
      const file = new File([blob], contract.fileName || `${contract.title}.pdf`, {
        type: contract.mimeType || 'application/pdf',
      });

      const linkedVendorBefore =
        contract.linkedType === 'vendor' && contract.linkedId
          ? vendors.find((v) => v.id === contract.linkedId)
          : undefined;
      const json = await scanContractViaApi({
        file,
        weddingDate: wedding?.endDate || wedding?.startDate,
        existingAgreedAmount: linkedVendorBefore?.agreedAmount,
        existingDepositPaid: linkedVendorBefore?.depositPaid,
      });
      const ext = json.extracted;
      const normName = (s: string) =>
        s
          .toLowerCase()
          .replace(/\b(llc|inc\.?|ltd\.?|co\.?|team)\b/g, '')
          .replace(/[^a-z0-9]/g, '');
      const scannedNorm = normName(String(ext.name || ''));

      const linkedVendor =
        contract.linkedType === 'vendor' && contract.linkedId
          ? vendors.find((v) => v.id === contract.linkedId)
          : undefined;

      const existingVendor =
        linkedVendor ||
        vendors.find(
          (v) =>
            (ext.curatedVendorId && v.curatedVendorId === ext.curatedVendorId) ||
            (scannedNorm.length >= 4 &&
              (normName(v.name) === scannedNorm ||
                normName(v.name).includes(scannedNorm) ||
                scannedNorm.includes(normName(v.name))))
        );

      let targetVendorId: string;
      let targetVendorName: string = ext.name || contract.linkedName || contract.title;

      let addedReminderCount = 0;
      if (existingVendor) {
        const { merged, addedCount } = mergePaymentSchedules(
          existingVendor.paymentSchedule,
          ext.paymentSchedule
        );
        addedReminderCount = addedCount;
        updateVendor(existingVendor.id, {
          category: ext.category || existingVendor.category,
          contactPerson: ext.contactPerson || existingVendor.contactPerson,
          phone: ext.phone || existingVendor.phone,
          email: ext.email || existingVendor.email,
          agreedAmount: ext.agreedAmount > 0 ? ext.agreedAmount : existingVendor.agreedAmount,
          depositPaid: ext.depositPaid > 0 ? ext.depositPaid : existingVendor.depositPaid,
          status: ext.status || existingVendor.status,
          notes: ext.notes || existingVendor.notes,
          deliverables: ext.deliverables?.length ? ext.deliverables : existingVendor.deliverables,
          categoryDetails: { ...(existingVendor.categoryDetails || {}), ...(ext.categoryDetails || {}) },
          eventBreakdown: ext.eventBreakdown?.length ? ext.eventBreakdown : existingVendor.eventBreakdown,
          addOns: ext.addOns?.length ? ext.addOns : existingVendor.addOns,
          paymentSchedule: merged.length > 0 ? merged : existingVendor.paymentSchedule,
        });
        targetVendorId = existingVendor.id;
        targetVendorName = existingVendor.name;
      } else {
        addedReminderCount = Array.isArray(ext.paymentSchedule) ? ext.paymentSchedule.length : 0;
        const created = addVendor({
          name: targetVendorName,
          category: ext.category || 'Wedding Planner & Coordinator',
          contactPerson: ext.contactPerson || '',
          phone: ext.phone || '',
          email: ext.email || '',
          agreedAmount: Number(ext.agreedAmount) || 0,
          depositPaid: Number(ext.depositPaid) || 0,
          status: ext.status || 'confirmed',
          notes: ext.notes || '',
          deliverables: Array.isArray(ext.deliverables) ? ext.deliverables : [],
          categoryDetails: ext.categoryDetails || {},
          eventBreakdown: Array.isArray(ext.eventBreakdown) ? ext.eventBreakdown : [],
          addOns: Array.isArray(ext.addOns) ? ext.addOns : [],
          paymentSchedule: Array.isArray(ext.paymentSchedule) && ext.paymentSchedule.length > 0 ? ext.paymentSchedule : undefined,
          curatedVendorId: ext.curatedVendorId,
        });
        targetVendorId = created.id;
      }

      // Link this stored contract to the vendor if it wasn't linked yet
      if (contract.linkedType !== 'vendor' || contract.linkedId !== targetVendorId) {
        updateContract(contract.id, {
          linkedType: 'vendor',
          linkedId: targetVendorId,
          linkedName: targetVendorName,
          category: mapVendorCategoryToContractCategory(ext.category),
        });
      }

      const amtText = ext.agreedAmount > 0 ? ` ($${Number(ext.agreedAmount).toLocaleString()} contract` + (ext.depositPaid > 0 ? `, $${Number(ext.depositPaid).toLocaleString()} deposit` : '') + ')' : '';
      const remText = addedReminderCount > 0 ? ` + ${addedReminderCount} new payment ${addedReminderCount === 1 ? 'reminder' : 'reminders'}` : '';
      setUploadSuccess(
        `Scanned "${contract.title}" → ${existingVendor ? 'updated' : 'created'} "${targetVendorName}"${amtText}${remText} in Vendors & Budget!`
      );
      setTimeout(() => setUploadSuccess(null), 6000);
    } catch (err: any) {
      setActionError(err?.message || 'Could not scan stored contract.');
    } finally {
      setLoadingId(null);
    }
  };

  const isImageMime = (mime: string) => mime.startsWith('image/');
  const isPdfMime = (mime: string, name: string) =>
    mime === 'application/pdf' || name.toLowerCase().endsWith('.pdf');

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-bold font-serif text-stone-900">
              Contracts Vault
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              Private (Owner &amp; Editors Only)
            </span>
          </div>
          <p className="text-xs sm:text-sm text-stone-500 mt-1">
            Store signed vendor &amp; venue PDFs, hotel room block agreements, and quotes in one secure place — accessible across your devices.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold text-stone-600 bg-white px-3.5 py-2 rounded-xl border border-stone-200 shadow-2xs self-start">
          <FolderOpen className="w-4 h-4 text-amber-600" />
          <span>{contracts.length} {contracts.length === 1 ? 'Contract' : 'Contracts'} Stored</span>
        </div>
      </div>

      {/* Upload Card */}
      <form
        onSubmit={handleUploadSubmit}
        className="bg-white rounded-2xl border border-stone-200 shadow-xs p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-stone-900 text-sm flex items-center gap-2">
            <Upload className="w-4 h-4 text-amber-600" />
            <span>Upload a Signed Contract or Quote Copy</span>
          </h2>
          <span className="text-[11px] text-stone-400">PDF, JPG, PNG, WebP, DOC/DOCX · Max 10 MB</span>
        </div>

        {/* Drag & Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const dropped = e.dataTransfer.files?.[0] || null;
            handleFilePicked(dropped);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`rounded-2xl border-2 border-dashed p-5 text-center cursor-pointer transition-all ${
            isDragging
              ? 'border-amber-500 bg-amber-50/70'
              : selectedFile
              ? 'border-emerald-400 bg-emerald-50/40'
              : 'border-stone-300 hover:border-amber-400 hover:bg-stone-50/70'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,image/*,.doc,.docx"
            className="hidden"
            onChange={(e) => handleFilePicked(e.target.files?.[0] || null)}
          />
          {selectedFile ? (
            <div className="flex items-center justify-center gap-3 text-xs">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="text-left">
                <p className="font-bold text-stone-900">{selectedFile.name}</p>
                <p className="text-stone-500">
                  {formatFileSize(selectedFile.size)} · Ready to save
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedFile(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50"
                title="Clear file"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Upload className="w-7 h-7 text-amber-600 mx-auto" />
              <p className="text-xs font-bold text-stone-800">
                Click to choose a contract PDF or drag &amp; drop it here
              </p>
              <p className="text-[11px] text-stone-400">
                e.g. Cinderella Bridez Contract, The Rockleigh BEO, Urban Phulkari Agreement, Hotel Room Block
              </p>
            </div>
          )}
        </div>

        {/* Metadata Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-semibold text-stone-700 mb-1">Contract Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Cinderella Bridez — Signed Contract"
              className="w-full px-3 py-2 rounded-xl border border-stone-300 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div>
            <label className="block font-semibold text-stone-700 mb-1">Link to Vendor / Venue</label>
            <select
              value={linkChoice}
              onChange={(e) => handleLinkChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500"
            >
              <option value="general">General / Standalone Document</option>
              {venues.length > 0 && (
                <optgroup label="Your Venues">
                  {venues.map((v) => (
                    <option key={v.id} value={`venue:${v.id}`}>
                      🏛️ {v.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {vendors.length > 0 && (
                <optgroup label="Your Vendors">
                  {vendors.map((v) => (
                    <option key={v.id} value={`vendor:${v.id}`}>
                      💼 {v.name} ({v.category})
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-stone-700 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ContractCategory)}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white focus:outline-hidden focus:ring-2 focus:ring-amber-500"
            >
              {CONTRACT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end gap-3 text-xs">
          <div className="flex-1">
            <label className="block font-semibold text-stone-700 mb-1">
              Quick Notes (Optional — e.g. final balance due date, cancellation cutoff)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. 50% retainer paid on signing; balance due 30 days prior; counts due 120d prior"
              className="w-full px-3 py-2 rounded-xl border border-stone-300 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              disabled={isUploading || isScanningAndSettingUp || !selectedFile}
              onClick={handleScanAndSetupVendor}
              className="px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-amber-200 font-bold text-xs shadow-sm flex items-center justify-center gap-2 cursor-pointer"
              title="Automatically scan this contract to create/update the vendor & budget entry AND save the copy here"
            >
              {isScanningAndSettingUp ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Scanning...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4 text-amber-400" />
                  <span>Scan &amp; Auto-Setup Vendor</span>
                </>
              )}
            </button>
            <button
              type="submit"
              disabled={isUploading || isScanningAndSettingUp || !selectedFile}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-rose-700 hover:opacity-95 disabled:opacity-50 text-white font-bold text-xs shadow-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving to Vault...</span>
                </>
              ) : (
                <>
                  <Paperclip className="w-4 h-4" />
                  <span>Save Copy Only</span>
                </>
              )}
            </button>
          </div>
        </div>

        {uploadError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{uploadError}</span>
          </div>
        )}
        {uploadSuccess && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{uploadSuccess}</span>
          </div>
        )}
      </form>

      {/* Search & Category Filters */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search contracts by vendor, venue, filename, or notes..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-stone-200 text-xs focus:outline-hidden focus:ring-2 focus:ring-amber-500"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {['All', ...CONTRACT_CATEGORIES].map((cat) => {
            const count =
              cat === 'All'
                ? contracts.length
                : contracts.filter((c) => c.category === cat).length;
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-stone-900 text-amber-200 border-stone-900'
                    : 'bg-white text-stone-600 border-stone-200 hover:border-amber-300'
                }`}
              >
                {cat} {count > 0 ? `(${count})` : ''}
              </button>
            );
          })}
        </div>
      </div>

      {actionError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Contracts Grid */}
      {filteredContracts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-stone-300 p-10 text-center space-y-2">
          <FileText className="w-10 h-10 text-stone-300 mx-auto" />
          <h3 className="font-bold text-stone-800 text-sm">
            {contracts.length === 0 ? 'No contracts stored yet' : 'No matching contracts found'}
          </h3>
          <p className="text-xs text-stone-500 max-w-md mx-auto">
            {contracts.length === 0
              ? 'Upload your signed venue, catering, decor, photo/video, and hair & makeup PDFs above — or attach them directly on any vendor card — so you always have every copy at your fingertips.'
              : 'Try clearing your search filter or switching to "All" categories.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredContracts.map((contract) => {
            const isBusy = loadingId === contract.id;
            const uploadedLabel = new Date(contract.uploadedAt).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });
            const isImg = isImageMime(contract.mimeType);

            return (
              <div
                key={contract.id}
                className="bg-white rounded-2xl border border-stone-200 hover:border-amber-300 shadow-2xs p-4 flex flex-col justify-between gap-3 transition-all"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border ${
                      isImg
                        ? 'bg-sky-50 text-sky-700 border-sky-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}
                  >
                    {isImg ? <ImageIcon className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                        {contract.category}
                      </span>
                      {contract.linkedName && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-stone-100 text-stone-700 border border-stone-200">
                          {contract.linkedType === 'venue' ? (
                            <Building2 className="w-2.5 h-2.5" />
                          ) : (
                            <Briefcase className="w-2.5 h-2.5" />
                          )}
                          <span className="truncate max-w-[160px]">{contract.linkedName}</span>
                        </span>
                      )}
                    </div>

                    <h3 className="font-bold text-stone-900 text-sm mt-1 truncate">
                      {contract.title}
                    </h3>
                    <p className="text-[11px] text-stone-500 truncate">
                      {contract.fileName} · {formatFileSize(contract.sizeBytes)} · Added {uploadedLabel}
                    </p>
                    {contract.notes && (
                      <p className="text-[11px] text-stone-600 mt-1.5 bg-stone-50 px-2.5 py-1.5 rounded-lg border border-stone-100">
                        {contract.notes}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-stone-100 gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handlePreview(contract)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                      <span>View</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDownload(contract)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleScanStoredContract(contract)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-semibold cursor-pointer disabled:opacity-50"
                      title="Scan this already-stored contract to auto-fill/update the vendor, budget & payment reminders"
                    >
                      <Wand2 className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Scan &amp; Sync Vendor</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDelete(contract)}
                    className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title="Delete contract"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Built-In Contract Viewer Modal */}
      <Modal
        isOpen={!!previewDoc}
        onClose={() => {
          if (previewDoc?.url) URL.revokeObjectURL(previewDoc.url);
          setPreviewDoc(null);
        }}
        title={previewDoc?.contract.title || 'Contract Preview'}
        maxWidth="2xl"
      >
        {previewDoc && (
          <div className="space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
              <div className="text-stone-500">
                <span className="font-semibold text-stone-800">{previewDoc.contract.fileName}</span>{' '}
                · {formatFileSize(previewDoc.contract.sizeBytes)}
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewDoc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open in New Tab</span>
                </a>
                <a
                  href={previewDoc.url}
                  download={previewDoc.contract.fileName}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Copy</span>
                </a>
              </div>
            </div>

            {isPdfMime(previewDoc.contract.mimeType, previewDoc.contract.fileName) ? (
              <iframe
                src={previewDoc.url}
                title={previewDoc.contract.title}
                className="w-full h-[70vh] rounded-xl border border-stone-200 bg-stone-100"
              />
            ) : isImageMime(previewDoc.contract.mimeType) ? (
              <div className="max-h-[70vh] overflow-auto rounded-xl border border-stone-200 bg-stone-50 p-2 flex justify-center">
                <img
                  src={previewDoc.url}
                  alt={previewDoc.contract.title}
                  className="max-w-full h-auto rounded-lg"
                />
              </div>
            ) : (
              <div className="p-8 rounded-xl border border-stone-200 bg-stone-50 text-center space-y-2 text-xs">
                <FileText className="w-10 h-10 text-stone-400 mx-auto" />
                <p className="font-semibold text-stone-700">
                  Browser preview isn&apos;t available for this file type.
                </p>
                <a
                  href={previewDoc.url}
                  download={previewDoc.contract.fileName}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold"
                >
                  <Download className="w-4 h-4" />
                  <span>Download {previewDoc.contract.fileName}</span>
                </a>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
