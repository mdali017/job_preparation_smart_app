import type { Metadata } from 'next';
import { FeedbackFooter } from '@/features/feedback/components/FeedbackFooter';
import { StoreProvider } from '@/store/StoreProvider';
import { inter, jetbrainsMono, notoSansBengali } from './fonts';
import './globals.css';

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
