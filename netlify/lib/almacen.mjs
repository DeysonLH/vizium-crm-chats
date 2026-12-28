// Capa de datos. Todo el CRM guarda documentos JSON con una "versión", y nada más
// sabe dónde viven. Cambiar de base de datos es cambiar este archivo.
//   listar(prefijo)               -> [{ clave, version }]
//   leer(clave)                   -> { dato, version } | null
//   guardar(clave, dato, version) -> true si se guardó; false si otro lo cambió antes.
//                                    version = null significa "solo si no existe".
//   poner(clave, dato)           -> escribe sin comprobar versión (solo para el aviso de cambios)
//   borrar(clave)
import { getStore } from '@netlify/blobs';

function enBlobs() {
  const s = getStore({ name: 'vizium-crm', consistency: 'strong' });
  return {
    tipo: 'Netlify Blobs (modo prueba)',
    listar: async p => (await s.list({ prefix: p })).blobs.map(b => ({ clave: b.key, version: b.etag })),
    leer: async k => {
      const r = await s.getWithMetadata(k, { type: 'json', consistency: 'strong' });
      return r && { dato: r.data, version: r.etag };
    },
    guardar: async (k, d, v) =>
      (await s.setJSON(k, d, v === null ? { onlyIfNew: true } : { onlyIfMatch: v })).modified,
    poner: (k, d) => s.setJSON(k, d),
    borrar: k => s.delete(k),
  };
}

// Supabase por su API REST. Requiere ejecutar supabase/esquema.sql.
export function enSupabase(url, llave, pedir = fetch) {
  const base = `${url.replace(/\/$/, '')}/rest/v1/documentos`;
  const ir = async (q, o = {}) => {
    const r = await pedir(base + q, {
      ...o,
      headers: { apikey: llave, authorization: `Bearer ${llave}`, 'content-type': 'application/json', prefer: 'return=representation', ...o.headers },
    });
    if (r.status === 409) return [];
    if (!r.ok) throw new Error(`Supabase respondió ${r.status}`);
    const t = await r.text();
    return t ? JSON.parse(t) : [];
  };
  const c = encodeURIComponent;
  return {
    tipo: 'Supabase',
    listar: async p => (await ir(`?select=clave,version&clave=like.${c(p + '*')}`)).map(f => ({ clave: f.clave, version: String(f.version) })),
    leer: async k => {
      const [f] = await ir(`?select=dato,version&clave=eq.${c(k)}`);
      return f ? { dato: f.dato, version: String(f.version) } : null;
    },
    guardar: async (k, d, v) => {
      const f = v === null
        ? await ir('', { method: 'POST', body: JSON.stringify({ clave: k, dato: d, version: 1 }) })
        : await ir(`?clave=eq.${c(k)}&version=eq.${c(v)}`, { method: 'PATCH', body: JSON.stringify({ dato: d, version: Number(v) + 1 }) });
      return f.length > 0;
    },
    poner: (k, d) => ir('?on_conflict=clave', { method: 'POST', headers: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ clave: k, dato: d }) }),
    borrar: k => ir(`?clave=eq.${c(k)}`, { method: 'DELETE' }),
  };
}

// Solo para desarrollo y pruebas: vive en memoria.
export function enMemoria() {
  const m = new Map();
  let n = 0;
  return {
    tipo: 'Memoria (local)',
    listar: async p => [...m].filter(([k]) => k.startsWith(p)).map(([clave, x]) => ({ clave, version: x.version })),
    leer: async k => (m.has(k) ? structuredClone(m.get(k)) : null),
    guardar: async (k, d, v) => {
      if ((m.get(k)?.version ?? null) !== v) return false;
      m.set(k, { dato: structuredClone(d), version: String(++n) });
      return true;
    },
    poner: async (k, d) => void m.set(k, { dato: structuredClone(d), version: String(++n) }),
    borrar: async k => void m.delete(k),
  };
}

let actual;
export const usarAlmacen = a => (actual = a);
export function almacen() {
  if (actual) return actual;
  const { SUPABASE_URL: u, SUPABASE_SERVICE_KEY: l } = process.env;
  // Blobs necesita el contexto de cada invocación, por eso no se guarda entre llamadas.
  return u && l ? (actual = enSupabase(u, l)) : enBlobs();
}

// Lee, cambia y guarda sin pisar cambios de otro: si alguien escribió en medio, repite.
export async function mutar(clave, cambiar, inicial) {
  const a = almacen();
  for (let i = 0; i < 8; i++) {
    const r = await a.leer(clave);
    const d = r ? r.dato : inicial?.();
    if (!d) return null;
    const salida = await cambiar(d);
    if (salida === false) return d;
    if (await a.guardar(clave, d, r ? r.version : null)) return d;
    await new Promise(z => setTimeout(z, 30 + Math.random() * 90 * (i + 1)));
  }
  throw new Error('Demasiados cambios a la vez. Inténtalo de nuevo.');
}
