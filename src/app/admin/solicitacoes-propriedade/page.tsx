"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DEMO_MODE } from "@/lib/config";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type Submission = {
  id: string; owner_id: string; contact_name: string; contact_phone: string; contact_email: string;
  property_name: string; property_type: string; neighborhood: string; address: string | null;
  capacity: number; bedrooms: number; bathrooms: number; description: string; amenities: string[];
  photo_urls: string[]; status: "pending" | "contacted" | "approved" | "rejected";
  admin_note: string | null; property_id: string | null; created_at: string;
};

const LABELS: Record<Submission["status"], string> = {
  pending: "Aguardando análise", contacted: "Contato realizado", approved: "Aprovada", rejected: "Recusada",
};

export default function PropertySubmissionsPage() {
  const [rows, setRows] = useState<Submission[] | null>(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (DEMO_MODE) { setRows([]); return; }
    getSupabaseBrowserClient().from("property_interest_submissions").select("*").order("created_at", { ascending: false })
      .then(({ data, error: err }) => {
        if (err) setError("Não foi possível carregar as solicitações. Confira se a migração de curadoria foi aplicada.");
        setRows((data ?? []) as Submission[]);
      });
  }, []);

  async function setStatus(id: string, status: Submission["status"]) {
    const { error: err } = await getSupabaseBrowserClient().from("property_interest_submissions").update({ status }).eq("id", id);
    if (err) { setError("Não foi possível atualizar o andamento."); return; }
    setRows((current) => (current ?? []).map((row) => row.id === id ? { ...row, status } : row));
  }

  async function approveAndPrepare(id: string) {
    setError(""); setBusyId(id);
    const { data, error: err } = await getSupabaseBrowserClient().rpc("approve_property_submission", { p_submission_id: id });
    setBusyId(null);
    if (err || !data) {
      const message = err?.message ?? "";
      setError(message.includes("ORGANIZATION_NOT_ACTIVE")
        ? "Aprove primeiro o perfil comercial deste proprietário em Fornecedores. Depois volte aqui para preparar o anúncio."
        : message.includes("HOST_ORGANIZATION_REQUIRED")
          ? "Este proprietário ainda não possui um perfil comercial de hospedagem."
          : "Não foi possível preparar o anúncio. Tente novamente.");
      return;
    }
    const propertyId = String(data);
    setRows((current) => (current ?? []).map((row) => row.id === id ? { ...row, status: "approved", property_id: propertyId } : row));
    window.location.href = `/painel/imoveis/${propertyId}?asAdmin=1&fromSubmission=1`;
  }

  return <div className="space-y-6">
    <header><h1 className="font-display text-2xl font-semibold text-tinta">Imóveis para curadoria</h1><p className="mt-1 text-sm text-tinta-mute">Revise o envio uma vez. Ao aprovar, os dados e as fotos viram um anúncio em rascunho para você apenas completar preço e detalhes comerciais.</p></header>
    {DEMO_MODE && <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">A caixa de entrada real aparecerá quando o Supabase estiver conectado e a migração de curadoria for aplicada.</p>}
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    {rows === null ? <div className="card h-24 animate-pulse"/> : rows.length === 0 ? <div className="card p-8 text-center text-sm text-tinta-mute">Nenhuma propriedade enviada para análise ainda.</div> : <div className="space-y-5">{rows.map((row) => <article key={row.id} className="card overflow-hidden p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><span className="rounded-full bg-areia-100 px-3 py-1 text-xs font-semibold text-tinta-soft">{LABELS[row.status]}</span><h2 className="mt-3 font-display text-xl font-semibold text-tinta">{row.property_name}</h2><p className="mt-1 text-sm text-tinta-mute">{row.property_type} · {row.neighborhood} · enviada em {new Date(row.created_at).toLocaleDateString("pt-BR")}</p></div>
        {row.property_id ? <div className="flex flex-wrap gap-2"><Link className="btn-primary btn-sm" href={`/painel/imoveis/${row.property_id}?asAdmin=1`}>Continuar anúncio</Link><Link className="btn-outline btn-sm" href={`/admin/anuncios/midia/hospedagem/${row.property_id}`}>Conferir fotos</Link></div> : <select aria-label="Andamento da curadoria" className="input w-auto" value={row.status} onChange={(event) => setStatus(row.id, event.target.value as Submission["status"])}><option value="pending">Aguardando análise</option><option value="contacted">Contato realizado</option><option value="rejected">Recusada</option></select>}
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2"><div className="space-y-1 text-sm text-tinta-soft"><p><b>Proprietário:</b> {row.contact_name}</p><p><b>WhatsApp:</b> <a className="text-oceano-700 underline" href={`https://wa.me/${row.contact_phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">{row.contact_phone}</a></p><p><b>E-mail:</b> {row.contact_email}</p><p><b>Capacidade:</b> {row.capacity} hóspedes · {row.bedrooms} quartos · {row.bathrooms} banheiros</p>{row.address && <p><b>Referência:</b> {row.address}</p>}{row.amenities.length > 0 && <p><b>Comodidades:</b> {row.amenities.join(", ")}</p>}</div><p className="whitespace-pre-wrap text-sm leading-relaxed text-tinta-soft">{row.description}</p></div>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">{row.photo_urls.map((url, index) => <a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} alt={`Foto ${index + 1} de ${row.property_name}`} className="aspect-[4/3] w-full rounded-xl object-cover"/></a>)}</div>
      {!row.property_id && row.status !== "rejected" && <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-turquesa-50 p-4"><p className="max-w-xl text-sm text-tinta-soft"><strong className="text-tinta">Próximo passo:</strong> aprove para criar o rascunho com estas informações e fotos. Nada será publicado ainda.</p><button type="button" className="btn-primary btn-sm" disabled={busyId === row.id} onClick={() => approveAndPrepare(row.id)}>{busyId === row.id ? "Preparando…" : "Aprovar e preparar anúncio"}</button></div>}
    </article>)}</div>}
  </div>;
}
