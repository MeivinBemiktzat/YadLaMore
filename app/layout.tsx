import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
// Fonts are bundled with the site: nothing is loaded from other domains.
import '@fontsource-variable/assistant/wght.css';
import '@fontsource/suez-one/400.css';
import '@fontsource/frank-ruhl-libre/400.css';
import 'driver.js/dist/driver.css';
import './globals.css';
import { Header } from '@/components/Header';
import { IdleHelp } from '@/components/IdleHelp';

export const metadata: Metadata = {
  title: { default: 'יד למורה', template: '%s | יד למורה' },
  description: 'דפי עבודה, מבחנים, כרטיסיות, סיפורים ותמונות לכיתה. אתה אומר מה צריך, והדף מוכן להדפסה.',
};
export const viewport: Viewport = { themeColor: '#eaeff7' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="he" dir="rtl">
      <body className="print-path">
        <Header />
        {children}
        <IdleHelp />
      </body>
    </html>
  );
}
