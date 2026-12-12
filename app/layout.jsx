import './globals.css';
import 'driver.js/dist/driver.css';
import { Heebo } from 'next/font/google';
import Header from '@/components/Header';
import HelpButton from '@/components/HelpButton';

const heebo = Heebo({ subsets: ['hebrew', 'latin'], variable: '--font-heebo', display: 'swap' });

export const metadata = {
  title: 'יד למורה — דפי עבודה, מבחנים ותמונות ב‑AI',
  description: 'אתר פשוט למורות ולגננות: מכינים דפי עבודה, מבחנים, דפי צביעה, תמונות וסרטונים בעזרת בינה מלאכותית — בלי ידע טכני.',
};

export const viewport = { themeColor: '#f97316' };

export default function RootLayout({ children }) {
  return (
    <html lang="he" dir="rtl" className={heebo.variable}>
      <body className="min-h-screen font-sans antialiased">
        <Header />
        <main className="mx-auto max-w-6xl px-4 pb-24 pt-6">{children}</main>
        <footer className="no-print border-t border-gray-100 py-6 text-center text-sm text-gray-500">
          יד למורה · כרגע בחינם לכולן · תוכן שנוצר ב‑AI — כדאי לעבור עליו לפני שמחלקים
        </footer>
        <HelpButton />
      </body>
    </html>
  );
}
