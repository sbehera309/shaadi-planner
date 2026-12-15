'use client';

import { db, isFirebaseConfigured } from './firebase';
import {
  doc,
  setDoc,
  getDoc,
  deleteDoc,
} from 'firebase/firestore';
import { ContractCategory, ContractDocument, Vendor } from './types';

export const MAX_CONTRACT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB per contract
const CHUNK_CHAR_SIZE = 550_000; // Safe well under Firestore 1 MiB document limit
const IDB_NAME = 'vivaah_contract_vault_db';
const IDB_STORE = 'contract_files';

export const CONTRACT_CATEGORIES: ContractCategory[] = [
  'Venue',
  'Catering',
  'Decor & Mandap',
  'DJ, Lighting & AV',
  'Photo & Video',
  'Hair & Makeup',
  'Day Coordinator',
  'Hotel Room Block',
  'Other',
];

export const mapVendorCategoryToContractCategory = (
  category?: Vendor['category']
): ContractCategory => {
  switch (category) {
    case 'Catering':
      return 'Catering';
    case 'Mandap & Floral Decorator':
      return 'Decor & Mandap';
    case 'Choreographer & DJ':
    case 'Lighting & AV Production':
    case 'Live Musicians (Nathswaram/Shehnai)':
      return 'DJ, Lighting & AV';
    case 'Photographer & Cinematographer':
      return 'Photo & Video';
    case 'Bridal MUA & Hair':
    case 'Mehendi Artist':
      return 'Hair & Makeup';
    case 'Wedding Planner & Coordinator':
      return 'Day Coordinator';
    default:
      return 'Other';
  }
};

export const formatFileSize = (bytes: number): string => {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

// -------------------------------------------------------------
// IndexedDB local cache (instant open + offline / demo support)
// -------------------------------------------------------------
const openVaultIdb = (): Promise<IDBDatabase | null> => {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const database = req.result;
        if (!database.objectStoreNames.contains(IDB_STORE)) {
          database.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
};

const saveBase64ToIdb = async (id: string, base64Data: string): Promise<void> => {
  const database = await openVaultIdb();
  if (!database) return;
  return new Promise((resolve) => {
    try {
      const tx = database.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(base64Data, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
};

const readBase64FromIdb = async (id: string): Promise<string | null> => {
  const database = await openVaultIdb();
  if (!database) return null;
  return new Promise((resolve) => {
    try {
      const tx = database.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(id);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
};

const deleteFromIdb = async (id: string): Promise<void> => {
  const database = await openVaultIdb();
  if (!database) return;
  return new Promise((resolve) => {
    try {
      const tx = database.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
};

// -------------------------------------------------------------
// File <-> Base64 helpers
// -------------------------------------------------------------
const fileToBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });

const base64ToBlob = (base64: string, mimeType: string): Blob => {
  const byteChars = atob(base64);
  const sliceSize = 32768;
  const byteArrays: Uint8Array<ArrayBuffer>[] = [];
  for (let offset = 0; offset < byteChars.length; offset += sliceSize) {
    const slice = byteChars.slice(offset, offset + sliceSize);
    const buffer = new ArrayBuffer(slice.length);
    const byteNumbers = new Uint8Array(buffer);
    for (let i = 0; i < slice.length; i++) {
      byteNumbers[i] = slice.charCodeAt(i);
    }
    byteArrays.push(byteNumbers);
  }
  return new Blob(byteArrays, { type: mimeType || 'application/octet-stream' });
};

// -------------------------------------------------------------
// Upload / Fetch / Delete Contract Files (Cloud + Local Cache)
// -------------------------------------------------------------
export async function uploadContractBinary(params: {
  file: File;
  contractId: string;
  weddingDocId?: string | null;
  userUid?: string | null;
}): Promise<{ chunkCount: number; storageScope: 'wedding_private' | 'user_private' | 'local' }> {
  const { file, contractId, weddingDocId, userUid } = params;

  if (file.size > MAX_CONTRACT_SIZE_BYTES) {
    throw new Error('File is too large. Maximum contract size is 10 MB.');
  }

  const base64 = await fileToBase64(file);
  const chunks: string[] = [];
  for (let i = 0; i < base64.length; i += CHUNK_CHAR_SIZE) {
    chunks.push(base64.slice(i, i + CHUNK_CHAR_SIZE));
  }
  if (chunks.length === 0) chunks.push('');

  // Always cache locally in IndexedDB for instant preview
  await saveBase64ToIdb(contractId, base64);

  if (!isFirebaseConfigured || !db || !userUid) {
    return { chunkCount: chunks.length, storageScope: 'local' };
  }

  const firestore = db;

  // 1. Try shared private wedding vault first (Owner + Editors only, blocked for Viewers)
  if (weddingDocId) {
    try {
      await Promise.all(
        chunks.map((data, idx) =>
          setDoc(
            doc(
              firestore,
              'weddings',
              weddingDocId,
              'private',
              'contracts',
              'files',
              `${contractId}_chunk_${idx}`
            ),
            {
              contractId,
              chunkIndex: idx,
              totalChunks: chunks.length,
              data,
              updatedAt: new Date().toISOString(),
            }
          )
        )
      );
      return { chunkCount: chunks.length, storageScope: 'wedding_private' };
    } catch (err: any) {
      // If rules aren't updated yet for /private/contracts, gracefully fall back to user's private collection
      console.warn('Shared private contract write failed, falling back to user private vault:', err?.code || err);
    }
  }

  // 2. Fallback: Owner's private Firestore subcollection (works out of the box with existing /users/{uid}/** rule)
  try {
    await Promise.all(
      chunks.map((data, idx) =>
        setDoc(
          doc(
            firestore,
            'users',
            userUid,
            'wedding_contracts',
            `${contractId}_chunk_${idx}`
          ),
          {
            contractId,
            chunkIndex: idx,
            totalChunks: chunks.length,
            data,
            updatedAt: new Date().toISOString(),
          }
        )
      )
    );
    return { chunkCount: chunks.length, storageScope: 'user_private' };
  } catch (err) {
    console.warn('Cloud contract upload failed, kept in local browser vault:', err);
    return { chunkCount: chunks.length, storageScope: 'local' };
  }
}

export async function fetchContractBlob(params: {
  contract: ContractDocument;
  weddingDocId?: string | null;
  userUid?: string | null;
}): Promise<{ blob: Blob; url: string }> {
  const { contract, weddingDocId, userUid } = params;

  // 1. Fast path: local IndexedDB cache
  const cached = await readBase64FromIdb(contract.id);
  if (cached) {
    const blob = base64ToBlob(cached, contract.mimeType);
    return { blob, url: URL.createObjectURL(blob) };
  }

  if (!isFirebaseConfigured || !db) {
    throw new Error('This contract was saved locally on another device and cloud sync is not active.');
  }

  const firestore = db;
  const count = Math.max(1, contract.chunkCount || 1);

  const readChunks = async (scope: 'wedding_private' | 'user_private'): Promise<string | null> => {
    try {
      const snaps = await Promise.all(
        Array.from({ length: count }, (_, idx) => {
          if (scope === 'wedding_private' && weddingDocId) {
            return getDoc(
              doc(
                firestore,
                'weddings',
                weddingDocId,
                'private',
                'contracts',
                'files',
                `${contract.id}_chunk_${idx}`
              )
            );
          }
          if (scope === 'user_private' && userUid) {
            return getDoc(
              doc(
                firestore,
                'users',
                userUid,
                'wedding_contracts',
                `${contract.id}_chunk_${idx}`
              )
            );
          }
          return Promise.resolve(null);
        })
      );

      const parts: string[] = [];
      for (const snap of snaps) {
        if (!snap || !snap.exists()) return null;
        parts.push(String(snap.data()?.data || ''));
      }
      return parts.join('');
    } catch {
      return null;
    }
  };

  let base64: string | null = null;
  if (contract.storageScope === 'wedding_private' && weddingDocId) {
    base64 = await readChunks('wedding_private');
  } else if (contract.storageScope === 'user_private' && userUid) {
    base64 = await readChunks('user_private');
  } else {
    if (weddingDocId) base64 = await readChunks('wedding_private');
    if (!base64 && userUid) base64 = await readChunks('user_private');
  }

  if (!base64) {
    throw new Error(
      'Could not load contract file from cloud. If this was uploaded by the wedding owner before publishing updated Firestore rules, ask them to re-upload or publish the latest rules.'
    );
  }

  // Cache locally for instant subsequent views
  await saveBase64ToIdb(contract.id, base64);
  const blob = base64ToBlob(base64, contract.mimeType);
  return { blob, url: URL.createObjectURL(blob) };
}

export async function deleteContractBinary(params: {
  contract: ContractDocument;
  weddingDocId?: string | null;
  userUid?: string | null;
}): Promise<void> {
  const { contract, weddingDocId, userUid } = params;
  await deleteFromIdb(contract.id);

  if (!isFirebaseConfigured || !db) return;
  const firestore = db;
  const count = Math.max(1, contract.chunkCount || 1);

  const deletes: Promise<void>[] = [];
  for (let idx = 0; idx < count; idx++) {
    if (weddingDocId) {
      deletes.push(
        deleteDoc(
          doc(
            firestore,
            'weddings',
            weddingDocId,
            'private',
            'contracts',
            'files',
            `${contract.id}_chunk_${idx}`
          )
        ).catch(() => {})
      );
    }
    if (userUid) {
      deletes.push(
        deleteDoc(
          doc(
            firestore,
            'users',
            userUid,
            'wedding_contracts',
            `${contract.id}_chunk_${idx}`
          )
        ).catch(() => {})
      );
    }
  }
  await Promise.all(deletes);
}
