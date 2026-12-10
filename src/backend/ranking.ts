// Ranking dos primos: Supabase (grátis) quando configurado; senão funciona só neste aparelho.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type Status = "pending" | "platinou" | "amarelou";
export interface Player {
  code: string;
  id: string; // device id
  name: string;
  avatar: string; // dataURL pequeno (jpeg ~160px)
  status: Status;
  color: string; // nome da cor
  brow: string;
  courage: number;
  votes: number;
  updated_at?: string;
}
export interface Share {
  id: string;
  name: string;
  color: string;
  frames: { src: string; head: { x: number; y: number; w: number; h: number }; w: number; h: number; slot: number }[];
}

export interface Backend {
  kind: "local" | "supabase";
  list(code: string): Promise<Player[]>;
  upsert(p: Omit<Player, "votes">): Promise<void>;
  vote(code: string, playerId: string, voter: string): Promise<"ok" | "dup">;
  myVotes(code: string, voter: string): Promise<Set<string>>;
  subscribe(code: string, cb: () => void): () => void;
  createShare(code: string, s: Omit<Share, "id">): Promise<string>;
  getShare(id: string): Promise<Share | null>;
}

/* ---------- local (localStorage) ---------- */
export function localBackend(store: Pick<Storage, "getItem" | "setItem"> = localStorage): Backend {
  const read = <T>(k: string, d: T): T => {
    try {
      return JSON.parse(store.getItem(k) ?? "") as T;
    } catch {
      return d;
    }
  };
  const write = (k: string, v: unknown) => {
    try {
      store.setItem(k, JSON.stringify(v));
    } catch { /* cheio */ }
  };
  const listeners = new Set<() => void>();
  const ping = () => listeners.forEach((f) => f());
  return {
    kind: "local",
    async list(code) {
      const ps = read<Player[]>("rk:" + code, []);
      const vs = read<string[]>("rkv:" + code, []);
      return ps.map((p) => ({ ...p, votes: vs.filter((v) => v.startsWith(p.id + "|")).length }));
    },
    async upsert(p) {
      const ps = read<Player[]>("rk:" + p.code, []).filter((x) => x.id !== p.id);
      ps.push({ ...p, votes: 0, updated_at: new Date().toISOString() });
      write("rk:" + p.code, ps);
      ping();
    },
    async vote(code, playerId, voter) {
      const vs = read<string[]>("rkv:" + code, []);
      const k = playerId + "|" + voter;
      if (vs.includes(k)) return "dup";
      vs.push(k);
      write("rkv:" + code, vs);
      ping();
      return "ok";
    },
    async myVotes(code, voter) {
      const vs = read<string[]>("rkv:" + code, []);
      return new Set(vs.filter((v) => v.endsWith("|" + voter)).map((v) => v.split("|")[0]));
    },
    subscribe(_code, cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    async createShare(_code, s) {
      const id = "local-" + Date.now().toString(36);
      write("share:" + id, { ...s, id });
      return id;
    },
    async getShare(id) {
      return read<Share | null>("share:" + id, null);
    },
  };
}

/* ---------- Supabase ---------- */
export function supabaseBackend(sb: SupabaseClient): Backend {
  return {
    kind: "supabase",
    async list(code) {
      const { data, error } = await sb.from("players_ranking").select("*").eq("code", code);
      if (error) throw error;
      return (data ?? []) as Player[];
    },
    async upsert(p) {
      const { error } = await sb.from("players").upsert({ ...p, updated_at: new Date().toISOString() }, { onConflict: "code,id" });
      if (error) throw error;
    },
    async vote(code, playerId, voter) {
      const { error } = await sb.from("votes").insert({ code, player_id: playerId, voter });
      if (error) {
        if (error.code === "23505") return "dup";
        throw error;
      }
      return "ok";
    },
    async myVotes(code, voter) {
      const { data } = await sb.from("votes").select("player_id").eq("code", code).eq("voter", voter);
      return new Set((data ?? []).map((v: { player_id: string }) => v.player_id));
    },
    subscribe(code, cb) {
      const ch = sb
        .channel("rk-" + code)
        .on("postgres_changes", { event: "*", schema: "public", table: "players", filter: `code=eq.${code}` }, cb)
        .on("postgres_changes", { event: "*", schema: "public", table: "votes", filter: `code=eq.${code}` }, cb)
        .subscribe();
      return () => {
        sb.removeChannel(ch);
      };
    },
    async createShare(code, s) {
      const { data, error } = await sb.from("shares").insert({ code, name: s.name, color: s.color, frames: s.frames }).select("id").single();
      if (error) throw error;
      return data.id as string;
    },
    async getShare(id) {
      const { data, error } = await sb.from("shares").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data as Share | null;
    },
  };
}

let _b: Backend | null = null;
export function backend(): Backend {
  if (_b) return _b;
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  _b = url && key ? supabaseBackend(createClient(url, key)) : localBackend();
  return _b;
}

/** ordena: mais corajosos ou mais votados; pendentes ficam de fora */
export function rank(ps: Player[], by: "courage" | "votes"): Player[] {
  return ps
    .filter((p) => p.status !== "pending")
    .sort((a, b) => (by === "courage" ? b.courage - a.courage || b.votes - a.votes : b.votes - a.votes || b.courage - a.courage));
}
