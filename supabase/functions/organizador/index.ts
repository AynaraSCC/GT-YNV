// Función "organizador": entrega los datos de los compradores SOLO si el código es correcto.
// El código NO está en la página (el repositorio es público): se guarda como secreto
//   supabase secrets set ORGANIZADOR_CODIGO=...
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// comparación que tarda lo mismo acierte o no (evita adivinar letra por letra)
async function iguales(a: string, b: string) {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(a)), crypto.subtle.digest("SHA-256", enc.encode(b))]);
  const x = new Uint8Array(ha), y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  const secreto = Deno.env.get("ORGANIZADOR_CODIGO");
  if (!secreto) return json({ error: "Falta configurar ORGANIZADOR_CODIGO en Supabase." }, 500);

  let codigo = "";
  try { codigo = String((await req.json()).codigo ?? "").trim(); } catch { /* vacío */ }
  if (!(await iguales(codigo, secreto))) {
    await new Promise((r) => setTimeout(r, 1200)); // frena a quien intente adivinar
    return json({ error: "Código incorrecto." }, 401);
  }

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data, error } = await db
    .from("compras")
    .select("numero, nombre, cedula, telefono, email, celebracion, valor_centavos, estado_pago, referencia, wompi_id, creado, actualizado")
    .in("estado_pago", ["APPROVED", "CONFLICTO", "PENDIENTE", "PENDING"])
    .order("numero");
  if (error) return json({ error: "No se pudieron leer las ventas." }, 500);

  // Si un número tiene varios intentos, se queda el pago aprobado o el más reciente.
  const porNumero = new Map<number, any>();
  for (const c of data) {
    const prev = porNumero.get(c.numero);
    const mejor = !prev || (c.estado_pago === "APPROVED" && prev.estado_pago !== "APPROVED") ||
      (c.estado_pago === prev.estado_pago && c.creado > prev.creado);
    if (mejor) porNumero.set(c.numero, c);
  }
  return json({ ventas: [...porNumero.values()] });
});
