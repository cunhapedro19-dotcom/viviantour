import type { Metadata } from "next";
import { Artwork } from "@/components/Artwork";
import { PartnerPageAnalytics, PartnerSignupLink } from "@/components/analytics/PartnerAnalytics";
import { CadasturTrust } from "@/components/site/CadasturTrust";
import { OFFICIAL_SITE_URL } from "@/lib/config";

export const metadata: Metadata = {
  title: "Anuncie seu imóvel em Arraial do Cabo",
  description: "Cadastre sua casa, apartamento, pousada, flat ou serviço turístico para análise da Vivian Tourr em Arraial do Cabo.",
  alternates: { canonical: "/anuncie" },
  openGraph: {
    title: "Seja parceiro da Vivian Tourr",
    description: "Apresente sua hospedagem ou serviço turístico para análise em Arraial do Cabo.",
    url: `${OFFICIAL_SITE_URL}/anuncie`,
    type: "website",
  },
};

const options = [
  { title: "Quero anunciar uma hospedagem", description: "Casas, apartamentos, pousadas, flats, lofts e outras acomodações em Arraial do Cabo e região.", href: "/cadastro?role=owner&next=%2Fanuncie%2Fpropriedade", action: "Cadastrar minha propriedade", icon: "🏡", partnerType: "property" as const },
  { title: "Quero oferecer um serviço turístico", description: "Passeios, embarcações, mergulho, guias, bate e volta e outras experiências turísticas.", href: "/cadastro?role=provider&next=%2Fanuncie%2Fservico", action: "Cadastrar meu serviço", icon: "⛵", partnerType: "service" as const },
];

const faqs = [
  { question: "Quais tipos de propriedades podem ser enviados?", answer: "Casas, apartamentos, pousadas, flats, lofts e outras acomodações podem ser apresentadas. Cada envio passa por análise antes de qualquer publicação." },
  { question: "A propriedade é publicada assim que eu envio o cadastro?", answer: "Não. A equipe analisa as informações e as fotos, entra em contato com você e prepara o anúncio. A publicação acontece somente depois da revisão e da aprovação." },
  { question: "Preciso preencher o cadastro mais de uma vez?", answer: "Não. Depois do envio, você pode acompanhar o andamento pela sua conta, sem repetir todo o cadastro." },
  { question: "Posso cadastrar passeios e experiências?", answer: "Sim. Existe um fluxo próprio para embarcações, mergulho, guias, bate e volta e outras experiências turísticas." },
  { question: "Como acompanho a análise?", answer: "A situação do envio fica disponível na sua conta. A equipe também pode entrar em contato pelo WhatsApp informado no cadastro." },
];

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebPage", "@id": `${OFFICIAL_SITE_URL}/anuncie#webpage`, url: `${OFFICIAL_SITE_URL}/anuncie`, name: "Anuncie seu imóvel em Arraial do Cabo", description: metadata.description },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Início", item: OFFICIAL_SITE_URL },
      { "@type": "ListItem", position: 2, name: "Seja parceiro", item: `${OFFICIAL_SITE_URL}/anuncie` },
    ] },
    { "@type": "FAQPage", mainEntity: faqs.map((faq) => ({ "@type": "Question", name: faq.question, acceptedAnswer: { "@type": "Answer", text: faq.answer } })) },
  ],
};

export default function AnunciePage() {
  return <div>
    <PartnerPageAnalytics />
    <section className="relative overflow-hidden">
      <Artwork seed="hero-1" alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-r from-oceano-950/85 to-oceano-900/50" />
      <div className="container-x relative py-20">
        <p className="kicker text-turquesa-300">Seja parceiro</p>
        <h1 className="mt-2 max-w-3xl font-display text-4xl font-semibold leading-tight text-white">Anuncie seu imóvel ou serviço turístico em Arraial do Cabo</h1>
        <p className="mt-4 max-w-2xl text-oceano-100">Apresente sua hospedagem, passeio ou experiência à Vivian Tourr. Você envia as informações uma vez, acompanha a análise e conversa com a equipe antes de qualquer publicação.</p>
        <PartnerSignupLink href={options[0].href} partnerType="property" className="btn-turquesa mt-7 inline-flex">Cadastrar minha propriedade</PartnerSignupLink>
      </div>
    </section>

    <section className="container-x py-14" aria-labelledby="opcoes-parceria">
      <p className="kicker">Parcerias locais</p>
      <h2 id="opcoes-parceria" className="section-title mt-1 text-3xl">Escolha como deseja participar</h2>
      <div className="mt-7 grid gap-6 md:grid-cols-2">{options.map((option) => <article key={option.href} className="card flex flex-col p-7">
        <span className="text-4xl" aria-hidden>{option.icon}</span>
        <h3 className="mt-4 font-display text-2xl font-semibold text-tinta">{option.title}</h3>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-tinta-mute">{option.description}</p>
        <PartnerSignupLink href={option.href} partnerType={option.partnerType} className="btn-primary mt-6 self-start">{option.action}</PartnerSignupLink>
      </article>)}</div>
    </section>

    <section className="border-y border-areia-200 bg-areia-50 py-14" aria-labelledby="beneficios-parceria"><div className="container-x">
      <h2 id="beneficios-parceria" className="section-title text-3xl">O que a parceria oferece</h2>
      <div className="mt-7 grid gap-5 md:grid-cols-3">{[
        ["Curadoria antes da publicação", "A equipe confere as informações e conversa com você antes de preparar o anúncio."],
        ["Acompanhamento do envio", "A situação da análise fica disponível na sua conta, sem exigir um novo preenchimento."],
        ["Presença no turismo local", "Hospedagens e experiências aprovadas passam a integrar a plataforma de turismo de Arraial do Cabo."],
      ].map(([title, description]) => <article key={title} className="rounded-2xl bg-white p-6 shadow-card"><h3 className="font-semibold text-tinta">{title}</h3><p className="mt-2 text-sm leading-relaxed text-tinta-mute">{description}</p></article>)}</div>
      <CadasturTrust variant="home" />
    </div></section>

    <section className="container-x py-14" aria-labelledby="etapas-cadastro">
      <h2 id="etapas-cadastro" className="section-title text-3xl">Como funciona o cadastro e a análise</h2>
      <ol className="mt-7 grid gap-5 md:grid-cols-4">{[
        ["1", "Crie sua conta", "O acesso permite enviar e acompanhar sua solicitação."],
        ["2", "Apresente sua oferta", "Informe os dados principais da propriedade ou do serviço e envie fotos."],
        ["3", "Aguarde a análise", "A Vivian Tourr confere o material e pode falar com você pelo WhatsApp."],
        ["4", "Revise o anúncio", "A aprovação prepara um rascunho. Nada é publicado automaticamente."],
      ].map(([number, title, description]) => <li key={number} className="rounded-2xl bg-areia-100 p-5"><span className="grid h-9 w-9 place-items-center rounded-full bg-turquesa-500 font-bold text-white">{number}</span><h3 className="mt-4 font-semibold text-tinta">{title}</h3><p className="mt-2 text-sm leading-relaxed text-tinta-mute">{description}</p></li>)}</ol>
    </section>

    <section className="container-x pb-14" aria-labelledby="perguntas-parceria"><div className="mx-auto max-w-3xl">
      <h2 id="perguntas-parceria" className="section-title text-3xl">Perguntas frequentes</h2>
      <div className="mt-6 space-y-3">{faqs.map((faq) => <details key={faq.question} className="rounded-2xl border border-areia-200 bg-white p-5"><summary className="cursor-pointer font-semibold text-tinta">{faq.question}</summary><p className="mt-3 text-sm leading-relaxed text-tinta-mute">{faq.answer}</p></details>)}</div>
      <div className="mt-8 rounded-3xl bg-oceano-800 p-7 text-center text-white"><h2 className="font-display text-2xl font-semibold">Pronto para apresentar sua propriedade?</h2><p className="mt-2 text-sm text-oceano-100">O cadastro permite acompanhar cada etapa da análise.</p><PartnerSignupLink href={options[0].href} partnerType="property" className="btn-turquesa mt-5 inline-flex">Iniciar cadastro</PartnerSignupLink></div>
      <p className="mt-8 text-center text-xs text-tinta-mute">Dúvidas? contato@viviantourr.com.br</p>
    </div></section>

    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
  </div>;
}
