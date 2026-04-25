import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'ProPresenter Slide Builder',
  description: 'Build and export ProPresenter 7 .pro files',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
