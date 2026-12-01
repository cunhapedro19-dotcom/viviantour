"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DEMO_MODE } from "@/lib/config";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const SERVICE_TYPES = ["Passeio de barco", "Experiência", "Mergulho", "City tour / guia", "Bate e volta", "Outro"];
const STATUS_LABEL = { pending: "Recebido pela Vivian", contacted: "Contato realizado", approved: "Aprovado — anúncio em preparação", rejected: "Não aprovado" } as const;
type ExistingSubmission = { id: string; service_name: string; status: keyof typeof STATUS_LABEL; created_at: string; service_id: string | null };

export default function ServiceInterestPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [form, setForm] = useState({ business_name: "", service_name: "", service_type: SERVICE_TYPES[0], location: "Arraial do Cabo", meeting_point: "", duration_minutes: "180", capacity: "12", price: "120", price_mode: "per_person", description: "", included: "" });
  const [photos, setPhotos] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [existing, setExisting] = useState<ExistingSubmission[]>([]);

  useEffect(() => {
    if (DEMO_MODE) { setLoading(false); return; }
    const sb = getSupabaseBrowserClient();
    sb.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) { router.replace("/entrar?next=%2Fanuncie%2Fservico"); return; }
      const { data: profile } = await sb.from("profiles").select("full_name,phone,role").eq("id", user.id).maybeSingle();
      if (profile?.role !== "provider") { router.replace("/cadastro?role=provider&next=%2Fanuncie%2Fservico"); return; }
      const { data: submissions } = await sb.from("service_interest_submissions").select("id,service_name,status,created_at,service_id").eq("provider_id", user.id).order("created_at", { ascending: false });
      setUserId(user.id); setEmail(user.email ?? ""); setName(profile.full_name ?? ""); setPhone(profile.phone ?? ""); setExisting((submissions ?? []) as ExistingSubmission[]); setLoading(false);
    });
  }, [router]);

  function update(key: keyof typeof form, value: string) { setForm((current) => ({ ...current, [key]: value })); }

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      if (DEMO_MODE) { setError("O envio exige uma conta real conectada ao Supabase."); return; }
      if (photos.length < 3) { setError("Adicione pelo menos 3 fotos para a Vivian avaliar o serviço."); return; }
      if (photos.some((file) => file.size > 10 * 1024 * 1024)) { setError("Cada foto pode ter no máximo 10 MB."); return; }
      const sb = getSupabaseBrowserClient();
      const photoUrls: string[] = [];
      for (const [index, file] of photos.entries()) {
        const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
        const path = `${userId}/service-submissions/${crypto.randomUUID()}-${index}.${ext}`;
        const { error: uploadError } = await sb.storage.from("media").upload(path, file, { contentType: file.type, upsert: false });
        if (uploadError) throw new Error("Não foi possível enviar as fotos. Confira os formatos e tente novamente.");
        photoUrls.push(sb.storage.from("media").getPublicUrl(path).data.publicUrl);
      }
      const { error: submitError } = await sb.rpc("submit_service_interest", { p_submission: {
        contact_name: name, contact_phone: phone, contact_email: email, ...form,
        duration_minutes: Number(form.duration_minutes), capacity: Number(form.capacity),
        price_cents: Math.round(Number(form.price) * 100), included: form.included.split("\n").map((item) => item.trim()).filter(Boolean), photo_urls: photoUrls,
      } });
      if (submitError) throw new Error(submitError.message.includes("PROVIDER_REQUIRED") ? "Entre com uma conta de Prestador de serviços para enviar sua atividade." : "Não foi possível registrar o envio. Tente novamente.");
      setSent(true);
    } catch (err) { setError(err instanceof Error ? err.message : "Falha no envio."); }
    finally { setBusy(false); }
  }

  if (loading) return <div className="container-x py-20 text-center text-sm text-tinta-mute">Carregando formulário…</div>;
  if (sent) return <div className="container-x py-20"><div className="card mx-auto max-w-xl p-8 text-center"><div className="text-4xl">✓</div><h1 className="mt-4 font-display text-2xl font-semibold text-tinta">Serviço enviado para análise</h1><p className="mt-3 text-sm leading-relaxed text-tinta-mute">A Vivian recebeu as informações e as fotos. Ela vai analisar sua operação e falar com você pelo WhatsApp. Você não precisa cadastrar o anúncio novamente.</p><div className="mt-6 flex flex-wrap justify-center gap-3"><Link href="/anuncie/servico" className="btn-primary">Acompanhar meu envio</Link><Link href="/" className="btn-outline">Voltar ao site</Link></div></div></div>;
  if (DEMO_MODE) return <div className="container-x py-20"><div className="card mx-auto max-w-xl p-8 text-center"><h1 className="font-display text-2xl font-semibold text-tinta">Formulário de prestador</h1><p className="mt-3 text-sm text-tinta-mute">No site publicado, o prestador entra ou cria uma conta e envia seu serviço para a curadoria.</p><Link href="/anuncie" className="btn-outline mt-5 inline-flex">Voltar</Link></div></div>;

  return <div className="container-x max-w-4xl py-12">
    <header className="mb-8"><p className="kicker text-turquesa-700">Curadoria Viviantourr</p><h1 className="mt-2 font-display text-3xl font-semibold text-tinta">Apresente seu passeio ou experiência</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-tinta-mute">Conte como sua atividade funciona e envie fotos. A Vivian revisa tudo com você antes da publicação.</p></header>
    {existing.length > 0 && <section className="card mb-8 p-6"><h2 className="font-display text-lg font-semibold text-tinta">Acompanhe seus envios</h2><div className="mt-4 space-y-3">{existing.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-areia-50 px-4 py-3"><div><p className="font-semibold text-tinta">{item.service_name}</p><p className="text-xs text-tinta-mute">Enviado em {new Date(item.created_at).toLocaleDateString("pt-BR")}</p></div><span className="rounded-full bg-turquesa-100 px-3 py-1 text-xs font-semibold text-turquesa-800">{STATUS_LABEL[item.status]}</span></div>)}</div><p className="mt-4 text-xs text-tinta-mute">Você não precisa refazer o anúncio. A Vivian usa estes dados e fotos para preparar a publicação.</p></section>}
    <form onSubmit={submit} className="space-y-6">
      <section className="card space-y-4 p-6"><h2 className="font-display text-lg font-semibold text-tinta">Seus dados para contato</h2><p className="text-sm text-tinta-mute">{name} · {email} · {phone}</p><p className="text-xs text-tinta-mute">Para corrigir esses dados, atualize seu perfil antes de enviar.</p></section>
      <section className="card space-y-4 p-6"><h2 className="font-display text-lg font-semibold text-tinta">Sobre sua operação</h2><div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className="label">Nome comercial *</label><input required className="input" value={form.business_name} onChange={(e)=>update("business_name",e.target.value)} placeholder="Ex.: Mar Azul Passeios" /></div>
        <div className="sm:col-span-2"><label className="label">Nome do passeio ou experiência *</label><input required className="input" value={form.service_name} onChange={(e)=>update("service_name",e.target.value)} placeholder="Ex.: Passeio de barco pelas praias" /></div>
        <div><label className="label">Tipo de serviço</label><select className="input" value={form.service_type} onChange={(e)=>update("service_type",e.target.value)}>{SERVICE_TYPES.map((item)=><option key={item}>{item}</option>)}</select></div>
        <div><label className="label">Cidade / região *</label><input required className="input" value={form.location} onChange={(e)=>update("location",e.target.value)} /></div>
        <div className="sm:col-span-2"><label className="label">Local de encontro ou embarque</label><input className="input" value={form.meeting_point} onChange={(e)=>update("meeting_point",e.target.value)} placeholder="Ex.: Cais da Praia dos Anjos" /></div>
        <div><label className="label">Duração em minutos *</label><input required type="number" min="15" step="15" className="input" value={form.duration_minutes} onChange={(e)=>update("duration_minutes",e.target.value)} /></div>
        <div><label className="label">Capacidade máxima *</label><input required type="number" min="1" className="input" value={form.capacity} onChange={(e)=>update("capacity",e.target.value)} /></div>
        <div><label className="label">Forma de cobrança</label><select className="input" value={form.price_mode} onChange={(e)=>update("price_mode",e.target.value)}><option value="per_person">Por pessoa</option><option value="per_group">Valor fechado por grupo</option></select></div>
        <div><label className="label">Valor atual (R$) *</label><input required type="number" min="1" step="0.01" className="input" value={form.price} onChange={(e)=>update("price",e.target.value)} /></div>
        <div className="sm:col-span-2"><label className="label">Descreva a experiência *</label><textarea required minLength={10} rows={5} className="input" value={form.description} onChange={(e)=>update("description",e.target.value)} placeholder="Explique o roteiro, diferenciais e como funciona para o viajante…" /></div>
        <div className="sm:col-span-2"><label className="label">O que está incluído? (um item por linha)</label><textarea rows={4} className="input" value={form.included} onChange={(e)=>update("included",e.target.value)} placeholder={"Guia credenciado\nColete salva-vidas\nFotos"} /></div>
      </div></section>
      <section className="card space-y-3 p-6"><h2 className="font-display text-lg font-semibold text-tinta">Fotos do serviço *</h2><p className="text-sm text-tinta-mute">Envie pelo menos 3 fotos. JPG, PNG ou WebP; até 10 MB cada.</p><input required type="file" multiple accept="image/jpeg,image/png,image/webp" className="input" onChange={(e)=>setPhotos(Array.from(e.target.files ?? []).slice(0,20))}/><p className="text-xs text-tinta-mute">{photos.length ? `${photos.length} foto(s) selecionada(s)` : "Até 20 fotos"}</p></section>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="max-w-lg text-xs text-tinta-mute">Ao enviar, você autoriza a Viviantourr a avaliar a parceria. Nada será publicado sem a análise da Vivian.</p><button disabled={busy} className="btn-primary">{busy ? "Enviando…" : "Enviar para análise da Vivian"}</button></div>
    </form>
  </div>;
}
