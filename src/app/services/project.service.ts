import { Injectable, inject, signal, computed, effect } from '@angular/core';
import { SettingsService } from './settings.service';
import { PricingService } from './pricing.service';
import {
  Project, ProjectTier, Room, RoomItem, FalseCeilingScope, WoodworkScope,
  AccessoryScope, PaymentMilestone
} from '../models';
import {
  createDemoQuotation, createEmptyFalseCeilingScope, createEmptyAccessoryScope,
  createEmptyWoodworkExtras, STANDARD_PAYMENT_SCHEDULE
} from '../data/rateCard';

const STORAGE_KEY = 'iq_projects_v1';

const DEFAULT_ROOM_NAMES = [
  'Hall / Living Room',
  'Kitchen',
  'Dining',
  'Pooja',
  'Master Bedroom',
  'Children Bedroom',
  'Guest Bedroom',
  'Vanity & Shoe Rack'
];

function genId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

@Injectable({ providedIn: 'root' })
export class ProjectService {
  private settingsService = inject(SettingsService);
  private pricingService = inject(PricingService);
  private _projects = signal<Project[]>([]);

  readonly projects = this._projects.asReadonly();

  readonly projectCount = computed(() => this._projects().length);

  constructor() {
    this._loadFromStorage();
    // effect is registered after _loadFromStorage() so it captures the already-loaded state
    effect(() => {
      const data = this._projects();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }, { allowSignalWrites: true });
  }

  createProject(
    name: string,
    tier: ProjectTier = 'Standard',
    options?: {
      propertyType?: string;
      carpetArea?: number;
      roomNames?: string[];
      scopes?: { woodwork?: boolean; falseCeiling?: boolean; accessories?: boolean };
    }
  ): Project {
    const roomList = options?.roomNames && options.roomNames.length > 0
      ? options.roomNames
      : DEFAULT_ROOM_NAMES;

    const includeWoodwork = options?.scopes?.woodwork ?? true;
    const includeFalseCeiling = options?.scopes?.falseCeiling ?? false;
    const includeAccessories = options?.scopes?.accessories ?? false;

    const rooms: Room[] = roomList.map(roomName => ({
      id: genId(),
      name: roomName,
      selectedItems: [],
    }));

    const count = this._projects().length + 1;
    const num = String(count).padStart(2, '0');
    const quotationNumber = `LA/QTA/2026/${num}-R1`;

    const today = new Date();
    const validUntilDate = new Date();
    validUntilDate.setDate(today.getDate() + 30);
    const validUntil = validUntilDate.toISOString().split('T')[0];

    // False ceiling, accessories, and woodwork extras start empty / ₹0 by default on new projects
    const falseCeilingScope = createEmptyFalseCeilingScope(includeFalseCeiling ? roomList : [], tier);
    const accessoryScope = createEmptyAccessoryScope();
    const wwExtras = createEmptyWoodworkExtras(tier);
    const wwExtrasTotal = 0;

    const woodworkScope: WoodworkScope = {
      rooms: roomList.map((rn, idx) => ({
        id: `ww-rm-${idx}`,
        name: rn,
        subtotalStandard: 0,
        subtotalDiscounted: 0,
        groups: []
      })),
      extras: wwExtras,
      discountPercent: this.settingsService.settings().defaultDiscountPercent ?? 25,
      gstPercent: 18,
      subtotalStandard: 0,
      subtotalDiscounted: 0,
      extrasTotal: wwExtrasTotal,
      totalStandard: wwExtrasTotal,
      totalDiscounted: wwExtrasTotal,
      gstStandard: wwExtrasTotal * 0.18,
      gstDiscounted: wwExtrasTotal * 0.18,
      grandTotalStandard: Math.round(wwExtrasTotal * 1.18),
      grandTotalDiscounted: Math.round(wwExtrasTotal * 1.18),
      savingsTotal: 0,
    };

    const defaultPaymentSchedule = this.settingsService.settings().defaultPaymentSchedule;
    const paymentSchedule: PaymentMilestone[] = (defaultPaymentSchedule?.length
      ? defaultPaymentSchedule
      : STANDARD_PAYMENT_SCHEDULE
    ).map(milestone => ({
      ...milestone,
      id: genId(),
      amount: 0,
    }));

    const project: Project = {
      id: genId(),
      name,
      tier,
      rooms,
      status: 'Draft',
      createdAt: new Date().toISOString(),
      quotationNumber,
      validUntil,
      versionSuffix: '-R1',
      propertyType: options?.propertyType || '3 BHK Apartment',
      carpetArea: options?.carpetArea || 1500,
      activeScope: 'MODULAR',
      scopes: {
        falseCeiling: includeFalseCeiling,
        woodwork: includeWoodwork,
        accessories: includeAccessories,
      },
      falseCeilingScope,
      woodworkScope,
      accessoryScope,
      paymentSchedule,
    };

    this._projects.update(list => [project, ...list]);
    return project;
  }

  loadDemoProject(): Project {
    const demo = createDemoQuotation();
    const existingIndex = this._projects().findIndex(p => p.id === demo.id);
    if (existingIndex >= 0) {
      this._projects.update(list => list.map(p => p.id === demo.id ? demo : p));
    } else {
      this._projects.update(list => [demo, ...list]);
    }
    return demo;
  }

  duplicateProject(projectId: string): Project | undefined {
    const original = this.getProject(projectId);
    if (!original) return undefined;

    const copy: Project = JSON.parse(JSON.stringify(original));
    copy.id = genId();
    copy.name = `${original.name} (Copy / Option 2)`;
    copy.createdAt = new Date().toISOString();
    copy.status = 'Draft';
    copy.versionSuffix = '-R2';
    copy.quotationNumber = `${original.quotationNumber?.split('-')[0] || 'LA/QTA/2026/01'}-R2`;

    this._projects.update(list => [copy, ...list]);
    return copy;
  }

  getProject(id: string): Project | undefined {
    return this._projects().find(p => p.id === id);
  }

  updateProject(id: string, updates: Partial<Project>): void {
    this._projects.update(list =>
      list.map(p => p.id === id ? { ...p, ...updates } : p)
    );
  }

  deleteProject(id: string): void {
    this._projects.update(list => list.filter(p => p.id !== id));
  }

  addRoom(projectId: string, roomName: string): Room {
    const room: Room = {
      id: genId(),
      name: roomName,
      selectedItems: [],
    };
    const project = this.getProject(projectId);
    if (project) {
      this.updateProject(projectId, { rooms: [...project.rooms, room] });
    }
    return room;
  }

  updateRoom(projectId: string, roomId: string, updates: Partial<Room>): void {
    const project = this.getProject(projectId);
    if (!project) return;
    const rooms = project.rooms.map(r =>
      r.id === roomId ? { ...r, ...updates } : r
    );
    this.updateProject(projectId, { rooms });
  }

  deleteRoom(projectId: string, roomId: string): void {
    const project = this.getProject(projectId);
    if (!project) return;
    this.updateProject(projectId, {
      rooms: project.rooms.filter(r => r.id !== roomId),
    });
  }

  toggleItem(projectId: string, roomId: string, item: RoomItem): void {
    const project = this.getProject(projectId);
    if (!project) return;
    const rooms = project.rooms.map(room => {
      if (room.id !== roomId) return room;
      const exists = room.selectedItems.some(
        i => i.productId === item.productId
      );
      const selectedItems = exists
        ? room.selectedItems.filter(i => i.productId !== item.productId)
        : [...room.selectedItems, item];
      return { ...room, selectedItems };
    });
    this.updateProject(projectId, { rooms });
  }

  removeItem(projectId: string, roomId: string, productId: string): void {
    const project = this.getProject(projectId);
    if (!project) return;
    const rooms = project.rooms.map(room => {
      if (room.id !== roomId) return room;
      const selectedItems = room.selectedItems.filter(i => i.productId !== productId);
      return { ...room, selectedItems };
    });
    this.updateProject(projectId, { rooms });
  }

  applyGlobalDiscountToAllProjects(discountPct: number): void {
    const safePct = Math.max(0, Math.min(100, Number.isFinite(Number(discountPct)) ? Number(discountPct) : 25));
    this._projects.update(list =>
      list.map(project => this._applyDiscountToProject(project, safePct, true))
    );
  }

  private _applyDiscountToProject(project: Project, discountPct: number, forceRecalc = false): Project {
    const ww = project.woodworkScope;
    if (!ww) return project;
    const hasGroupOverrides = ww.rooms.some(rm => rm.groups.some(g => g.discountPercent !== undefined));
    const scopeDiffers = (ww.discountPercent ?? 25) !== discountPct;
    if (!forceRecalc && !hasGroupOverrides && !scopeDiffers) {
      return project;
    }

    const updatedRooms = ww.rooms.map(rm => ({
      ...rm,
      groups: rm.groups.map(grp => ({
        ...grp,
        discountPercent: undefined,
        items: grp.items.map(item => {
          const netRate = Math.round(((item.baseRate || 0) * (1 - discountPct / 100)) / 10) * 10;
          return {
            ...item,
            netRate,
            rateOverride: undefined,
            discountedPrice: item.area * netRate,
          };
        }),
      })),
    }));

    const accTotal = project.scopes?.accessories ? (project.accessoryScope?.total || 0) : 0;
    const recalculated = this.pricingService.calcWoodworkScope(
      { ...ww, discountPercent: discountPct, rooms: updatedRooms },
      accTotal
    );
    return { ...project, woodworkScope: recalculated };
  }

  private _loadFromStorage(): void {
    const settingPct = this.settingsService.settings().defaultDiscountPercent ?? 25;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        // Auto-seed demo quotation on initial start
        const demo = this._applyDiscountToProject(createDemoQuotation(), settingPct);
        this._projects.set([demo]);
        return;
      }
      const data: Project[] = JSON.parse(raw);
      if (Array.isArray(data) && data.length > 0) {
        // Ensure demo quotation is always available or present
        const hasDemo = data.some(p => p.id === 'demo-la-italiya-01');
        const list = hasDemo ? data : [createDemoQuotation(), ...data];
        this._projects.set(list.map(p => this._applyDiscountToProject(p, settingPct)));
      } else {
        const demo = this._applyDiscountToProject(createDemoQuotation(), settingPct);
        this._projects.set([demo]);
      }
    } catch {
      const demo = this._applyDiscountToProject(createDemoQuotation(), settingPct);
      this._projects.set([demo]);
    }
  }
}
