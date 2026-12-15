import fs from 'node:fs';
import path from 'node:path';
import type { Response } from 'express';
import type {
  Campus,
  Huddle,
  McpLogEntry,
  McpMode,
  OpsAssumptions,
  PastHuddleSummary,
  Student,
} from '../../../shared/types.js';
import {
  CAMPUSES,
  DEFAULT_OPS_ASSUMPTIONS,
  PAST_HUDDLES,
  SEED_HUDDLES,
  STUDENTS,
} from '../data/seed.js';

interface AppState {
  campuses: Campus[];
  students: Student[];
  huddles: Huddle[];
  pastHuddles: PastHuddleSummary[];
  mcpLogs: McpLogEntry[];
  mcpMode: McpMode;
  opsAssumptions: OpsAssumptions;
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

class StateStore {
  private state: AppState;
  private huddleStreams = new Map<string, Set<Response>>();
  private globalStreams = new Set<Response>();
  private menuCache = new Map<string, { fetchedAt: number; data: unknown }>();
  private persistPath: string;

  constructor() {
    this.persistPath = path.resolve(process.cwd(), 'data', 'state.runtime.json');
    this.state = {
      campuses: clone(CAMPUSES),
      students: clone(STUDENTS),
      huddles: clone(SEED_HUDDLES),
      pastHuddles: clone(PAST_HUDDLES),
      mcpLogs: [],
      mcpMode: 'demo',
      opsAssumptions: clone(DEFAULT_OPS_ASSUMPTIONS),
    };
    this.tryLoadSnapshot();
  }

  private tryLoadSnapshot() {
    try {
      if (fs.existsSync(this.persistPath)) {
        const raw = JSON.parse(fs.readFileSync(this.persistPath, 'utf-8'));
        if (Array.isArray(raw.huddles) && raw.huddles.length > 0) {
          this.state.huddles = raw.huddles;
        }
        if (Array.isArray(raw.students) && raw.students.length > 0) {
          this.state.students = raw.students;
        }
        if (Array.isArray(raw.pastHuddles)) {
          this.state.pastHuddles = raw.pastHuddles;
        }
        if (raw.opsAssumptions) {
          this.state.opsAssumptions = { ...DEFAULT_OPS_ASSUMPTIONS, ...raw.opsAssumptions };
        }
      }
    } catch {
      // Ignore corrupt snapshot and fall back cleanly to seeded data
    }
  }

  saveSnapshot() {
    try {
      const dir = path.dirname(this.persistPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(
        this.persistPath,
        JSON.stringify(
          {
            huddles: this.state.huddles,
            students: this.state.students,
            pastHuddles: this.state.pastHuddles,
            opsAssumptions: this.state.opsAssumptions,
          },
          null,
          2,
        ),
      );
    } catch {
      // Non-fatal in read-only environments
    }
  }

  resetDemoState() {
    this.state.students = clone(STUDENTS);
    this.state.huddles = clone(SEED_HUDDLES);
    this.state.pastHuddles = clone(PAST_HUDDLES);
    this.state.opsAssumptions = clone(DEFAULT_OPS_ASSUMPTIONS);
    this.menuCache.clear();
    this.saveSnapshot();
    this.broadcastGlobal('state_reset', { ok: true });
  }

  getCampuses() {
    return this.state.campuses;
  }

  getStudents() {
    return this.state.students;
  }

  getStudent(id: string) {
    return this.state.students.find((s) => s.id === id);
  }

  getHuddles() {
    return this.state.huddles;
  }

  getHuddle(idOrCode: string) {
    const norm = idOrCode.trim().toUpperCase();
    return this.state.huddles.find(
      (h) => h.id === idOrCode || h.code.toUpperCase() === norm,
    );
  }

  upsertHuddle(huddle: Huddle) {
    const idx = this.state.huddles.findIndex((h) => h.id === huddle.id);
    if (idx >= 0) {
      this.state.huddles[idx] = huddle;
    } else {
      this.state.huddles.unshift(huddle);
    }
    this.saveSnapshot();
    this.broadcastHuddle(huddle.id, 'huddle_update', huddle);
    this.broadcastGlobal('ops_update', {
      huddles: this.state.huddles,
      pastHuddles: this.state.pastHuddles,
      students: this.state.students,
    });
  }

  addPastHuddle(summary: PastHuddleSummary) {
    if (!this.state.pastHuddles.some((p) => p.id === summary.id)) {
      this.state.pastHuddles.unshift(summary);
      this.saveSnapshot();
      this.broadcastGlobal('ops_update', {
        huddles: this.state.huddles,
        pastHuddles: this.state.pastHuddles,
        students: this.state.students,
      });
    }
  }

  getPastHuddles() {
    return this.state.pastHuddles;
  }

  getMcpMode() {
    return this.state.mcpMode;
  }

  setMcpMode(mode: McpMode) {
    this.state.mcpMode = mode;
    this.broadcastGlobal('mcp_mode', { mode });
  }

  getMcpLogs() {
    return this.state.mcpLogs;
  }

  appendMcpLog(entry: McpLogEntry) {
    this.state.mcpLogs.unshift(entry);
    if (this.state.mcpLogs.length > 120) {
      this.state.mcpLogs.length = 120;
    }
    this.broadcastGlobal('mcp_log', entry);
  }

  getOpsAssumptions() {
    return this.state.opsAssumptions;
  }

  updateOpsAssumptions(patch: Partial<OpsAssumptions>) {
    this.state.opsAssumptions = { ...this.state.opsAssumptions, ...patch };
    this.saveSnapshot();
    this.broadcastGlobal('ops_assumptions', this.state.opsAssumptions);
    return this.state.opsAssumptions;
  }

  getCachedMenu(key: string) {
    const hit = this.menuCache.get(key);
    if (!hit) return null;
    if (Date.now() - hit.fetchedAt > 10 * 60_000) {
      this.menuCache.delete(key);
      return null;
    }
    return hit.data;
  }

  setCachedMenu(key: string, data: unknown) {
    this.menuCache.set(key, { fetchedAt: Date.now(), data });
  }

  // SSE subscription helpers
  subscribeHuddle(huddleId: string, res: Response) {
    if (!this.huddleStreams.has(huddleId)) {
      this.huddleStreams.set(huddleId, new Set());
    }
    this.huddleStreams.get(huddleId)!.add(res);
    return () => {
      this.huddleStreams.get(huddleId)?.delete(res);
    };
  }

  broadcastHuddle(huddleId: string, event: string, data: unknown) {
    const subs = this.huddleStreams.get(huddleId);
    if (!subs) return;
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of subs) {
      try {
        res.write(payload);
      } catch {
        subs.delete(res);
      }
    }
  }

  subscribeGlobal(res: Response) {
    this.globalStreams.add(res);
    return () => {
      this.globalStreams.delete(res);
    };
  }

  broadcastGlobal(event: string, data: unknown) {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of this.globalStreams) {
      try {
        res.write(payload);
      } catch {
        this.globalStreams.delete(res);
      }
    }
  }
}

export const store = new StateStore();
