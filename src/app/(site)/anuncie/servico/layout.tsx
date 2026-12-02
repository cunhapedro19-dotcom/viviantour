import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Cadastro de serviço turístico",
  robots: { index: false, follow: false },
};

export default function ServiceSubmissionLayout({ children }: { children: React.ReactNode }) {
  return children;
}
