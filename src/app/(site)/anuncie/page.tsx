import type { Metadata } from "next";
import Link from "next/link";
import { Artwork } from "@/components/Artwork";

export const metadata: Metadata = {
  title: "Seja um parceiro Viviantourr",
  description: "Envie sua hospedagem, passeio ou experiência para a curadoria Viviantourr.",
};

const options = [
  { title: "Quero anunciar uma hospedagem", description: "Casas, apartamentos, pousadas, flats e outras acomodações.", href: "/cadastro?role=owner&next=%2Fanuncie%2Fpropriedade", action: "Apresentar minha propriedade", icon: "🏡" },
  { title: "Quero oferecer um serviço", description: "Passeios, embarcações, mergulho, guias, bate e volta e experiências.", href: "/cadastro?role=provider&next=%2Fanuncie%2Fservico", action: "Apresentar meu serviço", icon: "⛵" },
];

export default function AnunciePage() {
  return <div>
    <section className="relative overflow-hidden">
      <Artwork seed="hero-1" alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-r from-oceano-950/80 to-oceano-900/45" />
      <div className="container-x relative py-20">
        <p className="kicker text-turquesa-300">Seja um parceiro</p>
        <h1 className="mt-2 max-w-2xl font-display text-4xl font-semibold leading-tight text-white">Apresente sua hospedagem ou serviço à Vivian</h1>
        <p className="mt-4 max-w-xl text-oceano-100">Você envia as informações e as fotos uma única vez. A equipe analisa, conversa com você e prepara o anúncio antes da publicação.</p>
      </div>
    </section>
    <section className="container-x py-14">
      <div className="grid gap-6 md:grid-cols-2">{options.map((option) => <article key={option.href} className="card flex flex-col p-7">
        <span className="text-4xl" aria-hidden>{option.icon}</span>
        <h2 className="mt-4 font-display text-2xl font-semibold text-tinta">{option.title}</h2>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-tinta-mute">{option.description}</p>
        <Link href={option.href} className="btn-primary mt-6 self-start">{option.action}</Link>
      </article>)}</div>
      <div className="mt-12 grid gap-5 md:grid-cols-3">
        <div className="rounded-2xl bg-areia-100 p-5"><p className="font-semibold text-tinta">1. Faça seu envio</p><p className="mt-2 text-sm text-tinta-mute">Conte sobre sua atividade e anexe as melhores fotos.</p></div>
        <div className="rounded-2xl bg-areia-100 p-5"><p className="font-semibold text-tinta">2. Fale com a Vivian</p><p className="mt-2 text-sm text-tinta-mute">A curadoria confere o material e alinha os detalhes com você.</p></div>
        <div className="rounded-2xl bg-areia-100 p-5"><p className="font-semibold text-tinta">3. Acompanhe o anúncio</p><p className="mt-2 text-sm text-tinta-mute">O anúncio só é publicado depois da revisão e da aprovação.</p></div>
      </div>
      <p className="mt-10 text-center text-xs text-tinta-mute">Dúvidas? contato@viviantourr.com.br</p>
    </section>
  </div>;
}
