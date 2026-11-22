import type { Metadata } from 'next';

// Páginas de cuenta: fuera de los buscadores, igual que /admin.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function LayoutCuenta({ children }: { children: React.ReactNode }) {
  return children;
}
