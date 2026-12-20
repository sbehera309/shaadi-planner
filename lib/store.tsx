'use client';

import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from './authContext';
import {
  WeddingProfile,
  WeddingEvent,
  Guest,
  BudgetItem,
  Vendor,
  ShagunRecord,
  RoomAllocation,
  RsvpStatus,
  EventChecklistItem,
  VenueOption,
  SiteTourDayPlan,
  SangeetVenueOption,
  PaymentInstallment,
  PaymentMilestone,
  CollaboratorRole,
  WeddingCollaborator,
  ReceptionFloorPlan,
  ContractDocument,
  ContractCategory,
  DayOfStudioData,
  OutfitTrousseauItem,
} from './types';
import { uploadContractBinary, deleteContractBinary } from './contractVault';
import {
  initialWeddingProfile,
  initialEvents,
  initialGuests,
  initialBudgetItems,
  initialVendors,
  initialShagunRecords,
  initialRooms,
  initialVenues,
  initialTourPlan,
  sampleUsaWeddingTemplate,
} from './mockData';
import { isFirebaseConfigured, db } from './firebase';
import { doc, setDoc, getDoc, onSnapshot, collection, getDocs, query, where } from 'firebase/firestore';

interface WeddingContextType {
  wedding: WeddingProfile | null;
  events: WeddingEvent[];
  guests: Guest[];
  budgetItems: BudgetItem[];
  vendors: Vendor[];
  shagunRecords: ShagunRecord[];
  contracts: ContractDocument[];
  dayOfStudio: DayOfStudioData;
  outfits: OutfitTrousseauItem[];
  rooms: RoomAllocation[];
  venues: VenueOption[];
  tourPlan: SiteTourDayPlan | null;
  officialSangeetVenue: SangeetVenueOption | null;
  scenarioSelection: {
    selectedVenueId?: string | null; // '__NONE__' means explicitly excluded
    includedVendorIds?: string[] | null;
  };
  updateScenarioSelection: (patch: {
    selectedVenueId?: string | null;
    includedVendorIds?: string[] | null;
  }) => void;
  isDemoMode: boolean;

  // Cloud Sync Status
  isCloudSynced: boolean;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  cloudSyncError: string | null;
  forceCloudSync: () => Promise<{ success: boolean; error?: string }>;

  // Multi-User Collaboration (Owner / Editor / Viewer)
  collaborators: WeddingCollaborator[];
  userRole: CollaboratorRole;
  isReadOnly: boolean;
  ownerEmail: string | null;
  activeWeddingDocId: string | null;
  joinAccessStatus: 'idle' | 'joined' | 'needs_auth' | 'not_invited';
  pendingJoinWeddingId: string | null;
  addCollaborator: (
    email: string,
    role: 'editor' | 'viewer',
    name?: string
  ) => Promise<{ success: boolean; error?: string }>;
  updateCollaboratorRole: (email: string, role: 'editor' | 'viewer') => Promise<void>;
  removeCollaborator: (email: string) => Promise<void>;
  dismissJoinBanner: () => void;

  // Wedding Profile
  createWeddingProfile: (profile: Omit<WeddingProfile, 'id' | 'ownerId'>) => void;
  updateWeddingProfile: (profile: Partial<WeddingProfile>) => void;
  initializeGuidedWedding: (data: {
    profile: Omit<WeddingProfile, 'id' | 'ownerId'>;
    events: Array<Omit<WeddingEvent, 'id' | 'weddingId'>>;
  }) => void;

  // Events & Checklist
  addEvent: (event: Omit<WeddingEvent, 'id' | 'weddingId'>) => void;
  updateEvent: (id: string, event: Partial<WeddingEvent>) => void;
  deleteEvent: (id: string) => void;
  addChecklistItem: (eventId: string, item: Omit<EventChecklistItem, 'id'>) => void;
  toggleChecklistItem: (eventId: string, itemId: string) => void;
  toggleChecklistSubItem: (eventId: string, itemId: string, subItemId: string) => void;
  deleteChecklistItem: (eventId: string, itemId: string) => void;

  // Guests & Custom Groups
  addGuest: (guest: Omit<Guest, 'id' | 'weddingId'>) => void;
  bulkAddGuests: (guests: Array<Omit<Guest, 'id' | 'weddingId'>>) => void;
  updateGuest: (id: string, guest: Partial<Guest>) => void;
  deleteGuest: (id: string) => void;
  updateGuestRsvp: (guestId: string, eventId: string, status: RsvpStatus) => void;
  customGuestGroups: string[];
  addCustomGuestGroup: (groupName: string) => void;
  deleteCustomGuestGroup: (groupName: string) => void;
  seatingPlan: ReceptionFloorPlan | null;
  saveSeatingPlan: (plan: ReceptionFloorPlan) => void;

  // Budget
  addBudgetItem: (item: Omit<BudgetItem, 'id' | 'weddingId'>) => void;
  updateBudgetItem: (id: string, item: Partial<BudgetItem>) => void;
  deleteBudgetItem: (id: string) => void;

  // Milestone Payment Installment Tracking
  addPaymentInstallment: (
    target: { type: 'budget' | 'vendor' | 'venue'; id: string },
    installment: Omit<PaymentInstallment, 'id'>
  ) => void;
  updatePaymentInstallment: (
    target: { type: 'budget' | 'vendor' | 'venue'; id: string },
    installmentId: string,
    updated: Partial<Omit<PaymentInstallment, 'id'>>
  ) => void;
  deletePaymentInstallment: (
    target: { type: 'budget' | 'vendor' | 'venue'; id: string },
    installmentId: string
  ) => void;

  // Vendors
  addVendor: (vendor: Omit<Vendor, 'id' | 'weddingId'>) => Vendor;
  updateVendor: (id: string, vendor: Partial<Vendor>) => void;
  deleteVendor: (id: string) => void;

  // Contracts Vault (Owner & Editors only — private)
  uploadContract: (params: {
    file: File;
    title: string;
    category: ContractCategory;
    linkedType?: 'vendor' | 'venue' | 'general';
    linkedId?: string;
    linkedName?: string;
    notes?: string;
  }) => Promise<ContractDocument>;
  updateContract: (id: string, updated: Partial<Pick<ContractDocument, 'title' | 'category' | 'notes' | 'linkedType' | 'linkedId' | 'linkedName'>>) => void;
  deleteContract: (id: string) => Promise<void>;

  // Day-Of Studio & Outfits Trousseau
  updateDayOfStudio: (patch: Partial<DayOfStudioData>) => void;
  addOutfit: (item: Omit<OutfitTrousseauItem, 'id'>) => void;
  updateOutfit: (id: string, updated: Partial<OutfitTrousseauItem>) => void;
  deleteOutfit: (id: string) => void;

  // Shagun
  addShagunRecord: (record: Omit<ShagunRecord, 'id' | 'weddingId'>) => void;
  updateShagunRecord: (id: string, record: Partial<ShagunRecord>) => void;
  deleteShagunRecord: (id: string) => void;
  toggleShagunThankYou: (id: string) => void;

  // Rooms
  addRoom: (room: Omit<RoomAllocation, 'id' | 'weddingId'>) => void;
  updateRoom: (id: string, room: Partial<RoomAllocation>) => void;
  deleteRoom: (id: string) => void;
  assignGuestToRoom: (roomId: string, guestId: string) => void;
  removeGuestFromRoom: (roomId: string, guestId: string) => void;

  // Venues & Site Tour Route Optimizer
  addVenue: (venue: Omit<VenueOption, 'id' | 'weddingId'>) => void;
  updateVenue: (id: string, venue: Partial<VenueOption>) => void;
  deleteVenue: (id: string) => void;
  setOfficialVenue: (venueId: string) => void;
  applyVenueSelection: (params: {
    venueId?: string;
    curatedVenue?: VenueOption;
    customVenue?: { name: string; address?: string; city?: string; state?: string };
    eventIds: string[];
    eventDate?: string;
    isPrimaryWeddingVenue?: boolean;
  }) => void;
  rescheduleEventDate: (eventId: string, newDate: string) => void;
  saveContractAndSchedule: (params: {
    targetType: 'venue' | 'budget' | 'vendor';
    targetId: string;
    title: string;
    totalCost: number;
    contractNotes?: string;
    paymentSchedule: PaymentMilestone[];
  }) => void;
  saveTourPlan: (plan: SiteTourDayPlan) => void;
  clearTourPlan: () => void;
  setOfficialSangeetVenue: (venue: SangeetVenueOption | null) => void;

  // Template & Reset
  resetToDefaultData: () => void;
  loadSampleTemplate: () => void;
  importFullWeddingData: (data: {
    wedding?: Partial<WeddingProfile>;
    events?: WeddingEvent[];
    budgetItems?: BudgetItem[];
    guests?: Guest[];
    vendors?: Vendor[];
    shagunRecords?: ShagunRecord[];
    rooms?: RoomAllocation[];
    venues?: VenueOption[];
    tourPlan?: SiteTourDayPlan;
  }) => void;
}

const WeddingContext = createContext<WeddingContextType | undefined>(undefined);

const STORAGE_KEYS = {
  PROFILE: 'shaadi_v5_noprofile_profile',
  EVENTS: 'shaadi_v5_noprofile_events',
  GUESTS: 'shaadi_v5_noprofile_guests',
  BUDGET: 'shaadi_v5_noprofile_budget',
  VENDORS: 'shaadi_v5_noprofile_vendors',
  SHAGUN: 'shaadi_v5_noprofile_shagun',
  ROOMS: 'shaadi_v5_noprofile_rooms',
  VENUES: 'shaadi_v5_venues',
  TOUR_PLAN: 'shaadi_v5_tour_plan',
  SANGEET_VENUE: 'shaadi_v5_sangeet_venue',
  GUEST_GROUPS: 'shaadi_v5_custom_guest_groups',
  SEATING_PLAN: 'shaadi_v5_seating_plan',
  CONTRACTS: 'shaadi_v5_contracts',
  DAY_OF_STUDIO: 'shaadi_v5_day_of_studio',
  OUTFITS: 'shaadi_v5_outfits',
  LAST_UID: 'vivaah_last_signed_in_uid',
};

const EMPTY_DAY_OF_STUDIO: DayOfStudioData = {
  sangeetPerformances: [],
  mcPronunciations: [],
  photoShotList: [],
  emergencyContacts: [],
  tippingEnvelopes: {},
};

interface PrivateFinancialsDoc {
  targetBudget?: number;
  budgetItems?: BudgetItem[];
  shagunRecords?: ShagunRecord[];
  contracts?: ContractDocument[];
  scenarioSelection?: {
    selectedVenueId?: string | null;
    includedVendorIds?: string[] | null;
  };
  venueFinancials?: Record<
    string,
    {
      contractAgreedAmount?: number;
      contractNotes?: string;
      installments?: VenueOption['installments'];
      paymentSchedule?: VenueOption['paymentSchedule'];
    }
  >;
  vendorFinancials?: Record<
    string,
    {
      agreedAmount?: number;
      depositPaid?: number;
      installments?: Vendor['installments'];
      paymentSchedule?: Vendor['paymentSchedule'];
      addOns?: Vendor['addOns'];
      eventBreakdown?: Vendor['eventBreakdown'];
    }
  >;
  updatedAt?: string;
}

const sanitizeProfileForSharedDoc = (profile: WeddingProfile | null): WeddingProfile | null => {
  if (!profile) return null;
  return { ...profile, targetBudget: 0 };
};

const sanitizeVenuesForSharedDoc = (list: VenueOption[]): VenueOption[] =>
  list.map((v) => {
    const { contractAgreedAmount, contractNotes, installments, paymentSchedule, ...rest } = v;
    return rest;
  });

const sanitizeVendorsForSharedDoc = (list: Vendor[]): Vendor[] =>
  list.map((v) => {
    const { installments, paymentSchedule, ...rest } = v;
    return {
      ...rest,
      agreedAmount: 0,
      depositPaid: 0,
      ...(v.addOns
        ? { addOns: v.addOns.map((a) => ({ ...a, price: 0 })) }
        : {}),
      ...(v.eventBreakdown
        ? { eventBreakdown: v.eventBreakdown.map(({ rate, priceLabel, ...evRest }) => evRest) }
        : {}),
    };
  });

const buildPrivateFinancialsDoc = (params: {
  profile: WeddingProfile | null;
  budgetItems: BudgetItem[];
  shagunRecords: ShagunRecord[];
  contracts: ContractDocument[];
  scenarioSelection: { selectedVenueId?: string | null; includedVendorIds?: string[] | null };
  venues: VenueOption[];
  vendors: Vendor[];
}): PrivateFinancialsDoc => {
  const venueFinancials: NonNullable<PrivateFinancialsDoc['venueFinancials']> = {};
  params.venues.forEach((v) => {
    if (
      v.contractAgreedAmount !== undefined ||
      v.contractNotes ||
      (v.installments && v.installments.length > 0) ||
      (v.paymentSchedule && v.paymentSchedule.length > 0)
    ) {
      venueFinancials[v.id] = {
        ...(v.contractAgreedAmount !== undefined ? { contractAgreedAmount: v.contractAgreedAmount } : {}),
        ...(v.contractNotes ? { contractNotes: v.contractNotes } : {}),
        ...(v.installments ? { installments: v.installments } : {}),
        ...(v.paymentSchedule ? { paymentSchedule: v.paymentSchedule } : {}),
      };
    }
  });

  const vendorFinancials: NonNullable<PrivateFinancialsDoc['vendorFinancials']> = {};
  params.vendors.forEach((v) => {
    vendorFinancials[v.id] = {
      agreedAmount: v.agreedAmount || 0,
      depositPaid: v.depositPaid || 0,
      ...(v.installments ? { installments: v.installments } : {}),
      ...(v.paymentSchedule ? { paymentSchedule: v.paymentSchedule } : {}),
      ...(v.addOns ? { addOns: v.addOns } : {}),
      ...(v.eventBreakdown ? { eventBreakdown: v.eventBreakdown } : {}),
    };
  });

  return {
    targetBudget: params.profile?.targetBudget || 0,
    budgetItems: params.budgetItems,
    shagunRecords: params.shagunRecords,
    contracts: params.contracts,
    scenarioSelection: params.scenarioSelection,
    venueFinancials,
    vendorFinancials,
    updatedAt: new Date().toISOString(),
  };
};

const mapVendorCategoryToBudgetCategory = (
  category: Vendor['category']
): BudgetItem['category'] => {
  switch (category) {
    case 'Catering':
      return 'Venue & Catering';
    case 'Mandap & Floral Decorator':
      return 'Decor & Mandap';
    case 'Photographer & Cinematographer':
      return 'Photography & Film';
    case 'Trousseau / Attire':
      return 'Outfits & Jewellery';
    case 'Bridal MUA & Hair':
    case 'Mehendi Artist':
      return 'Bridal MUA & Mehendi';
    case 'Choreographer & DJ':
    case 'Lighting & AV Production':
    case 'Live Musicians (Nathswaram/Shehnai)':
      return 'Music, Dhol & Entertainment';
    case 'Baraat & Farewell Transport':
      return 'Accommodations & Transport';
    case 'Pandit Ji':
      return 'Pandit & Rituals';
    case 'Wedding Planner & Coordinator':
    default:
      return 'Miscellaneous';
  }
};

const isVendorCommittedToBudget = (vendor: Vendor): boolean =>
  vendor.status === 'confirmed' ||
  vendor.status === 'completed' ||
  (Number(vendor.depositPaid) || 0) > 0;

const syncVendorDepositInstallments = (
  vendorId: string,
  depositPaid: number,
  currentInstallments?: PaymentInstallment[],
  defaultPaidBy: BudgetItem['paidBy'] = 'split_50_50'
): PaymentInstallment[] => {
  const cleanDeposit = Math.max(0, Number(depositPaid) || 0);
  const existing = currentInstallments || [];
  const autoDepositId = `inst-deposit-${vendorId}`;

  if (existing.length === 0) {
    if (cleanDeposit <= 0) return [];
    const today = new Date().toISOString().split('T')[0];
    return [
      {
        id: autoDepositId,
        amount: cleanDeposit,
        date: today,
        paidBy: defaultPaidBy,
        referenceNote: 'Contract Deposit',
        recordedAt: new Date().toISOString(),
      },
    ];
  }

  // If the only installment is our auto-seeded deposit entry, keep it in sync with depositPaid
  if (existing.length === 1 && existing[0].id === autoDepositId) {
    if (cleanDeposit <= 0) return [];
    return [{ ...existing[0], amount: cleanDeposit }];
  }

  return existing;
};

const syncVendorIntoBudgetItems = (
  vendor: Vendor,
  prevItems: BudgetItem[],
  weddingId: string,
  fallbackDueDate: string
): BudgetItem[] => {
  const normName = vendor.name.trim().toLowerCase();
  const existingIdx = prevItems.findIndex(
    (b) =>
      b.vendorId === vendor.id ||
      (!b.vendorId && normName.length > 0 && b.title.trim().toLowerCase() === normName)
  );
  const existing = existingIdx >= 0 ? prevItems[existingIdx] : undefined;

  if (!isVendorCommittedToBudget(vendor)) {
    // If moved back to shortlisted with no deposit/installments, remove the auto-linked budget row
    if (
      existing &&
      existing.vendorId === vendor.id &&
      vendor.status === 'shortlisted' &&
      (Number(vendor.depositPaid) || 0) === 0 &&
      (!existing.installments || existing.installments.length === 0)
    ) {
      return prevItems.filter((_, idx) => idx !== existingIdx);
    }
    return prevItems;
  }

  const actualCost = Math.max(0, Number(vendor.agreedAmount) || 0);
  const paidAmount = Math.max(0, Number(vendor.depositPaid) || 0);
  if (actualCost === 0 && paidAmount === 0 && !existing) {
    return prevItems;
  }

  const paidBy = existing?.paidBy || 'split_50_50';
  const baseInstallments =
    vendor.installments && vendor.installments.length > 0
      ? vendor.installments
      : existing?.installments;
  const installments = syncVendorDepositInstallments(
    vendor.id,
    paidAmount,
    baseInstallments,
    paidBy
  );
  const schedule = vendor.paymentSchedule ?? existing?.paymentSchedule;
  const nextUnpaid = schedule
    ?.filter((m) => m.status !== 'paid' && m.dueDate)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];

  const status: BudgetItem['status'] =
    actualCost > 0 && paidAmount >= actualCost
      ? 'paid'
      : paidAmount > 0
      ? 'partial'
      : 'pending';

  const syncedItem: BudgetItem = {
    id: existing?.id || `b-v-${vendor.id}`,
    weddingId: existing?.weddingId || weddingId,
    vendorId: vendor.id,
    title: vendor.name,
    category: mapVendorCategoryToBudgetCategory(vendor.category),
    estimatedCost: actualCost || existing?.estimatedCost || 0,
    actualCost,
    paidAmount,
    dueDate: nextUnpaid?.dueDate || existing?.dueDate || fallbackDueDate,
    paidBy,
    status,
    notes: existing?.notes || (vendor.notes ? vendor.notes.slice(0, 240) : undefined),
    ...(installments.length > 0 ? { installments } : {}),
    ...(schedule && schedule.length > 0 ? { paymentSchedule: schedule } : {}),
  };

  if (existingIdx >= 0) {
    return prevItems.map((b, idx) => (idx === existingIdx ? syncedItem : b));
  }
  return [...prevItems, syncedItem];
};

const dedupeEventIds = (rawEvents: WeddingEvent[]): { events: WeddingEvent[]; hadDuplicates: boolean } => {
  const seen = new Set<string>();
  let hadDuplicates = false;
  const fixed = rawEvents.map((ev, idx) => {
    let id = ev.id || `e-auto-${idx}`;
    if (seen.has(id)) {
      hadDuplicates = true;
      let candidate = `${id}-${ev.type || idx}`;
      let suffix = 1;
      while (seen.has(candidate)) {
        candidate = `${id}-${ev.type || idx}-${suffix++}`;
      }
      id = candidate;
    }
    seen.add(id);
    return id === ev.id ? ev : { ...ev, id };
  });
  return { events: fixed, hadDuplicates };
};

export const WeddingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [wedding, setWedding] = useState<WeddingProfile | null>(initialWeddingProfile);
  const [events, setEvents] = useState<WeddingEvent[]>(initialEvents);
  const [guests, setGuests] = useState<Guest[]>(initialGuests);
  const [customGuestGroups, setCustomGuestGroups] = useState<string[]>([]);
  const [seatingPlan, setSeatingPlan] = useState<ReceptionFloorPlan | null>(null);
  const [budgetItems, setBudgetItems] = useState<BudgetItem[]>(initialBudgetItems);
  const [vendors, setVendors] = useState<Vendor[]>(initialVendors);
  const [shagunRecords, setShagunRecords] = useState<ShagunRecord[]>(initialShagunRecords);
  const [contracts, setContracts] = useState<ContractDocument[]>([]);
  const [dayOfStudio, setDayOfStudio] = useState<DayOfStudioData>(EMPTY_DAY_OF_STUDIO);
  const [outfits, setOutfits] = useState<OutfitTrousseauItem[]>([]);
  const [rooms, setRooms] = useState<RoomAllocation[]>(initialRooms);
  const [venues, setVenues] = useState<VenueOption[]>(initialVenues);
  const [tourPlan, setTourPlan] = useState<SiteTourDayPlan | null>(initialTourPlan);
  const [officialSangeetVenue, setOfficialSangeetVenueState] = useState<SangeetVenueOption | null>(null);
  const [scenarioSelection, setScenarioSelection] = useState<{
    selectedVenueId?: string | null;
    includedVendorIds?: string[] | null;
  }>({});
  const [mounted, setMounted] = useState(false);

  // Cloud Sync State
  const [isCloudSynced, setIsCloudSynced] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);

  // Multi-User Collaborator State
  const [collaborators, setCollaborators] = useState<WeddingCollaborator[]>([]);
  const [userRole, setUserRole] = useState<CollaboratorRole>('owner');
  const [ownerEmail, setOwnerEmail] = useState<string | null>(null);
  const [ownerUid, setOwnerUid] = useState<string | null>(null);
  const [activeWeddingDocId, setActiveWeddingDocId] = useState<string | null>(null);
  const [joinAccessStatus, setJoinAccessStatus] = useState<
    'idle' | 'joined' | 'needs_auth' | 'not_invited'
  >('idle');
  const [pendingJoinWeddingId, setPendingJoinWeddingId] = useState<string | null>(null);

  const isApplyingRemoteRef = useRef(false);
  const hasHydratedFromCloudRef = useRef(false);
  const allowEmptySyncRef = useRef(false);
  const privateFinancialsRef = useRef<PrivateFinancialsDoc | null>(null);
  const reconciledVendorIdsRef = useRef<Set<string>>(new Set());
  const userRoleRef = useRef<CollaboratorRole>(userRole);
  useEffect(() => {
    userRoleRef.current = userRole;
  }, [userRole]);

  // 1. Initial Load from localStorage on client mount (instant offline cache)
  useEffect(() => {
    try {
      const savedProfile = localStorage.getItem(STORAGE_KEYS.PROFILE);
      const savedEvents = localStorage.getItem(STORAGE_KEYS.EVENTS);
      const savedGuests = localStorage.getItem(STORAGE_KEYS.GUESTS);
      const savedBudget = localStorage.getItem(STORAGE_KEYS.BUDGET);
      const savedVendors = localStorage.getItem(STORAGE_KEYS.VENDORS);
      const savedShagun = localStorage.getItem(STORAGE_KEYS.SHAGUN);
      const savedRooms = localStorage.getItem(STORAGE_KEYS.ROOMS);
      const savedVenues = localStorage.getItem(STORAGE_KEYS.VENUES);
      const savedTourPlan = localStorage.getItem(STORAGE_KEYS.TOUR_PLAN);
      const savedSangeetVenue = localStorage.getItem(STORAGE_KEYS.SANGEET_VENUE);

      if (savedProfile) {
        try {
          const parsed = JSON.parse(savedProfile);
          if (parsed && (parsed.brideName || parsed.groomName)) {
            setWedding(parsed);
          } else {
            setWedding(null);
          }
        } catch {
          setWedding(null);
        }
      } else {
        setWedding(null);
      }
      if (savedEvents) {
        const parsedEvents = JSON.parse(savedEvents);
        if (Array.isArray(parsedEvents)) {
          setEvents(dedupeEventIds(parsedEvents).events);
        }
      }
      if (savedGuests) setGuests(JSON.parse(savedGuests));
      if (savedBudget) setBudgetItems(JSON.parse(savedBudget));
      if (savedVendors) setVendors(JSON.parse(savedVendors));
      if (savedShagun) setShagunRecords(JSON.parse(savedShagun));
      if (savedRooms) setRooms(JSON.parse(savedRooms));
      if (savedVenues) setVenues(JSON.parse(savedVenues));
      if (savedTourPlan) setTourPlan(JSON.parse(savedTourPlan));
      if (savedSangeetVenue) setOfficialSangeetVenueState(JSON.parse(savedSangeetVenue));
      const savedGuestGroups = localStorage.getItem(STORAGE_KEYS.GUEST_GROUPS);
      if (savedGuestGroups) setCustomGuestGroups(JSON.parse(savedGuestGroups));
      const savedSeatingPlan = localStorage.getItem(STORAGE_KEYS.SEATING_PLAN);
      if (savedSeatingPlan) setSeatingPlan(JSON.parse(savedSeatingPlan));
      const savedContracts = localStorage.getItem(STORAGE_KEYS.CONTRACTS);
      if (savedContracts) setContracts(JSON.parse(savedContracts));
      const savedDayOf = localStorage.getItem(STORAGE_KEYS.DAY_OF_STUDIO);
      if (savedDayOf) setDayOfStudio({ ...EMPTY_DAY_OF_STUDIO, ...JSON.parse(savedDayOf) });
      const savedOutfits = localStorage.getItem(STORAGE_KEYS.OUTFITS);
      if (savedOutfits) setOutfits(JSON.parse(savedOutfits));
      const savedScenarioVenue = localStorage.getItem('shaadi_scenario_selected_venue_id');
      const savedScenarioVendors = localStorage.getItem('shaadi_scenario_included_vendors');
      if (savedScenarioVenue !== null || savedScenarioVendors !== null) {
        setScenarioSelection({
          ...(savedScenarioVenue !== null ? { selectedVenueId: savedScenarioVenue } : {}),
          ...(savedScenarioVendors !== null ? { includedVendorIds: JSON.parse(savedScenarioVendors) } : {}),
        });
      }
    } catch (e) {
      console.warn('Using default wedding mock data:', e);
    }
    setMounted(true);
  }, []);

  // 1b. Capture ?join=<weddingId>&role=editor|viewer invite parameter on mount (survives OAuth redirects via sessionStorage)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const params = new URLSearchParams(window.location.search);
      const joinParam = params.get('join');
      const roleParam = params.get('role');
      if (joinParam && joinParam.trim()) {
        sessionStorage.setItem('vivaah_pending_join_wedding_id', joinParam.trim());
        sessionStorage.setItem(
          'vivaah_pending_join_role',
          roleParam === 'editor' ? 'editor' : 'viewer'
        );
        setPendingJoinWeddingId(joinParam.trim());
      } else {
        const storedJoin = sessionStorage.getItem('vivaah_pending_join_wedding_id');
        if (storedJoin) {
          setPendingJoinWeddingId(storedJoin);
        }
      }
    } catch {}
  }, []);

  // Helper to hydrate React state & local cache from a Firestore wedding document
  const applyRemoteWeddingData = useCallback((remoteData: any, docId?: string) => {
    isApplyingRemoteRef.current = true;
    const isViewer = userRoleRef.current === 'viewer';
    const priv = !isViewer ? privateFinancialsRef.current : null;

    if (remoteData.profile) {
      const mergedProfile = {
        ...remoteData.profile,
        targetBudget: isViewer
          ? 0
          : remoteData.profile.targetBudget || priv?.targetBudget || 0,
      };
      setWedding(mergedProfile);
    }
    const cleanedEvents = Array.isArray(remoteData.events)
      ? dedupeEventIds(remoteData.events)
      : null;
    if (cleanedEvents) setEvents(cleanedEvents.events);
    if (Array.isArray(remoteData.guests)) setGuests(remoteData.guests);
    if (Array.isArray(remoteData.customGuestGroups)) setCustomGuestGroups(remoteData.customGuestGroups);
    if (remoteData.seatingPlan !== undefined) setSeatingPlan(remoteData.seatingPlan);

    if (isViewer) {
      setBudgetItems([]);
      setShagunRecords([]);
      setScenarioSelection({});
    } else {
      if (Array.isArray(remoteData.budgetItems) && remoteData.budgetItems.length > 0) {
        setBudgetItems(remoteData.budgetItems);
      } else if (priv?.budgetItems) {
        setBudgetItems(priv.budgetItems);
      }
      if (Array.isArray(remoteData.shagunRecords) && remoteData.shagunRecords.length > 0) {
        setShagunRecords(remoteData.shagunRecords);
      } else if (priv?.shagunRecords) {
        setShagunRecords(priv.shagunRecords);
      }
    }

    if (Array.isArray(remoteData.vendors)) {
      const mergedVendors = isViewer
        ? sanitizeVendorsForSharedDoc(remoteData.vendors)
        : remoteData.vendors.map((v: Vendor) => {
            const vf = priv?.vendorFinancials?.[v.id];
            if (!vf) return v;
            return {
              ...v,
              agreedAmount: v.agreedAmount || vf.agreedAmount || 0,
              depositPaid: v.depositPaid || vf.depositPaid || 0,
              installments: v.installments || vf.installments,
              paymentSchedule: v.paymentSchedule || vf.paymentSchedule,
              addOns: vf.addOns || v.addOns,
              eventBreakdown: vf.eventBreakdown || v.eventBreakdown,
            };
          });
      setVendors(mergedVendors);
    }

    if (Array.isArray(remoteData.rooms)) setRooms(remoteData.rooms);

    if (Array.isArray(remoteData.venues)) {
      const mergedVenues = isViewer
        ? sanitizeVenuesForSharedDoc(remoteData.venues)
        : remoteData.venues.map((v: VenueOption) => {
            const vf = priv?.venueFinancials?.[v.id];
            if (!vf) return v;
            return {
              ...v,
              contractAgreedAmount: v.contractAgreedAmount ?? vf.contractAgreedAmount,
              contractNotes: v.contractNotes ?? vf.contractNotes,
              installments: v.installments || vf.installments,
              paymentSchedule: v.paymentSchedule || vf.paymentSchedule,
            };
          });
      setVenues(mergedVenues);
    }

    if (isViewer) {
      setContracts([]);
    } else if (Array.isArray(remoteData.contracts) && remoteData.contracts.length > 0) {
      setContracts(remoteData.contracts);
    }

    if (remoteData.dayOfStudio && typeof remoteData.dayOfStudio === 'object') {
      const mergedDayOf: DayOfStudioData = {
        ...EMPTY_DAY_OF_STUDIO,
        ...remoteData.dayOfStudio,
        ...(isViewer ? { tippingEnvelopes: {} } : {}),
      };
      setDayOfStudio(mergedDayOf);
    }
    if (Array.isArray(remoteData.outfits)) {
      setOutfits(remoteData.outfits);
    }

    if (remoteData.tourPlan !== undefined) setTourPlan(remoteData.tourPlan);
    if (remoteData.officialSangeetVenue !== undefined) setOfficialSangeetVenueState(remoteData.officialSangeetVenue);
    if (Array.isArray(remoteData.collaborators)) setCollaborators(remoteData.collaborators);
    if (remoteData.ownerEmail || remoteData.userEmail) {
      setOwnerEmail((remoteData.ownerEmail || remoteData.userEmail || '').toLowerCase());
    }
    if (remoteData.ownerUid || remoteData.userId) {
      setOwnerUid(remoteData.ownerUid || remoteData.userId);
    }
    if (docId) setActiveWeddingDocId(docId);

    // Update local cache for offline availability (never cache private financial data for viewers)
    try {
      if (remoteData.profile) {
        localStorage.setItem(
          STORAGE_KEYS.PROFILE,
          JSON.stringify(isViewer ? sanitizeProfileForSharedDoc(remoteData.profile) : remoteData.profile)
        );
      }
      if (cleanedEvents) localStorage.setItem(STORAGE_KEYS.EVENTS, JSON.stringify(cleanedEvents.events));
      if (remoteData.guests) localStorage.setItem(STORAGE_KEYS.GUESTS, JSON.stringify(remoteData.guests));
      if (!isViewer && remoteData.budgetItems && remoteData.budgetItems.length > 0) {
        localStorage.setItem(STORAGE_KEYS.BUDGET, JSON.stringify(remoteData.budgetItems));
      }
      if (remoteData.vendors) localStorage.setItem(STORAGE_KEYS.VENDORS, JSON.stringify(remoteData.vendors));
      if (!isViewer && remoteData.shagunRecords && remoteData.shagunRecords.length > 0) {
        localStorage.setItem(STORAGE_KEYS.SHAGUN, JSON.stringify(remoteData.shagunRecords));
      }
      if (!isViewer && remoteData.contracts && remoteData.contracts.length > 0) {
        localStorage.setItem(STORAGE_KEYS.CONTRACTS, JSON.stringify(remoteData.contracts));
      }
      if (remoteData.rooms) localStorage.setItem(STORAGE_KEYS.ROOMS, JSON.stringify(remoteData.rooms));
      if (remoteData.venues) localStorage.setItem(STORAGE_KEYS.VENUES, JSON.stringify(remoteData.venues));
      if (remoteData.tourPlan) localStorage.setItem(STORAGE_KEYS.TOUR_PLAN, JSON.stringify(remoteData.tourPlan));
      if (remoteData.officialSangeetVenue) localStorage.setItem(STORAGE_KEYS.SANGEET_VENUE, JSON.stringify(remoteData.officialSangeetVenue));

      if (!isViewer && remoteData.scenarioSelection) {
        setScenarioSelection(remoteData.scenarioSelection);
        if (remoteData.scenarioSelection.selectedVenueId !== undefined) {
          localStorage.setItem(
            'shaadi_scenario_selected_venue_id',
            remoteData.scenarioSelection.selectedVenueId || '__NONE__'
          );
        }
        if (remoteData.scenarioSelection.includedVendorIds) {
          localStorage.setItem(
            'shaadi_scenario_included_vendors',
            JSON.stringify(remoteData.scenarioSelection.includedVendorIds)
          );
        }
      }
    } catch {}

    hasHydratedFromCloudRef.current = true;
    setIsCloudSynced(true);
    setCloudSyncError(null);
    setLastSyncedAt(remoteData.updatedAt || new Date().toISOString());

    setTimeout(() => {
      isApplyingRemoteRef.current = false;
    }, 400);
  }, []);

  // 2. Real-Time Cloud Firestore Sync (Supports Owner Multi-Device + Invited Collaborators View/Edit!)
  useEffect(() => {
    if (!mounted) return;

    if (!isFirebaseConfigured || !db) {
      setIsCloudSynced(false);
      return;
    }

    if (!user) {
      setIsCloudSynced(false);
      if (pendingJoinWeddingId) {
        setJoinAccessStatus('needs_auth');
      }
      return;
    }

    const firestore = db;
    const userEmailLower = (user.email || '').toLowerCase().trim();
    let activeUnsubscribe: (() => void) | null = null;
    let cancelled = false;

    // SECURITY: Isolate browser cache per Firebase UID so signing into a different/new account
    // on the same device NEVER leaks or syncs a previous user's localStorage data!
    try {
      const lastUid = localStorage.getItem(STORAGE_KEYS.LAST_UID);
      if (lastUid && lastUid !== user.uid) {
        Object.values(STORAGE_KEYS).forEach((k) => {
          if (k !== STORAGE_KEYS.LAST_UID) localStorage.removeItem(k);
        });
        localStorage.removeItem('shaadi_scenario_selected_venue_id');
        localStorage.removeItem('shaadi_scenario_included_vendors');
        isApplyingRemoteRef.current = true;
        hasHydratedFromCloudRef.current = false;
        privateFinancialsRef.current = null;
        reconciledVendorIdsRef.current.clear();
        setWedding(null);
        setEvents([]);
        setGuests([]);
        setCustomGuestGroups([]);
        setSeatingPlan(null);
        setBudgetItems([]);
        setVendors([]);
        setShagunRecords([]);
        setContracts([]);
        setDayOfStudio(EMPTY_DAY_OF_STUDIO);
        setOutfits([]);
        setRooms([]);
        setVenues([]);
        setTourPlan(null);
        setOfficialSangeetVenueState(null);
        setScenarioSelection({});
        setCollaborators([]);
        setActiveWeddingDocId(null);
        setTimeout(() => {
          isApplyingRemoteRef.current = false;
        }, 300);
      }
      localStorage.setItem(STORAGE_KEYS.LAST_UID, user.uid);
    } catch {}

    const resolveAndSubscribe = async () => {
      try {
        // Helper to subscribe to a shared weddings/{docId} document in real time
        const subscribeToSharedWeddingDoc = (targetDocId: string, initialRole: CollaboratorRole) => {
          if (cancelled) return;
          setActiveWeddingDocId(targetDocId);
          setUserRole(initialRole);

          const sharedDocRef = doc(firestore, 'weddings', targetDocId);
          activeUnsubscribe = onSnapshot(
            sharedDocRef,
            (snap) => {
              if (!snap.exists()) return;
              const data = snap.data();

              // Dynamically re-verify role on every live update (handles instant role changes or revocation!)
              const docOwnerUid = data.ownerUid || data.userId;
              const docOwnerEmail = (data.ownerEmail || data.userEmail || '').toLowerCase().trim();
              if (docOwnerUid === user.uid || (docOwnerEmail && docOwnerEmail === userEmailLower)) {
                setUserRole('owner');
              } else {
                const list: WeddingCollaborator[] = Array.isArray(data.collaborators)
                  ? data.collaborators
                  : [];
                const match = list.find((c) => c.email.toLowerCase().trim() === userEmailLower);
                if (match) {
                  setUserRole(match.role);
                } else {
                  // Access was revoked by owner!
                  setUserRole('viewer');
                  setJoinAccessStatus('not_invited');
                  return;
                }
              }

              applyRemoteWeddingData(data, targetDocId);
            },
            (err: any) => {
              console.warn('Shared wedding real-time listener error:', err);
              setIsCloudSynced(false);
              setCloudSyncError(
                err?.code === 'permission-denied'
                  ? 'Firestore Security Rules are denying access (Permission Denied). Please update rules in Firebase Console.'
                  : err?.message || 'Firestore connection error'
              );
            }
          );
        };

        // PATH A: User arrived via a direct Collaborator Invite Link (?join=<weddingId>)
        if (pendingJoinWeddingId) {
          const joinRef = doc(firestore, 'weddings', pendingJoinWeddingId);
          const joinSnap = await getDoc(joinRef);
          if (joinSnap.exists()) {
            const joinData = joinSnap.data();
            const docOwnerUid = joinData.ownerUid || joinData.userId;
            const docOwnerEmail = (joinData.ownerEmail || joinData.userEmail || '').toLowerCase().trim();
            const collabList: WeddingCollaborator[] = Array.isArray(joinData.collaborators)
              ? joinData.collaborators
              : [];
            const matchedCollab = collabList.find(
              (c) => c.email.toLowerCase().trim() === userEmailLower
            );

            if (docOwnerUid === user.uid || (docOwnerEmail && docOwnerEmail === userEmailLower)) {
              setJoinAccessStatus('joined');
              try {
                sessionStorage.removeItem('vivaah_pending_join_wedding_id');
                sessionStorage.removeItem('vivaah_pending_join_role');
              } catch {}
              subscribeToSharedWeddingDoc(pendingJoinWeddingId, 'owner');
              return;
            } else if (matchedCollab) {
              setJoinAccessStatus('joined');
              try {
                sessionStorage.removeItem('vivaah_pending_join_wedding_id');
                sessionStorage.removeItem('vivaah_pending_join_role');
              } catch {}
              subscribeToSharedWeddingDoc(pendingJoinWeddingId, matchedCollab.role);
              return;
            } else if (userEmailLower) {
              // Auto-join via direct Share Link! Defaults to safe View-Only so Owner can promote to Editor in 1 click
              let grantedRole: 'editor' | 'viewer' = 'viewer';
              try {
                const storedRole = sessionStorage.getItem('vivaah_pending_join_role');
                if (storedRole === 'editor') grantedRole = 'editor';
              } catch {}

              const nowIso = new Date().toISOString();
              const newEntry: WeddingCollaborator = {
                email: userEmailLower,
                name: user.displayName || undefined,
                role: grantedRole,
                addedAt: nowIso,
                addedByEmail: 'share-link',
                joinedViaLink: true,
                lastSeenAt: nowIso,
              };
              const updatedCollabs = [...collabList, newEntry];
              const updatedEmails = Array.from(
                new Set([
                  ...(Array.isArray(joinData.collaboratorEmails) ? joinData.collaboratorEmails : []),
                  userEmailLower,
                ])
              );

              await setDoc(
                joinRef,
                {
                  collaborators: updatedCollabs,
                  collaboratorEmails: updatedEmails,
                  updatedAt: new Date().toISOString(),
                },
                { merge: true }
              );

              setJoinAccessStatus('joined');
              try {
                sessionStorage.removeItem('vivaah_pending_join_wedding_id');
                sessionStorage.removeItem('vivaah_pending_join_role');
                if (typeof window !== 'undefined' && window.location.search.includes('join=')) {
                  const cleanUrl = new URL(window.location.href);
                  cleanUrl.searchParams.delete('join');
                  cleanUrl.searchParams.delete('role');
                  window.history.replaceState({}, '', cleanUrl.toString());
                }
              } catch {}
              subscribeToSharedWeddingDoc(pendingJoinWeddingId, grantedRole);
              return;
            } else {
              setJoinAccessStatus('not_invited');
              hasHydratedFromCloudRef.current = true;
              return;
            }
          }
        }

        // PATH B: Check if this user OWNS a wedding in weddings collection
        const weddingsCol = collection(firestore, 'weddings');
        const qOwned = query(weddingsCol, where('userId', '==', user.uid));
        const snapOwned = await getDocs(qOwned);
        if (!snapOwned.empty) {
          const ownedDoc = snapOwned.docs[0];
          subscribeToSharedWeddingDoc(ownedDoc.id, 'owner');
          return;
        }

        // PATH C: Check if this user is an INVITED COLLABORATOR on any wedding (via collaboratorEmails!)
        if (userEmailLower) {
          const qCollab = query(
            weddingsCol,
            where('collaboratorEmails', 'array-contains', userEmailLower)
          );
          const snapCollab = await getDocs(qCollab);
          if (!snapCollab.empty) {
            const sharedDoc = snapCollab.docs[0];
            const sharedData = sharedDoc.data();
            const collabList: WeddingCollaborator[] = Array.isArray(sharedData.collaborators)
              ? sharedData.collaborators
              : [];
            const matched = collabList.find((c) => c.email.toLowerCase().trim() === userEmailLower);
            if (matched) {
              subscribeToSharedWeddingDoc(sharedDoc.id, matched.role);
              return;
            }
          }
        }

        // PATH D: Fallback to user's personal profile doc (users/{uid}/wedding_data/main)
        const userWeddingDocRef = doc(firestore, 'users', user.uid, 'wedding_data', 'main');
        setUserRole('owner');
        setOwnerUid(user.uid);
        setOwnerEmail(userEmailLower);

        activeUnsubscribe = onSnapshot(
          userWeddingDocRef,
          async (snapshot) => {
            if (snapshot.exists()) {
              const data = snapshot.data();
              const hasMeaningfulRemote =
                (data.profile !== null &&
                  data.profile !== undefined &&
                  (data.profile.isConfigured || data.profile.brideName || data.profile.groomName)) ||
                (Array.isArray(data.venues) &&
                  data.venues.length > 0 &&
                  data.venues.some((v: any) => v.tourStatus === 'shortlisted' || v.isSelectedOfficialVenue));

              if (hasMeaningfulRemote) {
                const weddingId = data.profile?.id || null;
                applyRemoteWeddingData(data, weddingId || undefined);
                return;
              }
            }

            // Brand new user with no cloud doc yet — allow local seeding
            hasHydratedFromCloudRef.current = true;
            setIsCloudSynced(true);
          },
          (err: any) => {
            console.warn('Real-time cloud profile sync listener error:', err);
            setIsCloudSynced(false);
            setCloudSyncError(
              err?.code === 'permission-denied'
                ? 'Firestore Security Rules are denying access (Permission Denied). Please update rules in Firebase Console.'
                : err?.message || 'Firestore connection error'
            );
          }
        );
      } catch (err: any) {
        console.warn('Workspace resolution error:', err);
        setCloudSyncError(err?.message || 'Could not load cloud workspace');
        hasHydratedFromCloudRef.current = true;
      }
    };

    resolveAndSubscribe();

    return () => {
      cancelled = true;
      if (activeUnsubscribe) activeUnsubscribe();
    };
  }, [user, mounted, pendingJoinWeddingId, applyRemoteWeddingData]);

  // 2b. Collaborator Presence Heartbeat (lets Owner see who is currently viewing the plan!)
  useEffect(() => {
    if (!mounted || !isFirebaseConfigured || !db || !user) return;
    if (userRole === 'owner' || !activeWeddingDocId) return;

    const firestore = db;
    const myEmail = (user.email || '').toLowerCase().trim();
    if (!myEmail) return;

    const pingPresence = async () => {
      try {
        const ref = doc(firestore, 'weddings', activeWeddingDocId);
        const snap = await getDoc(ref);
        if (!snap.exists()) return;
        const data = snap.data();
        const list: WeddingCollaborator[] = Array.isArray(data.collaborators)
          ? data.collaborators
          : [];
        if (!list.some((c) => c.email.toLowerCase().trim() === myEmail)) return;
        const updated = list.map((c) =>
          c.email.toLowerCase().trim() === myEmail
            ? { ...c, lastSeenAt: new Date().toISOString(), name: c.name || user.displayName || undefined }
            : c
        );
        await setDoc(ref, { collaborators: updated }, { merge: true });
      } catch {}
    };

    pingPresence();
    const interval = setInterval(pingPresence, 120000); // refresh every 2 minutes
    return () => clearInterval(interval);
  }, [mounted, user, userRole, activeWeddingDocId]);

  // 2c. Strict Private Financials Real-Time Listener (OWNER & EDITOR ONLY — server-enforced by Firestore Rules!)
  useEffect(() => {
    if (!mounted || !isFirebaseConfigured || !db || !user || !activeWeddingDocId) return;

    // View-Only users NEVER subscribe to private financials and immediately scrub financial state in memory
    if (userRole === 'viewer') {
      privateFinancialsRef.current = null;
      setBudgetItems([]);
      setShagunRecords([]);
      setContracts([]);
      setScenarioSelection({});
      return;
    }

    const finRef = doc(db, 'weddings', activeWeddingDocId, 'private', 'financials');
    const unsub = onSnapshot(
      finRef,
      (snap) => {
        if (!snap.exists()) return;
        const finData = snap.data() as PrivateFinancialsDoc;
        privateFinancialsRef.current = finData;
        isApplyingRemoteRef.current = true;

        if (typeof finData.targetBudget === 'number' && finData.targetBudget > 0) {
          setWedding((prev) => (prev ? { ...prev, targetBudget: finData.targetBudget! } : prev));
        }
        if (Array.isArray(finData.budgetItems)) {
          setBudgetItems(finData.budgetItems);
          try {
            localStorage.setItem(STORAGE_KEYS.BUDGET, JSON.stringify(finData.budgetItems));
          } catch {}
        }
        if (Array.isArray(finData.shagunRecords)) {
          setShagunRecords(finData.shagunRecords);
          try {
            localStorage.setItem(STORAGE_KEYS.SHAGUN, JSON.stringify(finData.shagunRecords));
          } catch {}
        }
        if (Array.isArray(finData.contracts)) {
          setContracts(finData.contracts);
          try {
            localStorage.setItem(STORAGE_KEYS.CONTRACTS, JSON.stringify(finData.contracts));
          } catch {}
        }
        if (finData.scenarioSelection) {
          setScenarioSelection(finData.scenarioSelection);
        }
        if (finData.venueFinancials) {
          const vfMap = finData.venueFinancials;
          setVenues((prev) =>
            prev.map((v) => {
              const vf = vfMap[v.id];
              if (!vf) return v;
              return {
                ...v,
                contractAgreedAmount: vf.contractAgreedAmount ?? v.contractAgreedAmount,
                contractNotes: vf.contractNotes ?? v.contractNotes,
                installments: vf.installments || v.installments,
                paymentSchedule: vf.paymentSchedule || v.paymentSchedule,
              };
            })
          );
        }
        if (finData.vendorFinancials) {
          const vdfMap = finData.vendorFinancials;
          setVendors((prev) =>
            prev.map((v) => {
              const vf = vdfMap[v.id];
              if (!vf) return v;
              return {
                ...v,
                agreedAmount: vf.agreedAmount ?? v.agreedAmount,
                depositPaid: vf.depositPaid ?? v.depositPaid,
                installments: vf.installments || v.installments,
                paymentSchedule: vf.paymentSchedule || v.paymentSchedule,
                addOns: vf.addOns || v.addOns,
                eventBreakdown: vf.eventBreakdown || v.eventBreakdown,
              };
            })
          );
        }

        setTimeout(() => {
          isApplyingRemoteRef.current = false;
        }, 300);
      },
      (err) => {
        // Silently ignore permission-denied if role was just downgraded
        if (err?.code !== 'permission-denied') {
          console.warn('Private financials listener error:', err);
        }
      }
    );

    return () => unsub();
  }, [mounted, user, userRole, activeWeddingDocId]);

  // 3. Save changes locally & push updates to Firestore (Role-Aware: Owner / Editor / Blocked for Viewer!)
  useEffect(() => {
    if (!mounted) return;
    try {
      // Viewers can browse locally without overwriting the couple's cloud data
      if (wedding) {
        localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(wedding));
      } else {
        localStorage.removeItem(STORAGE_KEYS.PROFILE);
      }
      localStorage.setItem(STORAGE_KEYS.EVENTS, JSON.stringify(events));
      localStorage.setItem(STORAGE_KEYS.GUESTS, JSON.stringify(guests));
      localStorage.setItem(STORAGE_KEYS.GUEST_GROUPS, JSON.stringify(customGuestGroups));
      if (seatingPlan) {
        localStorage.setItem(STORAGE_KEYS.SEATING_PLAN, JSON.stringify(seatingPlan));
      } else {
        localStorage.removeItem(STORAGE_KEYS.SEATING_PLAN);
      }
      localStorage.setItem(STORAGE_KEYS.BUDGET, JSON.stringify(budgetItems));
      localStorage.setItem(STORAGE_KEYS.VENDORS, JSON.stringify(vendors));
      localStorage.setItem(STORAGE_KEYS.SHAGUN, JSON.stringify(shagunRecords));
      localStorage.setItem(STORAGE_KEYS.CONTRACTS, JSON.stringify(contracts));
      localStorage.setItem(STORAGE_KEYS.DAY_OF_STUDIO, JSON.stringify(dayOfStudio));
      localStorage.setItem(STORAGE_KEYS.OUTFITS, JSON.stringify(outfits));
      localStorage.setItem(STORAGE_KEYS.ROOMS, JSON.stringify(rooms));
      localStorage.setItem(STORAGE_KEYS.VENUES, JSON.stringify(venues));
      if (tourPlan) {
        localStorage.setItem(STORAGE_KEYS.TOUR_PLAN, JSON.stringify(tourPlan));
      } else {
        localStorage.removeItem(STORAGE_KEYS.TOUR_PLAN);
      }
      if (officialSangeetVenue) {
        localStorage.setItem(STORAGE_KEYS.SANGEET_VENUE, JSON.stringify(officialSangeetVenue));
      } else {
        localStorage.removeItem(STORAGE_KEYS.SANGEET_VENUE);
      }

      // Sync directly to Firestore if authenticated AND not view-only
      if (!isApplyingRemoteRef.current && isFirebaseConfigured && db && user) {
        // Critical Guard 0: Viewers are strictly read-only!
        if (userRole === 'viewer') {
          return;
        }

        // Critical Guard 1: Do NOT push to Firestore until this device has completed initial hydration from the cloud!
        if (!hasHydratedFromCloudRef.current) {
          return;
        }

        // Critical Guard 2: Never push a completely empty/unconfigured state that could overwrite cloud profile
        const hasMeaningfulLocalData =
          allowEmptySyncRef.current ||
          (wedding !== null && wedding.isConfigured) ||
          venues.some((v) => v.tourStatus === 'shortlisted' || v.isSelectedOfficialVenue) ||
          vendors.some((v) => v.status === 'shortlisted' || v.status === 'confirmed') ||
          budgetItems.some((b) => b.installments && b.installments.length > 0) ||
          (tourPlan !== null && tourPlan.optimizedStops && tourPlan.optimizedStops.length > 0);

        if (!hasMeaningfulLocalData) {
          return;
        }

        setIsSyncing(true);
        const firestore = db;
        const resolvedOwnerUid = ownerUid || user.uid;
        const resolvedOwnerEmail = ownerEmail || (user.email || '').toLowerCase();
        const collaboratorEmails = collaborators.map((c) => c.email.toLowerCase().trim());
        const editorEmails = collaborators
          .filter((c) => c.role === 'editor')
          .map((c) => c.email.toLowerCase().trim());
        const nowIso = new Date().toISOString();

        // 1. Sanitized Shared Doc (readable by Owner, Editors, AND Viewers — ZERO private financial data!)
        const sharedCloudData = JSON.parse(
          JSON.stringify({
            profile: sanitizeProfileForSharedDoc(wedding),
            events,
            guests,
            customGuestGroups,
            seatingPlan,
            budgetItems: [],
            vendors: sanitizeVendorsForSharedDoc(vendors),
            shagunRecords: [],
            rooms,
            dayOfStudio: { ...dayOfStudio, tippingEnvelopes: {} },
            outfits,
            venues: sanitizeVenuesForSharedDoc(venues),
            tourPlan,
            officialSangeetVenue,
            scenarioSelection: null,
            collaborators,
            collaboratorEmails,
            editorEmails,
            ownerUid: resolvedOwnerUid,
            ownerEmail: resolvedOwnerEmail,
            userId: resolvedOwnerUid,
            userEmail: resolvedOwnerEmail,
            lastEditedBy: user.email || '',
            updatedAt: nowIso,
          })
        );

        // 2. Strictly Private Financials Subdocument (server-locked in firestore.rules to Owner & Editors ONLY!)
        const privateFinancialsPayload = JSON.parse(
          JSON.stringify(
            buildPrivateFinancialsDoc({
              profile: wedding,
              budgetItems,
              shagunRecords,
              contracts,
              scenarioSelection,
              venues,
              vendors,
            })
          )
        );
        privateFinancialsRef.current = privateFinancialsPayload;

        // 3. Owner Personal Full Backup (locked in firestore.rules to request.auth.uid == userId)
        const ownerFullBackup = JSON.parse(
          JSON.stringify({
            profile: wedding,
            events,
            guests,
            customGuestGroups,
            seatingPlan,
            budgetItems,
            vendors,
            shagunRecords,
            contracts,
            dayOfStudio,
            outfits,
            rooms,
            venues,
            tourPlan,
            officialSangeetVenue,
            scenarioSelection,
            collaborators,
            collaboratorEmails,
            editorEmails,
            ownerUid: resolvedOwnerUid,
            ownerEmail: resolvedOwnerEmail,
            userId: resolvedOwnerUid,
            userEmail: resolvedOwnerEmail,
            lastEditedBy: user.email || '',
            updatedAt: nowIso,
          })
        );

        const targetWeddingId = activeWeddingDocId || wedding?.id;

        const writePromises: Promise<any>[] = [];
        if (targetWeddingId) {
          writePromises.push(
            setDoc(doc(firestore, 'weddings', targetWeddingId), sharedCloudData, { merge: true })
          );
          writePromises.push(
            setDoc(
              doc(firestore, 'weddings', targetWeddingId, 'private', 'financials'),
              privateFinancialsPayload,
              { merge: true }
            )
          );
        }
        // Only the owner mirrors to their personal users/{uid}/wedding_data/main doc
        if (userRole === 'owner') {
          writePromises.push(
            setDoc(doc(firestore, 'users', user.uid, 'wedding_data', 'main'), ownerFullBackup, { merge: true })
          );
        }
        // Mirror ONLY non-sensitive Run-of-Show schedule to public_calendars/{token} when live Apple Calendar sharing is enabled
        if (wedding?.calendarShareToken) {
          const publicCalPayload = JSON.parse(
            JSON.stringify({
              coupleTitle:
                wedding.brideName && wedding.groomName
                  ? `${wedding.brideName} & ${wedding.groomName}`
                  : 'Our Wedding',
              events: events.map((ev) => ({
                id: ev.id,
                name: ev.name,
                type: ev.type,
                date: ev.date || '',
                startTime: ev.startTime || '',
                endTime: ev.endTime || '',
                venueName: ev.venueName || '',
                venueAddress: ev.venueAddress || '',
                runOfShow: ev.runOfShow || [],
              })),
              updatedAt: nowIso,
            })
          );
          writePromises.push(
            setDoc(
              doc(firestore, 'public_calendars', wedding.calendarShareToken),
              publicCalPayload,
              { merge: true }
            )
          );
        }

        // Mirror non-PII Reception Table Lookup (`public_seating/{slug}`) & Event-Scoped Invite (`public_invites/{slug}`)
        if (wedding?.slug) {
          const coupleTitle =
            wedding.brideName && wedding.groomName
              ? `${wedding.brideName} & ${wedding.groomName}`
              : 'Our Wedding';

          const guestNameById: Record<string, string> = {};
          guests.forEach((g) => {
            guestNameById[g.id] = g.name;
          });

          const publicSeatingPayload = JSON.parse(
            JSON.stringify({
              coupleTitle,
              weddingDate: wedding.startDate || '',
              city: wedding.city || '',
              tables: (seatingPlan?.tables || []).map((t) => ({
                id: t.id,
                label: t.label,
                zone: t.zone,
                guestNames: (t.assignedGuestIds || [])
                  .map((gid) => guestNameById[gid])
                  .filter(Boolean),
              })),
              updatedAt: nowIso,
            })
          );
          writePromises.push(
            setDoc(
              doc(firestore, 'public_seating', wedding.slug),
              publicSeatingPayload,
              { merge: true }
            ).catch(() => {})
          );

          const publicInvitePayload = JSON.parse(
            JSON.stringify({
              coupleTitle,
              brideName: wedding.brideName || '',
              groomName: wedding.groomName || '',
              hashtag: wedding.hashtag || '',
              story: wedding.story || '',
              weddingDate: wedding.startDate || '',
              venueName: wedding.venueName || '',
              startDate: wedding.startDate || '',
              endDate: wedding.endDate || '',
              city: wedding.city || '',
              events: events.map((ev) => ({
                id: ev.id,
                name: ev.name,
                type: ev.type,
                date: ev.date || '',
                startTime: ev.startTime || '',
                endTime: ev.endTime || '',
                venueName: ev.venueName || '',
                venueAddress: ev.venueAddress || '',
                dressCode: ev.dressCode || '',
                description: ev.description || '',
              })),
              guestDirectory: guests.map((g) => ({
                id: g.id,
                name: g.name,
                adultsCount: g.adultsCount,
                kidsCount: g.kidsCount,
                invitedEventIds: Object.keys(g.eventRsvps || {}),
              })),
              updatedAt: nowIso,
            })
          );
          writePromises.push(
            setDoc(
              doc(firestore, 'public_invites', wedding.slug),
              publicInvitePayload,
              { merge: true }
            ).catch(() => {})
          );
        }

        Promise.all(writePromises)
          .then(() => {
            setIsCloudSynced(true);
            setCloudSyncError(null);
            setLastSyncedAt(new Date().toISOString());
          })
          .catch((err: any) => {
            console.warn('Failed to sync changes to cloud workspace:', err);
            setIsCloudSynced(false);
            setCloudSyncError(
              err?.code === 'permission-denied'
                ? 'Firestore Security Rules are denying access (Permission Denied). Please update rules in Firebase Console.'
                : err?.message || 'Failed to sync changes'
            );
          })
          .finally(() => {
            setIsSyncing(false);
          });
      }
    } catch (e) {
      console.error('Failed to sync changes:', e);
    }
  }, [
    mounted,
    user,
    userRole,
    activeWeddingDocId,
    ownerUid,
    ownerEmail,
    collaborators,
    wedding,
    events,
    guests,
    customGuestGroups,
    seatingPlan,
    budgetItems,
    vendors,
    shagunRecords,
    contracts,
    dayOfStudio,
    outfits,
    rooms,
    venues,
    tourPlan,
    officialSangeetVenue,
    scenarioSelection,
  ]);

  // 3b. Auto-backfill Budget & Payments for already-finalized vendors missing a linked BudgetItem
  useEffect(() => {
    if (!mounted || userRole === 'viewer') return;
    if (user && !hasHydratedFromCloudRef.current) return;

    const missingCommitted = vendors.filter((v) => {
      if (reconciledVendorIdsRef.current.has(v.id)) return false;
      if (!isVendorCommittedToBudget(v)) return false;
      if ((Number(v.agreedAmount) || 0) <= 0 && (Number(v.depositPaid) || 0) <= 0) return false;
      const normName = v.name.trim().toLowerCase();
      const hasBudgetMatch = budgetItems.some(
        (b) =>
          b.vendorId === v.id ||
          (normName.length > 0 && b.title.trim().toLowerCase() === normName)
      );
      return !hasBudgetMatch;
    });

    if (missingCommitted.length === 0) return;

    missingCommitted.forEach((v) => reconciledVendorIdsRef.current.add(v.id));

    const wId = wedding?.id || 'w-current';
    const fallbackDate = wedding?.startDate || new Date().toISOString().split('T')[0];

    setBudgetItems((prev) => {
      let next = prev;
      for (const v of missingCommitted) {
        next = syncVendorIntoBudgetItems(v, next, wId, fallbackDate);
      }
      return next;
    });
  }, [mounted, user, userRole, vendors, budgetItems, wedding?.id, wedding?.startDate]);

  // 4. Force Cloud Sync helper (with verified status and error reporting)
  const forceCloudSync = useCallback(async (): Promise<{ success: boolean; error?: string }> => {
    if (!isFirebaseConfigured || !db || !user) {
      const msg = !user
        ? 'Please sign in to sync with your cloud profile'
        : 'Firebase is not configured in this environment';
      setCloudSyncError(msg);
      return { success: false, error: msg };
    }
    setIsSyncing(true);
    setCloudSyncError(null);
    const firestore = db;
    try {
      const userDocRef = doc(firestore, 'users', user.uid, 'wedding_data', 'main');
      const cloudData = {
        profile: wedding,
        events,
        guests,
        budgetItems,
        vendors,
        shagunRecords,
        contracts,
        dayOfStudio,
        outfits,
        rooms,
        venues,
        tourPlan,
        officialSangeetVenue,
        userId: user.uid,
        userEmail: user.email || '',
        updatedAt: new Date().toISOString(),
      };
      await setDoc(userDocRef, cloudData, { merge: true });
      await setDoc(
        doc(firestore, 'users', user.uid),
        { email: user.email, hasWeddingData: true, updatedAt: new Date().toISOString() },
        { merge: true }
      );
      setIsCloudSynced(true);
      setCloudSyncError(null);
      setLastSyncedAt(new Date().toISOString());
      return { success: true };
    } catch (err: any) {
      console.warn('Force sync to Firestore user profile failed:', err);
      const errMsg =
        err?.code === 'permission-denied'
          ? 'Firestore Security Rules blocked write (Permission Denied). Please update rules in Firebase Console.'
          : err?.message || 'Sync failed';
      setCloudSyncError(errMsg);
      setIsCloudSynced(false);
      return { success: false, error: errMsg };
    } finally {
      setIsSyncing(false);
    }
  }, [user, wedding, events, guests, budgetItems, vendors, shagunRecords, rooms, venues, tourPlan, officialSangeetVenue]);

  const createWeddingProfile = (profileData: Omit<WeddingProfile, 'id' | 'ownerId'>) => {
    const bride = profileData.brideName.trim();
    const groom = profileData.groomName.trim();
    const generatedSlug =
      profileData.slug ||
      (groom && bride
        ? `${groom.toLowerCase()}-weds-${bride.toLowerCase()}`.replace(/[^a-z0-9]+/g, '-')
        : 'our-wedding');

    const newProfile: WeddingProfile = {
      ...profileData,
      id: `w-${Date.now()}`,
      ownerId: 'user',
      brideName: bride,
      groomName: groom,
      slug: generatedSlug,
      isConfigured: true,
      currency: profileData.currency || 'USD',
    };
    setWedding(newProfile);
  };

  const updateWeddingProfile = (profile: Partial<WeddingProfile>) => {
    setWedding((prev) => {
      const base: WeddingProfile = prev || {
        id: `w-${Date.now()}`,
        ownerId: 'user',
        brideName: '',
        groomName: '',
        slug: '',
        startDate: '',
        endDate: '',
        city: '',
        venueName: '',
        currency: 'USD',
        targetBudget: 0,
        story: '',
        hashtag: '',
        isConfigured: true,
      };
      const updated = { ...base, ...profile, isConfigured: true };
      if (!updated.slug && updated.brideName && updated.groomName) {
        updated.slug = `${updated.groomName.toLowerCase()}-weds-${updated.brideName.toLowerCase()}`.replace(/[^a-z0-9]+/g, '-');
      }
      return updated;
    });
  };

  const initializeGuidedWedding = (data: {
    profile: Omit<WeddingProfile, 'id' | 'ownerId'>;
    events: Array<Omit<WeddingEvent, 'id' | 'weddingId'>>;
  }) => {
    const weddingId = `w-${Date.now()}`;
    const bride = data.profile.brideName.trim();
    const groom = data.profile.groomName.trim();
    const slug =
      data.profile.slug ||
      (groom && bride
        ? `${groom.toLowerCase()}-weds-${bride.toLowerCase()}`.replace(/[^a-z0-9]+/g, '-')
        : 'our-wedding');

    const newProfile: WeddingProfile = {
      ...data.profile,
      id: weddingId,
      ownerId: 'user',
      brideName: bride,
      groomName: groom,
      slug,
      isConfigured: true,
      currency: 'USD',
    };

    const newEvents: WeddingEvent[] = data.events.map((ev, index) => ({
      ...ev,
      id: `e-${Date.now()}-${index}`,
      weddingId,
    }));

    setWedding(newProfile);
    setEvents(newEvents);
  };

  const addEvent = (eventData: Omit<WeddingEvent, 'id' | 'weddingId'>) => {
    const newEvent: WeddingEvent = {
      ...eventData,
      id: `e-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      weddingId: wedding?.id || 'w-current',
    };
    setEvents((prev) => [...prev, newEvent]);
  };

  const updateEvent = (id: string, updated: Partial<WeddingEvent>) => {
    setEvents((prev) => prev.map((ev) => (ev.id === id ? { ...ev, ...updated } : ev)));
  };

  const deleteEvent = (id: string) => {
    setEvents((prev) => prev.filter((ev) => ev.id !== id));
  };

  const addChecklistItem = (eventId: string, item: Omit<EventChecklistItem, 'id'>) => {
    const newItem: EventChecklistItem = {
      ...item,
      id: `c-${Date.now()}`,
    };
    setEvents((prev) =>
      prev.map((ev) =>
        ev.id === eventId
          ? { ...ev, checklist: [...(ev.checklist || []), newItem] }
          : ev
      )
    );
  };

  const toggleChecklistItem = (eventId: string, itemId: string) => {
    setEvents((prev) =>
      prev.map((ev) => {
        if (ev.id !== eventId) return ev;
        return {
          ...ev,
          checklist: (ev.checklist || []).map((c) =>
            c.id === itemId ? { ...c, isArranged: !c.isArranged } : c
          ),
        };
      })
    );
  };

  const toggleChecklistSubItem = (eventId: string, itemId: string, subItemId: string) => {
    setEvents((prev) =>
      prev.map((ev) => {
        if (ev.id !== eventId) return ev;
        return {
          ...ev,
          checklist: (ev.checklist || []).map((c) => {
            if (c.id !== itemId) return c;
            const updatedSubItems = (c.subItems || []).map((sub) =>
              sub.id === subItemId ? { ...sub, completed: !sub.completed } : sub
            );
            const allDone = updatedSubItems.length > 0 && updatedSubItems.every((s) => s.completed);
            return {
              ...c,
              subItems: updatedSubItems,
              isArranged: allDone ? true : c.isArranged,
            };
          }),
        };
      })
    );
  };

  const deleteChecklistItem = (eventId: string, itemId: string) => {
    setEvents((prev) =>
      prev.map((ev) => {
        if (ev.id !== eventId) return ev;
        return {
          ...ev,
          checklist: (ev.checklist || []).filter((c) => c.id !== itemId),
        };
      })
    );
  };

  const addGuest = (guestData: Omit<Guest, 'id' | 'weddingId'>) => {
    const newGuest: Guest = {
      ...guestData,
      id: `g-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      weddingId: wedding?.id || 'w-current',
    };
    setGuests((prev) => [...prev, newGuest]);
  };

  const bulkAddGuests = (guestItems: Array<Omit<Guest, 'id' | 'weddingId'>>) => {
    if (!guestItems || guestItems.length === 0) return;
    const baseTs = Date.now();
    const wId = wedding?.id || 'w-current';
    const created: Guest[] = guestItems.map((item, idx) => ({
      ...item,
      id: `g-${baseTs}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      weddingId: wId,
    }));
    setGuests((prev) => [...prev, ...created]);
  };

  const addCustomGuestGroup = (groupName: string) => {
    const clean = groupName.trim();
    if (!clean) return;
    setCustomGuestGroups((prev) =>
      prev.some((g) => g.toLowerCase() === clean.toLowerCase()) ? prev : [...prev, clean]
    );
  };

  const deleteCustomGuestGroup = (groupName: string) => {
    setCustomGuestGroups((prev) => prev.filter((g) => g !== groupName));
  };

  const saveSeatingPlan = (plan: ReceptionFloorPlan) => {
    setSeatingPlan({
      ...plan,
      updatedAt: new Date().toISOString(),
    });
  };

  const updateGuest = (id: string, updated: Partial<Guest>) => {
    setGuests((prev) => prev.map((g) => (g.id === id ? { ...g, ...updated } : g)));
  };

  const deleteGuest = (id: string) => {
    setGuests((prev) => prev.filter((g) => g.id !== id));
  };

  const updateGuestRsvp = (guestId: string, eventId: string, status: RsvpStatus) => {
    setGuests((prev) =>
      prev.map((g) => {
        if (g.id !== guestId) return g;
        return {
          ...g,
          eventRsvps: {
            ...g.eventRsvps,
            [eventId]: status,
          },
        };
      })
    );
  };

  const addBudgetItem = (itemData: Omit<BudgetItem, 'id' | 'weddingId'>) => {
    const newItem: BudgetItem = {
      ...itemData,
      id: `b-${Date.now()}`,
      weddingId: wedding?.id || 'w-current',
    };
    setBudgetItems((prev) => [...prev, newItem]);
  };

  const updateBudgetItem = (id: string, updated: Partial<BudgetItem>) => {
    const existing = budgetItems.find((b) => b.id === id);
    setBudgetItems((prev) => prev.map((b) => (b.id === id ? { ...b, ...updated } : b)));

    if (
      existing?.vendorId &&
      (updated.actualCost !== undefined || updated.paidAmount !== undefined)
    ) {
      const targetVendorId = existing.vendorId;
      setVendors((prev) =>
        prev.map((v) => {
          if (v.id !== targetVendorId) return v;
          const nextAgreed =
            updated.actualCost !== undefined ? Math.max(0, Number(updated.actualCost) || 0) : v.agreedAmount;
          const nextDeposit =
            updated.paidAmount !== undefined ? Math.max(0, Number(updated.paidAmount) || 0) : v.depositPaid;
          return {
            ...v,
            agreedAmount: nextAgreed,
            depositPaid: nextDeposit,
            installments:
              updated.paidAmount !== undefined
                ? syncVendorDepositInstallments(v.id, nextDeposit, v.installments, existing.paidBy)
                : v.installments,
          };
        })
      );
    }
  };

  const deleteBudgetItem = (id: string) => {
    setBudgetItems((prev) => prev.filter((b) => b.id !== id));
  };

  const addPaymentInstallment = (
    target: { type: 'budget' | 'vendor' | 'venue'; id: string },
    installmentData: Omit<PaymentInstallment, 'id'>
  ) => {
    const newInstallment: PaymentInstallment = {
      ...installmentData,
      id: `inst-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      recordedAt: installmentData.recordedAt || new Date().toISOString(),
    };

    if (target.type === 'budget') {
      const linkedVendorId = budgetItems.find((b) => b.id === target.id)?.vendorId;
      setBudgetItems((prev) =>
        prev.map((b) => {
          if (b.id !== target.id) return b;
          const currentInsts = b.installments || [];
          const updatedInsts = [...currentInsts, newInstallment];
          const newPaid = updatedInsts.reduce((acc, inst) => acc + (Number(inst.amount) || 0), 0);
          const newStatus: BudgetItem['status'] =
            b.actualCost > 0 && newPaid >= b.actualCost
              ? 'paid'
              : newPaid > 0
              ? 'partial'
              : 'pending';
          return {
            ...b,
            installments: updatedInsts,
            paidAmount: newPaid,
            status: newStatus,
          };
        })
      );

      if (linkedVendorId) {
        setVendors((prev) =>
          prev.map((v) => {
            if (v.id !== linkedVendorId) return v;
            const currentInsts = v.installments || [];
            const updatedInsts = [...currentInsts, newInstallment];
            const newDeposit = updatedInsts.reduce((acc, inst) => acc + (Number(inst.amount) || 0), 0);
            return {
              ...v,
              installments: updatedInsts,
              depositPaid: newDeposit,
            };
          })
        );
      }
    } else if (target.type === 'vendor') {
      const targetVendor = vendors.find((v) => v.id === target.id);
      setVendors((prev) =>
        prev.map((v) => {
          if (v.id !== target.id) return v;
          const currentInsts = v.installments || [];
          const updatedInsts = [...currentInsts, newInstallment];
          const newDeposit = updatedInsts.reduce((acc, inst) => acc + (Number(inst.amount) || 0), 0);
          return {
            ...v,
            installments: updatedInsts,
            depositPaid: newDeposit,
            status: v.status === 'shortlisted' ? 'confirmed' : v.status,
          };
        })
      );

      setBudgetItems((prev) => {
        const hasLinked = prev.some((b) => b.vendorId === target.id);
        if (hasLinked) {
          return prev.map((b) => {
            if (b.vendorId !== target.id) return b;
            const currentInsts = b.installments || [];
            const updatedInsts = [...currentInsts, newInstallment];
            const newPaid = updatedInsts.reduce((acc, inst) => acc + (Number(inst.amount) || 0), 0);
            const newStatus: BudgetItem['status'] =
              b.actualCost > 0 && newPaid >= b.actualCost
                ? 'paid'
                : newPaid > 0
                ? 'partial'
                : 'pending';
            return {
              ...b,
              installments: updatedInsts,
              paidAmount: newPaid,
              status: newStatus,
            };
          });
        }
        if (!targetVendor) return prev;
        const updatedInsts = [...(targetVendor.installments || []), newInstallment];
        const newDeposit = updatedInsts.reduce((acc, inst) => acc + (Number(inst.amount) || 0), 0);
        const updatedVendor: Vendor = {
          ...targetVendor,
          installments: updatedInsts,
          depositPaid: newDeposit,
          status: targetVendor.status === 'shortlisted' ? 'confirmed' : targetVendor.status,
        };
        return syncVendorIntoBudgetItems(
          updatedVendor,
          prev,
          wedding?.id || 'w-current',
          wedding?.startDate || new Date().toISOString().split('T')[0]
        );
      });
    } else if (target.type === 'venue') {
      setVenues((prev) =>
        prev.map((v) => {
          if (v.id !== target.id) return v;
          const currentInsts = v.installments || [];
          const updatedInsts = [...currentInsts, newInstallment];
          return {
            ...v,
            installments: updatedInsts,
          };
        })
      );

      setBudgetItems((prev) =>
        prev.map((b) => {
          if (b.category !== 'Venue & Catering') return b;
          const currentInsts = b.installments || [];
          const updatedInsts = [...currentInsts, newInstallment];
          const newPaid = updatedInsts.reduce((acc, inst) => acc + (Number(inst.amount) || 0), 0);
          const newStatus: BudgetItem['status'] =
            b.actualCost > 0 && newPaid >= b.actualCost
              ? 'paid'
              : newPaid > 0
              ? 'partial'
              : 'pending';
          return {
            ...b,
            installments: updatedInsts,
            paidAmount: newPaid,
            status: newStatus,
          };
        })
      );
    }
  };

  const updatePaymentInstallment = (
    target: { type: 'budget' | 'vendor' | 'venue'; id: string },
    installmentId: string,
    updated: Partial<Omit<PaymentInstallment, 'id'>>
  ) => {
    const patchList = (list?: PaymentInstallment[]) =>
      (list || []).map((inst) => (inst.id === installmentId ? { ...inst, ...updated } : inst));

    if (target.type === 'budget') {
      const existingBudget = budgetItems.find((b) => b.id === target.id);
      const linkedVendorId = existingBudget?.vendorId;

      setBudgetItems((prev) =>
        prev.map((b) => {
          if (b.id !== target.id) return b;
          const updatedInsts = patchList(b.installments);
          const newPaid = updatedInsts.reduce((acc, inst) => acc + (Number(inst.amount) || 0), 0);
          const newStatus: BudgetItem['status'] =
            b.actualCost > 0 && newPaid >= b.actualCost
              ? 'paid'
              : newPaid > 0
              ? 'partial'
              : 'pending';
          return {
            ...b,
            installments: updatedInsts,
            paidAmount: newPaid,
            status: newStatus,
          };
        })
      );

      if (linkedVendorId) {
        setVendors((prev) =>
          prev.map((v) => {
            if (v.id !== linkedVendorId) return v;
            const updatedInsts = patchList(v.installments);
            const newDeposit = updatedInsts.reduce((acc, inst) => acc + (Number(inst.amount) || 0), 0);
            return {
              ...v,
              installments: updatedInsts,
              depositPaid: newDeposit,
            };
          })
        );
      }
    } else if (target.type === 'vendor') {
      setVendors((prev) =>
        prev.map((v) => {
          if (v.id !== target.id) return v;
          const updatedInsts = patchList(v.installments);
          const newDeposit = updatedInsts.reduce((acc, inst) => acc + (Number(inst.amount) || 0), 0);
          return {
            ...v,
            installments: updatedInsts,
            depositPaid: newDeposit,
          };
        })
      );

      setBudgetItems((prev) =>
        prev.map((b) => {
          if (b.vendorId !== target.id) return b;
          const updatedInsts = patchList(b.installments);
          const newPaid = updatedInsts.reduce((acc, inst) => acc + (Number(inst.amount) || 0), 0);
          const newStatus: BudgetItem['status'] =
            b.actualCost > 0 && newPaid >= b.actualCost
              ? 'paid'
              : newPaid > 0
              ? 'partial'
              : 'pending';
          return {
            ...b,
            installments: updatedInsts,
            paidAmount: newPaid,
            status: newStatus,
          };
        })
      );
    } else if (target.type === 'venue') {
      setVenues((prev) =>
        prev.map((v) => {
          if (v.id !== target.id) return v;
          const updatedInsts = patchList(v.installments);
          return {
            ...v,
            installments: updatedInsts,
          };
        })
      );

      setBudgetItems((prev) =>
        prev.map((b) => {
          if (b.category !== 'Venue & Catering') return b;
          const updatedInsts = patchList(b.installments);
          const newPaid = updatedInsts.reduce((acc, inst) => acc + (Number(inst.amount) || 0), 0);
          const newStatus: BudgetItem['status'] =
            b.actualCost > 0 && newPaid >= b.actualCost
              ? 'paid'
              : newPaid > 0
              ? 'partial'
              : 'pending';
          return {
            ...b,
            installments: updatedInsts,
            paidAmount: newPaid,
            status: newStatus,
          };
        })
      );
    }
  };

  const deletePaymentInstallment = (
    target: { type: 'budget' | 'vendor' | 'venue'; id: string },
    installmentId: string
  ) => {
    if (target.type === 'budget') {
      const linkedVendorId = budgetItems.find((b) => b.id === target.id)?.vendorId;
      setBudgetItems((prev) =>
        prev.map((b) => {
          if (b.id !== target.id) return b;
          const updatedInsts = (b.installments || []).filter((i) => i.id !== installmentId);
          const newPaid = updatedInsts.reduce((acc, inst) => acc + (Number(inst.amount) || 0), 0);
          const newStatus: BudgetItem['status'] =
            b.actualCost > 0 && newPaid >= b.actualCost
              ? 'paid'
              : newPaid > 0
              ? 'partial'
              : 'pending';
          return {
            ...b,
            installments: updatedInsts,
            paidAmount: newPaid,
            status: newStatus,
          };
        })
      );

      if (linkedVendorId) {
        setVendors((prev) =>
          prev.map((v) => {
            if (v.id !== linkedVendorId) return v;
            const updatedInsts = (v.installments || []).filter((i) => i.id !== installmentId);
            const newDeposit = updatedInsts.reduce((acc, inst) => acc + (Number(inst.amount) || 0), 0);
            return {
              ...v,
              installments: updatedInsts,
              depositPaid: newDeposit,
            };
          })
        );
      }
    } else if (target.type === 'vendor') {
      setVendors((prev) =>
        prev.map((v) => {
          if (v.id !== target.id) return v;
          const updatedInsts = (v.installments || []).filter((i) => i.id !== installmentId);
          const newDeposit = updatedInsts.reduce((acc, inst) => acc + (Number(inst.amount) || 0), 0);
          return {
            ...v,
            installments: updatedInsts,
            depositPaid: newDeposit,
          };
        })
      );

      setBudgetItems((prev) =>
        prev.map((b) => {
          if (b.vendorId !== target.id) return b;
          const updatedInsts = (b.installments || []).filter((i) => i.id !== installmentId);
          const newPaid = updatedInsts.reduce((acc, inst) => acc + (Number(inst.amount) || 0), 0);
          const newStatus: BudgetItem['status'] =
            b.actualCost > 0 && newPaid >= b.actualCost
              ? 'paid'
              : newPaid > 0
              ? 'partial'
              : 'pending';
          return {
            ...b,
            installments: updatedInsts,
            paidAmount: newPaid,
            status: newStatus,
          };
        })
      );
    } else if (target.type === 'venue') {
      setVenues((prev) =>
        prev.map((v) => {
          if (v.id !== target.id) return v;
          const updatedInsts = (v.installments || []).filter((i) => i.id !== installmentId);
          return {
            ...v,
            installments: updatedInsts,
          };
        })
      );

      setBudgetItems((prev) =>
        prev.map((b) => {
          if (b.category !== 'Venue & Catering') return b;
          const updatedInsts = (b.installments || []).filter((i) => i.id !== installmentId);
          const newPaid = updatedInsts.reduce((acc, inst) => acc + (Number(inst.amount) || 0), 0);
          const newStatus: BudgetItem['status'] =
            b.actualCost > 0 && newPaid >= b.actualCost
              ? 'paid'
              : newPaid > 0
              ? 'partial'
              : 'pending';
          return {
            ...b,
            installments: updatedInsts,
            paidAmount: newPaid,
            status: newStatus,
          };
        })
      );
    }
  };

  const addVendor = (vendorData: Omit<Vendor, 'id' | 'weddingId'>): Vendor => {
    const newId = `v-${Date.now()}`;
    const syncedInsts =
      vendorData.installments && vendorData.installments.length > 0
        ? vendorData.installments
        : syncVendorDepositInstallments(newId, vendorData.depositPaid);
    const newVendor: Vendor = {
      ...vendorData,
      id: newId,
      weddingId: wedding?.id || 'w-current',
      ...(syncedInsts.length > 0 ? { installments: syncedInsts } : {}),
    };
    setVendors((prev) => [...prev, newVendor]);
    setBudgetItems((prev) =>
      syncVendorIntoBudgetItems(
        newVendor,
        prev,
        wedding?.id || 'w-current',
        wedding?.startDate || new Date().toISOString().split('T')[0]
      )
    );
    return newVendor;
  };

  const updateVendor = (id: string, updated: Partial<Vendor>) => {
    const existing = vendors.find((v) => v.id === id);
    if (!existing) return;

    const merged: Vendor = { ...existing, ...updated };
    if (updated.depositPaid !== undefined && updated.installments === undefined) {
      const nextInsts = syncVendorDepositInstallments(
        id,
        merged.depositPaid,
        existing.installments
      );
      merged.installments = nextInsts.length > 0 ? nextInsts : undefined;
    }

    setVendors((prev) => prev.map((v) => (v.id === id ? merged : v)));
    setBudgetItems((prev) =>
      syncVendorIntoBudgetItems(
        merged,
        prev,
        wedding?.id || 'w-current',
        wedding?.startDate || new Date().toISOString().split('T')[0]
      )
    );
  };

  const deleteVendor = (id: string) => {
    setVendors((prev) => prev.filter((v) => v.id !== id));
    setBudgetItems((prev) => prev.filter((b) => b.vendorId !== id));
  };

  const uploadContract = async (params: {
    file: File;
    title: string;
    category: ContractCategory;
    linkedType?: 'vendor' | 'venue' | 'general';
    linkedId?: string;
    linkedName?: string;
    notes?: string;
  }): Promise<ContractDocument> => {
    const contractId = `ctr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const targetWeddingId = activeWeddingDocId || wedding?.id || 'w-current';
    const { chunkCount, storageScope } = await uploadContractBinary({
      file: params.file,
      contractId,
      weddingDocId: targetWeddingId,
      userUid: user?.uid || null,
    });

    const newContract: ContractDocument = {
      id: contractId,
      weddingId: targetWeddingId,
      title: params.title.trim() || params.file.name,
      fileName: params.file.name,
      mimeType: params.file.type || 'application/pdf',
      sizeBytes: params.file.size,
      category: params.category,
      linkedType: params.linkedType || 'general',
      linkedId: params.linkedId,
      linkedName: params.linkedName,
      notes: params.notes?.trim() || undefined,
      uploadedAt: new Date().toISOString(),
      uploadedBy: user?.displayName || user?.email || undefined,
      chunkCount,
      storageScope,
    };

    setContracts((prev) => [newContract, ...prev]);
    return newContract;
  };

  const updateContract = (
    id: string,
    updated: Partial<
      Pick<
        ContractDocument,
        'title' | 'category' | 'notes' | 'linkedType' | 'linkedId' | 'linkedName'
      >
    >
  ) => {
    setContracts((prev) => prev.map((c) => (c.id === id ? { ...c, ...updated } : c)));
  };

  const deleteContract = async (id: string): Promise<void> => {
    const target = contracts.find((c) => c.id === id);
    setContracts((prev) => prev.filter((c) => c.id !== id));
    if (target) {
      await deleteContractBinary({
        contract: target,
        weddingDocId: activeWeddingDocId || wedding?.id || null,
        userUid: user?.uid || null,
      });
    }
  };

  const updateDayOfStudio = (patch: Partial<DayOfStudioData>) => {
    setDayOfStudio((prev) => ({ ...prev, ...patch }));
  };

  const addOutfit = (item: Omit<OutfitTrousseauItem, 'id'>) => {
    setOutfits((prev) => [
      ...prev,
      { ...item, id: `out-${Date.now()}-${Math.random().toString(36).slice(2, 5)}` },
    ]);
  };

  const updateOutfit = (id: string, updated: Partial<OutfitTrousseauItem>) => {
    setOutfits((prev) => prev.map((o) => (o.id === id ? { ...o, ...updated } : o)));
  };

  const deleteOutfit = (id: string) => {
    setOutfits((prev) => prev.filter((o) => o.id !== id));
  };

  const addShagunRecord = (recordData: Omit<ShagunRecord, 'id' | 'weddingId'>) => {
    const newRecord: ShagunRecord = {
      ...recordData,
      id: `s-${Date.now()}`,
      weddingId: wedding?.id || 'w-current',
    };
    setShagunRecords((prev) => [newRecord, ...prev]);
  };

  const updateShagunRecord = (id: string, updated: Partial<ShagunRecord>) => {
    setShagunRecords((prev) => prev.map((s) => (s.id === id ? { ...s, ...updated } : s)));
  };

  const deleteShagunRecord = (id: string) => {
    setShagunRecords((prev) => prev.filter((s) => s.id !== id));
  };

  const toggleShagunThankYou = (id: string) => {
    setShagunRecords((prev) =>
      prev.map((s) => (s.id === id ? { ...s, thankYouSent: !s.thankYouSent } : s))
    );
  };

  const addRoom = (roomData: Omit<RoomAllocation, 'id' | 'weddingId'>) => {
    const newRoom: RoomAllocation = {
      ...roomData,
      id: `r-${Date.now()}`,
      weddingId: wedding?.id || 'w-current',
    };
    setRooms((prev) => [...prev, newRoom]);
  };

  const updateRoom = (id: string, updated: Partial<RoomAllocation>) => {
    setRooms((prev) => prev.map((r) => (r.id === id ? { ...r, ...updated } : r)));
  };

  const deleteRoom = (id: string) => {
    setRooms((prev) => prev.filter((r) => r.id !== id));
  };

  const assignGuestToRoom = (roomId: string, guestId: string) => {
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id === roomId && !r.assignedGuestIds.includes(guestId)) {
          return { ...r, assignedGuestIds: [...r.assignedGuestIds, guestId] };
        }
        return r;
      })
    );
  };

  const removeGuestFromRoom = (roomId: string, guestId: string) => {
    setRooms((prev) =>
      prev.map((r) => {
        if (r.id === roomId) {
          return { ...r, assignedGuestIds: r.assignedGuestIds.filter((id) => id !== guestId) };
        }
        return r;
      })
    );
  };

  // -------------------------------------------------------------
  // VENUES & SITE TOUR ROUTE OPTIMIZER METHODS
  // -------------------------------------------------------------
  const addVenue = (venueData: Omit<VenueOption, 'id' | 'weddingId'>) => {
    const newVenue: VenueOption = {
      ...venueData,
      id: `v-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      weddingId: wedding?.id || 'w-user-1',
    };
    setVenues((prev) => [...prev, newVenue]);
  };

  const updateVenue = (id: string, updated: Partial<VenueOption>) => {
    setVenues((prev) => prev.map((v) => (v.id === id ? { ...v, ...updated } : v)));
  };

  const deleteVenue = (id: string) => {
    setVenues((prev) => prev.filter((v) => v.id !== id));
    if (tourPlan && tourPlan.selectedVenueIds.includes(id)) {
      setTourPlan({
        ...tourPlan,
        selectedVenueIds: tourPlan.selectedVenueIds.filter((vid) => vid !== id),
        optimizedStops: tourPlan.optimizedStops.filter((s) => s.venueId !== id),
      });
    }
  };

  // Helper to keep wedding startDate/endDate spanning the earliest and latest scheduled events
  const syncWeddingDateSpan = (updatedEvents: WeddingEvent[]) => {
    const validDates = updatedEvents
      .map((ev) => ev.date)
      .filter((d): d is string => Boolean(d && d.trim() !== '' && d !== 'TBD' && /^\d{4}-\d{2}-\d{2}$/.test(d)))
      .sort();

    if (validDates.length > 0) {
      updateWeddingProfile({
        startDate: validDates[0],
        endDate: validDates[validDates.length - 1],
      });
    }
  };

  const rescheduleEventDate = (eventId: string, newDate: string) => {
    setEvents((prev) => {
      const next = prev.map((ev) => (ev.id === eventId ? { ...ev, date: newDate } : ev));
      syncWeddingDateSpan(next);
      return next;
    });
  };

  const setOfficialVenue = (venueId: string) => {
    const targetVenue = venues.find((v) => v.id === venueId);
    if (!targetVenue) return;

    const fullAddress = [targetVenue.address, targetVenue.city, targetVenue.state, targetVenue.zipCode]
      .filter(Boolean)
      .join(', ');

    // 1. Mark only this venue as selected official
    setVenues((prev) =>
      prev.map((v) =>
        v.id === venueId
          ? { ...v, isSelectedOfficialVenue: true, tourStatus: 'selected' }
          : { ...v, isSelectedOfficialVenue: false }
      )
    );

    // 2. Update Wedding Profile
    updateWeddingProfile({
      venueName: targetVenue.name,
      city: `${targetVenue.city}, ${targetVenue.state}`,
    });

    // 3. Also sync Wedding Ceremony & Reception events to this venue automatically
    setEvents((prev) =>
      prev.map((ev) => {
        if (
          ev.type === 'pheras' ||
          ev.type === 'baraat' ||
          ev.type === 'vidaai' ||
          ev.type === 'reception'
        ) {
          return {
            ...ev,
            venueName: targetVenue.name,
            venueAddress: fullAddress || ev.venueAddress,
            hotelBlockName: targetVenue.nearestHotel?.hotelName || ev.hotelBlockName,
          };
        }
        return ev;
      })
    );

    // 4. Sync or create Budget item for Venue & Catering
    if (targetVenue.pricing.estimatedTotalCost > 0) {
      const existingVenueBudgetItem = budgetItems.find((b) => b.category === 'Venue & Catering');
      if (existingVenueBudgetItem) {
        updateBudgetItem(existingVenueBudgetItem.id, {
          title: `${targetVenue.name} — Hall Rental, F&B Minimum & Catering`,
          estimatedCost: targetVenue.pricing.estimatedTotalCost,
          actualCost: targetVenue.pricing.estimatedTotalCost,
        });
      } else {
        addBudgetItem({
          title: `${targetVenue.name} — Hall Rental, F&B Minimum & Catering`,
          category: 'Venue & Catering',
          estimatedCost: targetVenue.pricing.estimatedTotalCost,
          actualCost: targetVenue.pricing.estimatedTotalCost,
          paidAmount: 0,
          dueDate: '2026-10-15',
          paidBy: 'split_50_50',
          status: 'pending',
        });
      }
    }
  };

  const applyVenueSelection = (params: {
    venueId?: string;
    curatedVenue?: VenueOption;
    customVenue?: { name: string; address?: string; city?: string; state?: string };
    eventIds: string[];
    eventDate?: string;
    isPrimaryWeddingVenue?: boolean;
  }) => {
    const {
      venueId,
      curatedVenue,
      customVenue,
      eventIds,
      eventDate,
      isPrimaryWeddingVenue = true,
    } = params;

    let venueName = '';
    let venueAddress = '';
    let venueCity = '';
    let hotelBlockName = '';
    let estimatedTotalCost = 0;

    if (venueId) {
      const existing = venues.find((v) => v.id === venueId);
      if (existing) {
        venueName = existing.name;
        venueAddress = [existing.address, existing.city, existing.state, existing.zipCode].filter(Boolean).join(', ');
        venueCity = [existing.city, existing.state].filter(Boolean).join(', ');
        hotelBlockName = existing.nearestHotel?.hotelName || '';
        estimatedTotalCost = existing.pricing?.estimatedTotalCost || 0;

        if (isPrimaryWeddingVenue) {
          setVenues((prev) =>
            prev.map((v) =>
              v.id === venueId
                ? { ...v, isSelectedOfficialVenue: true, tourStatus: 'selected' }
                : { ...v, isSelectedOfficialVenue: false }
            )
          );
        }
      }
    } else if (curatedVenue) {
      venueName = curatedVenue.name;
      venueAddress = [curatedVenue.address, curatedVenue.city, curatedVenue.state, curatedVenue.zipCode]
        .filter(Boolean)
        .join(', ');
      venueCity = [curatedVenue.city, curatedVenue.state].filter(Boolean).join(', ');
      hotelBlockName = curatedVenue.nearestHotel?.hotelName || '';
      estimatedTotalCost = curatedVenue.pricing?.estimatedTotalCost || 0;

      if (isPrimaryWeddingVenue) {
        setVenues((prev) => {
          const alreadyExists = prev.find(
            (v) => v.id === curatedVenue.id || v.name.toLowerCase() === curatedVenue.name.toLowerCase()
          );
          if (alreadyExists) {
            return prev.map((v) =>
              v.id === alreadyExists.id
                ? { ...v, isSelectedOfficialVenue: true, tourStatus: 'selected' }
                : { ...v, isSelectedOfficialVenue: false }
            );
          }
          const newEntry: VenueOption = {
            ...curatedVenue,
            id: `v-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            weddingId: wedding?.id || 'w-user-1',
            tourStatus: 'selected',
            isSelectedOfficialVenue: true,
          };
          return [...prev.map((v) => ({ ...v, isSelectedOfficialVenue: false })), newEntry];
        });
      }
    } else if (customVenue && customVenue.name.trim()) {
      venueName = customVenue.name.trim();
      venueAddress = [customVenue.address, customVenue.city, customVenue.state].filter(Boolean).join(', ');
      venueCity = [customVenue.city, customVenue.state].filter(Boolean).join(', ');
    }

    if (!venueName) return;

    // 1. Update Wedding Profile if primary
    if (isPrimaryWeddingVenue) {
      updateWeddingProfile({
        venueName,
        ...(venueCity ? { city: venueCity } : {}),
      });
    }

    // 2. Update selected events with venue & optional date
    setEvents((prev) => {
      const next = prev.map((ev) => {
        if (!eventIds.includes(ev.id)) return ev;
        return {
          ...ev,
          venueName,
          ...(venueAddress ? { venueAddress } : {}),
          ...(hotelBlockName ? { hotelBlockName } : {}),
          ...(eventDate ? { date: eventDate } : {}),
        };
      });
      if (eventDate) {
        syncWeddingDateSpan(next);
      }
      return next;
    });

    // 3. Sync Venue & Catering budget item if primary & pricing available
    if (isPrimaryWeddingVenue && estimatedTotalCost > 0) {
      const existingVenueBudgetItem = budgetItems.find((b) => b.category === 'Venue & Catering');
      if (existingVenueBudgetItem) {
        updateBudgetItem(existingVenueBudgetItem.id, {
          title: `${venueName} — Hall Rental, F&B Minimum & Catering`,
          estimatedCost: estimatedTotalCost,
          actualCost: estimatedTotalCost,
        });
      } else {
        addBudgetItem({
          title: `${venueName} — Hall Rental, F&B Minimum & Catering`,
          category: 'Venue & Catering',
          estimatedCost: estimatedTotalCost,
          actualCost: estimatedTotalCost,
          paidAmount: 0,
          dueDate: eventDate || '2026-10-15',
          paidBy: 'split_50_50',
          status: 'pending',
        });
      }
    }
  };

  const saveContractAndSchedule = (params: {
    targetType: 'venue' | 'budget' | 'vendor';
    targetId: string;
    title: string;
    totalCost: number;
    contractNotes?: string;
    paymentSchedule: PaymentMilestone[];
  }) => {
    const { targetType, targetId, title, totalCost, contractNotes, paymentSchedule } = params;
    const cleanTotal = Math.max(0, Number(totalCost) || 0);

    // Derive paid total, installments list, and next unpaid due date from milestones
    const paidMilestones = paymentSchedule.filter((m) => m.status === 'paid');
    const paidTotal = paidMilestones.reduce((sum, m) => sum + (Number(m.amount) || 0), 0);
    const derivedInstallments: PaymentInstallment[] = paidMilestones.map((m) => ({
      id: `inst-${m.id}`,
      amount: Number(m.amount) || 0,
      date: m.paidDate || m.dueDate || new Date().toISOString().split('T')[0],
      paidBy: m.paidBy || 'split_50_50',
      paymentMethod: m.paymentMethod || 'Bank Wire / ACH',
      referenceNote: m.label,
    }));

    const nextUnpaid = paymentSchedule
      .filter((m) => m.status !== 'paid' && m.dueDate)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];

    const computedStatus: BudgetItem['status'] =
      cleanTotal > 0 && paidTotal >= cleanTotal
        ? 'paid'
        : paidTotal > 0
        ? 'partial'
        : 'pending';

    if (targetType === 'venue') {
      // 1. Update venue record
      setVenues((prev) =>
        prev.map((v) =>
          v.id === targetId
            ? {
                ...v,
                contractAgreedAmount: cleanTotal,
                contractNotes: contractNotes ?? v.contractNotes,
                paymentSchedule,
                installments: derivedInstallments,
                pricing: {
                  ...v.pricing,
                  estimatedTotalCost: cleanTotal,
                },
              }
            : v
        )
      );

      // 2. Sync Venue & Catering budget line item
      setBudgetItems((prev) => {
        const existing = prev.find((b) => b.category === 'Venue & Catering');
        if (existing) {
          return prev.map((b) =>
            b.id === existing.id
              ? {
                  ...b,
                  title: `${title} — Contract & Catering`,
                  estimatedCost: cleanTotal,
                  actualCost: cleanTotal,
                  paidAmount: paidTotal,
                  dueDate: nextUnpaid?.dueDate || b.dueDate,
                  status: computedStatus,
                  notes: contractNotes ?? b.notes,
                  installments: derivedInstallments,
                  paymentSchedule,
                }
              : b
          );
        }
        return [
          ...prev,
          {
            id: `b-${Date.now()}`,
            weddingId: wedding?.id || 'w-current',
            title: `${title} — Contract & Catering`,
            category: 'Venue & Catering',
            estimatedCost: cleanTotal,
            actualCost: cleanTotal,
            paidAmount: paidTotal,
            dueDate: nextUnpaid?.dueDate || wedding?.startDate || '2026-10-15',
            paidBy: 'split_50_50',
            status: computedStatus,
            notes: contractNotes,
            installments: derivedInstallments,
            paymentSchedule,
          },
        ];
      });
    } else if (targetType === 'budget') {
      setBudgetItems((prev) =>
        prev.map((b) =>
          b.id === targetId
            ? {
                ...b,
                estimatedCost: cleanTotal,
                actualCost: cleanTotal,
                paidAmount: paidTotal,
                dueDate: nextUnpaid?.dueDate || b.dueDate,
                status: computedStatus,
                notes: contractNotes ?? b.notes,
                installments: derivedInstallments,
                paymentSchedule,
              }
            : b
        )
      );
    } else if (targetType === 'vendor') {
      const targetVendor = vendors.find((v) => v.id === targetId);
      setVendors((prev) =>
        prev.map((v) =>
          v.id === targetId
            ? {
                ...v,
                agreedAmount: cleanTotal,
                depositPaid: paidTotal,
                status: v.status === 'shortlisted' ? 'confirmed' : v.status,
                notes: contractNotes ?? v.notes,
                installments: derivedInstallments,
                paymentSchedule,
              }
            : v
        )
      );

      setBudgetItems((prev) => {
        const hasLinked = prev.some((b) => b.vendorId === targetId);
        if (hasLinked) {
          return prev.map((b) =>
            b.vendorId === targetId
              ? {
                  ...b,
                  estimatedCost: cleanTotal,
                  actualCost: cleanTotal,
                  paidAmount: paidTotal,
                  dueDate: nextUnpaid?.dueDate || b.dueDate,
                  status: computedStatus,
                  installments: derivedInstallments,
                  paymentSchedule,
                }
              : b
          );
        }
        const syntheticVendor: Vendor = targetVendor
          ? {
              ...targetVendor,
              agreedAmount: cleanTotal,
              depositPaid: paidTotal,
              status: targetVendor.status === 'shortlisted' ? 'confirmed' : targetVendor.status,
              notes: contractNotes ?? targetVendor.notes,
              installments: derivedInstallments,
              paymentSchedule,
            }
          : {
              id: targetId,
              weddingId: wedding?.id || 'w-current',
              name: title,
              category: 'Wedding Planner & Coordinator',
              contactPerson: '',
              phone: '',
              agreedAmount: cleanTotal,
              depositPaid: paidTotal,
              status: 'confirmed',
              notes: contractNotes || '',
              deliverables: [],
              installments: derivedInstallments,
              paymentSchedule,
            };
        return syncVendorIntoBudgetItems(
          syntheticVendor,
          prev,
          wedding?.id || 'w-current',
          nextUnpaid?.dueDate || wedding?.startDate || new Date().toISOString().split('T')[0]
        );
      });
    }
  };

  const saveTourPlan = (plan: SiteTourDayPlan) => {
    setTourPlan(plan);
  };

  const clearTourPlan = () => {
    setTourPlan(null);
  };

  const setOfficialSangeetVenue = (targetVenue: SangeetVenueOption | null) => {
    setOfficialSangeetVenueState(targetVenue);
    if (!targetVenue) return;

    // 1. Sync with Sangeet / Pre-Wedding Event in itinerary
    const existingSangeetEvent = events.find(
      (e) =>
        e.name.toLowerCase().includes('sangeet') ||
        e.name.toLowerCase().includes('garba') ||
        e.name.toLowerCase().includes('mehndi')
    );

    if (existingSangeetEvent) {
      updateEvent(existingSangeetEvent.id, {
        venueName: targetVenue.name,
        venueAddress: `${targetVenue.address}, ${targetVenue.city}, ${targetVenue.state} ${targetVenue.zipCode}`,
        description: `Pre-wedding dance celebration, performances & live chaat at ${targetVenue.name}.`,
      });
    } else {
      addEvent({
        name: 'Sangeet & Garba Night',
        type: 'sangeet',
        date: wedding?.startDate || '2026-10-23',
        startTime: '18:30',
        endTime: '23:30',
        venueName: targetVenue.name,
        venueAddress: `${targetVenue.address}, ${targetVenue.city}, ${targetVenue.state} ${targetVenue.zipCode}`,
        dressCode: 'Indo-Western or Vibrant Lehengas & Kurtas',
        colorTheme: 'Jewel tones, Fuchsia & Royal Blue',
        bannerGradient: 'from-amber-500 via-rose-500 to-purple-600',
        description: `High-energy Sangeet, dance performances, live chaat & bhangra dhol celebration at ${targetVenue.name}.`,
        coordinatorName: 'Family Sangeet Lead',
        coordinatorPhone: targetVenue.contactPhone || '',
        checklist: [],
      });
    }

    // 2. Sync with Budget: update or add Sangeet Venue & Catering line item
    const existingSangeetBudget = budgetItems.find((b) =>
      b.title.toLowerCase().includes('sangeet')
    );

    if (existingSangeetBudget) {
      updateBudgetItem(existingSangeetBudget.id, {
        title: `${targetVenue.name} — Sangeet Hall Rental & Catering`,
        estimatedCost: targetVenue.estimatedTotalCost,
        actualCost: targetVenue.estimatedTotalCost,
      });
    } else {
      addBudgetItem({
        title: `${targetVenue.name} — Sangeet Hall Rental & Catering`,
        category: 'Venue & Catering',
        estimatedCost: targetVenue.estimatedTotalCost,
        actualCost: targetVenue.estimatedTotalCost,
        paidAmount: 0,
        dueDate: '2026-10-10',
        paidBy: 'split_50_50',
        status: 'pending',
      });
    }
  };

  const resetToDefaultData = () => {
    allowEmptySyncRef.current = true;
    setWedding(null);
    setEvents(initialEvents);
    setGuests(initialGuests);
    setBudgetItems(initialBudgetItems);
    setVendors(initialVendors);
    setShagunRecords(initialShagunRecords);
    setRooms(initialRooms);
    setVenues(initialVenues);
    setTourPlan(initialTourPlan);
    setOfficialSangeetVenueState(null);
    localStorage.clear();
  };

  const loadSampleTemplate = () => {
    setWedding(sampleUsaWeddingTemplate.wedding);
    setEvents(sampleUsaWeddingTemplate.events);
    setGuests(sampleUsaWeddingTemplate.guests);
    setBudgetItems(sampleUsaWeddingTemplate.budgetItems);
    setVendors(sampleUsaWeddingTemplate.vendors);
    setShagunRecords(sampleUsaWeddingTemplate.shagunRecords);
    setRooms(sampleUsaWeddingTemplate.rooms);
    setVenues(sampleUsaWeddingTemplate.venues);
    setTourPlan(sampleUsaWeddingTemplate.tourPlan || null);
  };

  const importFullWeddingData = (data: {
    wedding?: Partial<WeddingProfile>;
    events?: WeddingEvent[];
    budgetItems?: BudgetItem[];
    guests?: Guest[];
    vendors?: Vendor[];
    shagunRecords?: ShagunRecord[];
    rooms?: RoomAllocation[];
    venues?: VenueOption[];
    tourPlan?: SiteTourDayPlan;
  }) => {
    if (data.wedding) {
      setWedding((prev) => {
        const merged: WeddingProfile = {
          id: prev?.id || 'w-user-1',
          ownerId: prev?.ownerId || 'owner-1',
          brideName: data.wedding?.brideName || prev?.brideName || 'Bride',
          groomName: data.wedding?.groomName || prev?.groomName || 'Groom',
          slug: data.wedding?.slug || prev?.slug || 'our-wedding',
          tradition: data.wedding?.tradition || prev?.tradition || 'traditional_desi',
          startDate: data.wedding?.startDate !== undefined ? data.wedding.startDate : prev?.startDate || '',
          endDate: data.wedding?.endDate !== undefined ? data.wedding.endDate : prev?.endDate || '',
          city: data.wedding?.city || prev?.city || '',
          venueName: data.wedding?.venueName || prev?.venueName || '',
          currency: 'USD',
          targetBudget: data.wedding?.targetBudget || prev?.targetBudget || 150000,
          story: data.wedding?.story || prev?.story || '',
          hashtag: data.wedding?.hashtag || prev?.hashtag || '',
          isConfigured: true,
          horoscope: data.wedding?.horoscope || prev?.horoscope,
        };
        return merged;
      });
    }

    if (data.events && data.events.length > 0) {
      setEvents(data.events);
    }
    if (data.budgetItems && data.budgetItems.length > 0) {
      setBudgetItems(data.budgetItems);
    }
    if (data.guests && data.guests.length > 0) {
      setGuests(data.guests);
    }
    if (data.vendors && data.vendors.length > 0) {
      setVendors(data.vendors);
    }
    if (data.shagunRecords && data.shagunRecords.length > 0) {
      setShagunRecords(data.shagunRecords);
    }
    if (data.rooms && data.rooms.length > 0) {
      setRooms(data.rooms);
    }
    if (data.venues && data.venues.length > 0) {
      setVenues(data.venues);
    }
    if (data.tourPlan) {
      setTourPlan(data.tourPlan);
    }
  };

  const updateScenarioSelection = useCallback(
    (patch: { selectedVenueId?: string | null; includedVendorIds?: string[] | null }) => {
      setScenarioSelection((prev) => {
        const next = { ...prev, ...patch };
        try {
          if (patch.selectedVenueId !== undefined) {
            localStorage.setItem(
              'shaadi_scenario_selected_venue_id',
              patch.selectedVenueId || '__NONE__'
            );
          }
          if (patch.includedVendorIds !== undefined && patch.includedVendorIds !== null) {
            localStorage.setItem(
              'shaadi_scenario_included_vendors',
              JSON.stringify(patch.includedVendorIds)
            );
          }
        } catch {}
        return next;
      });
    },
    []
  );

  const addCollaborator = useCallback(
    async (
      rawEmail: string,
      role: 'editor' | 'viewer',
      name?: string
    ): Promise<{ success: boolean; error?: string }> => {
      const email = rawEmail.trim().toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { success: false, error: 'Please enter a valid email address.' };
      }
      if (userRole !== 'owner') {
        return { success: false, error: 'Only the main wedding account owner can add collaborators.' };
      }
      const myEmail = (user?.email || '').toLowerCase().trim();
      if (myEmail && email === myEmail) {
        return { success: false, error: 'You are already the owner of this wedding plan.' };
      }
      if (collaborators.some((c) => c.email.toLowerCase() === email)) {
        return { success: false, error: 'This email is already on your collaborators list.' };
      }

      const newCollab: WeddingCollaborator = {
        email,
        name: name?.trim() || undefined,
        role,
        addedAt: new Date().toISOString(),
        addedByEmail: user?.email || undefined,
      };
      const updatedList = [...collaborators, newCollab];
      setCollaborators(updatedList);

      // Immediately persist to Firestore shared wedding doc so invite link works right away
      if (isFirebaseConfigured && db && user) {
        const targetId = activeWeddingDocId || wedding?.id;
        if (targetId) {
          try {
            await setDoc(
              doc(db, 'weddings', targetId),
              {
                collaborators: updatedList,
                collaboratorEmails: updatedList.map((c) => c.email.toLowerCase()),
                ownerUid: ownerUid || user.uid,
                ownerEmail: ownerEmail || myEmail,
                updatedAt: new Date().toISOString(),
              },
              { merge: true }
            );
          } catch (err: any) {
            console.warn('Failed to save collaborator to Firestore:', err);
            return { success: false, error: err?.message || 'Could not save to cloud.' };
          }
        }
      }

      return { success: true };
    },
    [collaborators, userRole, user, activeWeddingDocId, wedding?.id, ownerUid, ownerEmail]
  );

  const updateCollaboratorRole = useCallback(
    async (rawEmail: string, role: 'editor' | 'viewer') => {
      if (userRole !== 'owner') return;
      const email = rawEmail.trim().toLowerCase();
      const updatedList = collaborators.map((c) =>
        c.email.toLowerCase() === email ? { ...c, role } : c
      );
      setCollaborators(updatedList);

      if (isFirebaseConfigured && db && user) {
        const targetId = activeWeddingDocId || wedding?.id;
        if (targetId) {
          await setDoc(
            doc(db, 'weddings', targetId),
            {
              collaborators: updatedList,
              collaboratorEmails: updatedList.map((c) => c.email.toLowerCase()),
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          ).catch(() => {});
        }
      }
    },
    [collaborators, userRole, user, activeWeddingDocId, wedding?.id]
  );

  const removeCollaborator = useCallback(
    async (rawEmail: string) => {
      if (userRole !== 'owner') return;
      const email = rawEmail.trim().toLowerCase();
      const updatedList = collaborators.filter((c) => c.email.toLowerCase() !== email);
      setCollaborators(updatedList);

      if (isFirebaseConfigured && db && user) {
        const targetId = activeWeddingDocId || wedding?.id;
        if (targetId) {
          await setDoc(
            doc(db, 'weddings', targetId),
            {
              collaborators: updatedList,
              collaboratorEmails: updatedList.map((c) => c.email.toLowerCase()),
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          ).catch(() => {});
        }
      }
    },
    [collaborators, userRole, user, activeWeddingDocId, wedding?.id]
  );

  const dismissJoinBanner = useCallback(() => {
    setJoinAccessStatus('idle');
    setPendingJoinWeddingId(null);
    try {
      sessionStorage.removeItem('vivaah_pending_join_wedding_id');
      if (typeof window !== 'undefined' && window.location.search.includes('join=')) {
        const url = new URL(window.location.href);
        url.searchParams.delete('join');
        window.history.replaceState({}, '', url.toString());
      }
    } catch {}
  }, []);

  return (
    <WeddingContext.Provider
      value={{
        wedding,
        events,
        guests,
        budgetItems,
        vendors,
        shagunRecords,
        contracts,
        dayOfStudio,
        outfits,
        rooms,
        venues,
        tourPlan,
        officialSangeetVenue,
        scenarioSelection,
        updateScenarioSelection,
        isDemoMode: !isFirebaseConfigured,
        isCloudSynced,
        isSyncing,
        lastSyncedAt,
        cloudSyncError,
        forceCloudSync,
        collaborators,
        userRole,
        isReadOnly: userRole === 'viewer',
        ownerEmail,
        activeWeddingDocId: activeWeddingDocId || wedding?.id || null,
        joinAccessStatus,
        pendingJoinWeddingId,
        addCollaborator,
        updateCollaboratorRole,
        removeCollaborator,
        dismissJoinBanner,
        createWeddingProfile,
        updateWeddingProfile,
        initializeGuidedWedding,
        addEvent,
        updateEvent,
        deleteEvent,
        addChecklistItem,
        toggleChecklistItem,
        toggleChecklistSubItem,
        deleteChecklistItem,
        addGuest,
        bulkAddGuests,
        updateGuest,
        deleteGuest,
        updateGuestRsvp,
        customGuestGroups,
        addCustomGuestGroup,
        deleteCustomGuestGroup,
        seatingPlan,
        saveSeatingPlan,
        addBudgetItem,
        updateBudgetItem,
        deleteBudgetItem,
        addPaymentInstallment,
        updatePaymentInstallment,
        deletePaymentInstallment,
        addVendor,
        updateVendor,
        deleteVendor,
        uploadContract,
        updateContract,
        deleteContract,
        updateDayOfStudio,
        addOutfit,
        updateOutfit,
        deleteOutfit,
        addShagunRecord,
        updateShagunRecord,
        deleteShagunRecord,
        toggleShagunThankYou,
        addRoom,
        updateRoom,
        deleteRoom,
        assignGuestToRoom,
        removeGuestFromRoom,
        addVenue,
        updateVenue,
        deleteVenue,
        setOfficialVenue,
        applyVenueSelection,
        rescheduleEventDate,
        saveContractAndSchedule,
        setOfficialSangeetVenue,
        saveTourPlan,
        clearTourPlan,
        resetToDefaultData,
        loadSampleTemplate,
        importFullWeddingData,
      }}
    >
      {children}
    </WeddingContext.Provider>
  );
};

export const useWedding = () => {
  const context = useContext(WeddingContext);
  if (!context) {
    throw new Error('useWedding must be used within a WeddingProvider');
  }
  return context;
};
