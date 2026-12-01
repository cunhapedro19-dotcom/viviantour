"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DEMO_MODE } from "@/lib/config";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type Submission = {
  id: string; provider_id: string; contact_name: string; contact_phone: string; contact_email: string;
  business_name: string; service_name: string; service_type: string; location: string; meeting_point: string | null;
  duration_minutes: number; capacity: number; price_cents: number; price_mode: "per_person" | "per_group";
  description: string; included: string[]; photo_urls: string[];
  status: "pending" | "contacted" | "approved" | "rejected"; admin_note: string | null;
  service_id: string | null; created_at: string;
};

const LABELS: Record<Submission["status"], string> = { pending: "Aguardando análise", contacted: "Contato realizado", approved: "Aprovado", rejected: "Recusado" };

export default function ServiceSubmissionsPage() {
  const [rows, setRows] = useState<Submission[] | null>(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (DEMO_MODE) { setRows([]); return; }
    getSupabaseBrowserClient().from("service_interest_submissions").select("*").order("created_at", { ascending: false })
      .then(({ data, error: err }) => { if (err) setError("Não foi possível carregar os serviços enviados."); setRows((data ?? []) as Submission[]); });
  }, []);

  async function setStatus(id: string, status: Submission["status"]) {
    const { error: err } = await getSupabaseBrowserClient().from("service_interest_submissions").update({ status }).eq("id", id);
    if (err) { setError("Não foi possível atualizar o andamento."); return; }
    setRows((current) => (current ?? []).map((row) => row.id === id ? { ...row, status } : row));
  }

  async function approveAndPrepare(id: string) {
    setError(""); setBusyId(id);
    const { data, error: err } = await getSupabaseBrowserClient().rpc("approve_service_submission", { p_submission_id: id });
    setBusyId(null);
    if (err || !data) { setError("Não foi possível aprovar o prestador e preparar o anúncio. Tente novamente."); return; }
    const serviceId = String(data);
    setRows((current) => (current ?? []).map((row) => row.id === id ? { ...row, status: "approved", service_id: serviceId } : row));
    window.location.href = `/painel/passeios/${serviceId}?asAdmin=1&fromSubmission=1`;
  }

  return <div className="space-y-6">
    <header><h1 className="font-display text-2xl font-semibold text-tinta">Serviços para curadoria</h1><p className="mt-1 text-sm text-tinta-mute">Revise a operação, o preço e as fotos. Ao aprovar, o perfil comercial é liberado e o anúncio nasce como rascunho para a conferência final.</p></header>
    {DEMO_MODE && <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">Os envios reais aparecem quando o Supabase está conectado.</p>}
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    {rows === null ? <div className="card h-24 animate-pulse"/> : rows.length === 0 ? <div className="card p-8 text-center text-sm text-tinta-mute">Nenhum serviço enviado para análise ainda.</div> : <div className="space-y-5">{rows.map((row) => <article key={row.id} className="card overflow-hidden p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><span className="rounded-full bg-areia-100 px-3 py-1 text-xs font-semibold text-tinta-soft">{LABELS[row.status]}</span><h2 className="mt-3 font-display text-xl font-semibold text-tinta">{row.service_name}</h2><p className="mt-1 text-sm text-tinta-mute">{row.business_name} · {row.service_type} · {row.location} · enviado em {new Date(row.created_at).toLocaleDateString("pt-BR")}</p></div>
        {row.service_id ? <div className="flex flex-wrap gap-2"><Link className="btn-primary btn-sm" href={`/painel/passeios/${row.service_id}?asAdmin=1`}>Continuar anúncio</Link><Link className="btn-outline btn-sm" href={`/admin/anuncios/midia/passeio/${row.service_id}`}>Conferir fotos</Link></div> : <select aria-label="Andamento da curadoria" className="input w-auto" value={row.status} onChange={(event) => setStatus(row.id, event.target.value as Submission["status"])}><option value="pending">Aguardando análise</option><option value="contacted">Contato realizado</option><option value="rejected">Recusado</option></select>}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2"><div className="space-y-1 text-sm text-tinta-soft"><p><b>Prestador:</b> {row.contact_name}</p><p><b>WhatsApp:</b> <a className="text-oceano-700 underline" href={`https://wa.me/${row.contact_phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">{row.contact_phone}</a></p><p><b>E-mail:</b> {row.contact_email}</p><p><b>Operação:</b> {row.duration_minutes} min · até {row.capacity} pessoas</p><p><b>Preço informado:</b> {(row.price_cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} {row.price_mode === "per_group" ? "por grupo" : "por pessoa"}</p>{row.meeting_point && <p><b>Encontro:</b> {row.meeting_point}</p>}{row.included.length > 0 && <p><b>Incluído:</b> {row.included.join(", ")}</p>}</div><p className="whitespace-pre-wrap text-sm leading-relaxed text-tinta-soft">{row.description}</p></div>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">{row.photo_urls.map((url, index) => <a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} alt={`Foto ${index + 1} de ${row.service_name}`} className="aspect-[4/3] w-full rounded-xl object-cover"/></a>)}</div>
      {!row.service_id && row.status !== "rejected" && <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-turquesa-50 p-4"><p className="max-w-xl text-sm text-tinta-soft"><strong className="text-tinta">Próximo passo:</strong> aprove para liberar o prestador e criar o rascunho com estes dados e fotos. Nada será publicado ainda.</p><button type="button" className="btn-primary btn-sm" disabled={busyId === row.id} onClick={() => approveAndPrepare(row.id)}>{busyId === row.id ? "Preparando…" : "Aprovar e preparar anúncio"}</button></div>}
    </article>)}</div>}
  </div>;
}
