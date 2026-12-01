import Link from "next/link";

export default function NovoPasseioPage() {
  return <div className="card mx-auto max-w-2xl p-8 text-center">
    <div className="text-4xl" aria-hidden>⛵</div>
    <h1 className="mt-4 font-display text-2xl font-semibold text-tinta">Apresente um novo serviço</h1>
    <p className="mt-3 text-sm leading-relaxed text-tinta-mute">Envie as informações e as fotos uma única vez. A Vivian analisa o material e prepara o anúncio com você antes da publicação.</p>
    <Link href="/anuncie/servico" className="btn-primary mt-6 inline-flex">Enviar para análise da Vivian</Link>
  </div>;
}
