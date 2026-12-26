import type { Metadata } from 'next';
import { Inter, JetBrains_Mono, Noto_Sans_Bengali } from 'next/font/google';
import { FeedbackFooter } from '@/features/feedback/components/FeedbackFooter';
import { StoreProvider } from '@/store/StoreProvider';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const notoSansBengali = Noto_Sans_Bengali({
  subsets: ['bengali'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-bengali',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'চাকরি প্রস্তুতি | বাংলাদেশ চাকরি ও বিসিএস পরীক্ষা প্রস্তুতি',
  description:
    'বিসিএস, সাব-ইন্সপেক্টর, ব্যাংক ও সরকারি চাকরির পরীক্ষার বিগত প্রশ্ন অনুশীলন, ডেইলি টাস্ক, ফোকাস প্ল্যান ও মক টেস্ট প্ল্যাটফর্ম।',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="bn"
      className={`${inter.variable} ${notoSansBengali.variable} ${jetbrainsMono.variable}`}
    >
      <body>
        <StoreProvider>
          {children}
          <FeedbackFooter />
        </StoreProvider>
      </body>
    </html>
  );
}
