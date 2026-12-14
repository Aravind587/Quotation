import { Injectable, inject, signal, computed, effect } from '@angular/core';
import { SettingsService } from './settings.service';
import { PricingService } from './pricing.service';
import {
  Project, ProjectTier, Room, RoomItem, FalseCeilingScope, WoodworkScope,
  AccessoryScope, PaymentMilestone
} from '../models';
import {
  createDemoQuotation, createEmptyFalseCeilingScope, createEmptyAccessoryScope,
  createEmptyAppliancesScope, createEmptyOthersScope, createEmptyWoodworkScope,
  createEmptyWoodworkExtras, STANDARD_PAYMENT_SCHEDULE, DEFAULT_FALSE_CEILING_ROOMS,
  DEFAULT_CATALOG_BRAND_MODELS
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
      scopes?: {
        woodwork?: boolean;
        manualWorks?: boolean;
        falseCeiling?: boolean;
        accessories?: boolean;
        appliances?: boolean;
        others?: boolean;
      };
    }
  ): Project {
    const roomList = options?.roomNames && options.roomNames.length > 0
      ? options.roomNames
      : DEFAULT_ROOM_NAMES;

    const includeWoodwork = options?.scopes?.woodwork ?? true;
    const includeManualWorks = options?.scopes?.manualWorks ?? true;
    const includeFalseCeiling = options?.scopes?.falseCeiling ?? true;
    const includeAccessories = options?.scopes?.accessories ?? false;
    const includeAppliances = options?.scopes?.appliances ?? false;
    const includeOthers = options?.scopes?.others ?? false;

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

    // False ceiling starts with default rooms at 0 length/width; accessories, appliances, others, and extras start at ₹0
    const falseCeilingScope = createEmptyFalseCeilingScope(
      includeFalseCeiling ? DEFAULT_FALSE_CEILING_ROOMS : [],
      tier
    );
    const manualWorksScope = createEmptyWoodworkScope(roomList, tier, 'mw-rm');
    const accessoryScope = createEmptyAccessoryScope();
    const appliancesScope = createEmptyAppliancesScope();
    const othersScope = createEmptyOthersScope();
    const woodworkScope = createEmptyWoodworkScope(roomList, tier, 'ww-rm');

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
      activeScope: 'FALSE_CEILING',
      scopes: {
        falseCeiling: includeFalseCeiling,
        manualWorks: includeManualWorks,
        woodwork: includeWoodwork,
        accessories: includeAccessories,
        appliances: includeAppliances,
        others: includeOthers,
      },
      falseCeilingScope,
      manualWorksScope,
      woodworkScope,
      accessoryScope,
      appliancesScope,
      othersScope,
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

  private migrateWorkScopeDiscounts(
    scope: WoodworkScope,
    project: Project,
    accTotal: number,
    includeAccessories: boolean,
    defaultGroupDiscount = 0
  ): WoodworkScope | null {
    const hasUnmigratedGroups = scope.rooms.some(rm => rm.groups.some(g => g.discountPercent === undefined));
    const addonsMigration = scope.extras?.addonLines
      ? this.pricingService.migrateWoodworkAddonLines(scope.extras.addonLines)
      : null;
    if (!hasUnmigratedGroups && !addonsMigration?.changed) return null;

    const updatedRooms = scope.rooms.map(rm => ({
      ...rm,
      groups: rm.groups.map(grp => {
        if (grp.discountPercent !== undefined) return grp;
        return {
          ...grp,
          discountPercent: defaultGroupDiscount,
          items: grp.items.map(item => ({
            ...item,
            rateOverride: project.id === 'demo-la-italiya-01' ? undefined : item.rateOverride,
          })),
        };
      }),
    }));
    return this.pricingService.calcWoodworkScope(
      {
        ...scope,
        discountPercent: scope.discountPercent ?? 0,
        rooms: updatedRooms,
        ...(addonsMigration ? { extras: { ...scope.extras, addonLines: addonsMigration.lines } } : {}),
      },
      accTotal,
      { includeAccessories, defaultGroupDiscount }
    );
  }

  private _migrateProjectDiscounts(project: Project): Project {
    let nextProject = project;
    const accTotal = project.scopes?.accessories ? (project.accessoryScope?.total || 0) : 0;

    if (project.woodworkScope) {
      const migratedWW = this.migrateWorkScopeDiscounts(project.woodworkScope, project, 0, false, 25);
      if (migratedWW) {
        nextProject = { ...nextProject, woodworkScope: migratedWW };
      }
    }

    if (project.manualWorksScope) {
      const migratedMW = this.migrateWorkScopeDiscounts(project.manualWorksScope, project, 0, false, 25);
      if (migratedMW) {
        nextProject = { ...nextProject, manualWorksScope: migratedMW };
      }
    }

    const fc = nextProject.falseCeilingScope;
    if (fc) {
      const migrated = fc.addonLines ? this.pricingService.migrateCeilingAddonLines(fc.addonLines) : null;
      const needsRoomTotalRftMigration = fc.rooms.some(r => r.totalRft === undefined) || fc.totalBillableRft === undefined;
      const exceedsMaxCeilingDiscount = (fc.discountPercent ?? 0) > 5;
      if (fc.discountPercent === undefined || fc.roomsTotalStandard === undefined || needsRoomTotalRftMigration || exceedsMaxCeilingDiscount || migrated?.changed) {
        const recalculatedFC = this.pricingService.calcCeilingScope({
          ...fc,
          discountPercent: fc.discountPercent ?? 0,
          ...(migrated ? { addonLines: migrated.lines } : {}),
        });
        nextProject = { ...nextProject, falseCeilingScope: recalculatedFC };
      }
    }

    const roomNames = nextProject.woodworkScope?.rooms.map(r => r.name) || (nextProject.rooms || []).map(r => r.name) || DEFAULT_ROOM_NAMES;
    if (!nextProject.manualWorksScope) {
      nextProject = {
        ...nextProject,
        manualWorksScope: createEmptyWoodworkScope(roomNames, nextProject.tier || 'Standard', 'mw-rm'),
      };
    }
    if (!nextProject.appliancesScope) {
      nextProject = {
        ...nextProject,
        appliancesScope: createEmptyAppliancesScope(),
      };
    }
    if (!nextProject.othersScope) {
      nextProject = {
        ...nextProject,
        othersScope: createEmptyOthersScope(),
      };
    }

    for (const key of ['accessoryScope', 'appliancesScope', 'othersScope'] as const) {
      const scope = nextProject[key];
      if (!scope) continue;
      let needsCatalogUpdate = scope.discountPercent === undefined || scope.subtotalStandard === undefined;
      const updatedItems = (scope.items || []).map(item => {
        const defaults = DEFAULT_CATALOG_BRAND_MODELS[item.id];
        if (!defaults || (item.brand !== undefined && item.model !== undefined)) return item;
        needsCatalogUpdate = true;
        return {
          ...item,
          brand: item.brand ?? defaults.brand,
          model: item.model ?? defaults.model,
        };
      });
      if (needsCatalogUpdate) {
        nextProject = {
          ...nextProject,
          [key]: this.pricingService.calcAccessoriesScope({ ...scope, items: updatedItems }),
        };
      }
    }

    return nextProject;
  }

  private _loadFromStorage(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        // Auto-seed demo quotation on initial start
        this._projects.set([createDemoQuotation()]);
        return;
      }
      const data: Project[] = JSON.parse(raw);
      if (Array.isArray(data) && data.length > 0) {
        // Ensure demo quotation is always available or present
        const hasDemo = data.some(p => p.id === 'demo-la-italiya-01');
        const list = hasDemo ? data : [createDemoQuotation(), ...data];
        this._projects.set(list.map(p => this._migrateProjectDiscounts(p)));
      } else {
        this._projects.set([createDemoQuotation()]);
      }
    } catch {
      this._projects.set([createDemoQuotation()]);
    }
  }
}
