import { Injectable, signal, computed, effect } from '@angular/core';
import { Project, ProjectTier, Room, RoomItem } from '../models';

const STORAGE_KEY = 'iq_projects_v1';

const DEFAULT_ROOM_NAMES = [
  'Living Room',
  'Master Bedroom',
  'Kitchen',
  'Kids Bedroom',
  'Bathroom',
  'Flooring',
];

function genId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

@Injectable({ providedIn: 'root' })
export class ProjectService {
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

  createProject(name: string, tier: ProjectTier = 'Standard'): Project {
    const rooms: Room[] = DEFAULT_ROOM_NAMES.map(roomName => ({
      id: genId(),
      name: roomName,
      selectedItems: [],
    }));

    const project: Project = {
      id: genId(),
      name,
      tier,
      rooms,
      status: 'Draft',
      createdAt: new Date().toISOString(),
    };

    this._projects.update(list => [...list, project]);
    return project;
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
        i => i.productId === item.productId && i.tier === item.tier
      );
      const selectedItems = exists
        ? room.selectedItems.filter(
            i => !(i.productId === item.productId && i.tier === item.tier)
          )
        : [...room.selectedItems, item];
      return { ...room, selectedItems };
    });
    this.updateProject(projectId, { rooms });
  }

  private _loadFromStorage(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data: Project[] = JSON.parse(raw);
      if (Array.isArray(data)) {
        this._projects.set(data);
      }
    } catch { /* corrupt storage — start fresh */ }
  }
}
