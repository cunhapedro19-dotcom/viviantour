import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Cadastro de propriedade",
  robots: { index: false, follow: false },
};

export default function PropertySubmissionLayout({ children }: { children: React.ReactNode }) {
  return children;
}
