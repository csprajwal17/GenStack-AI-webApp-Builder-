
import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { Toaster } from "@/components/ui/toaster";
import { cn } from '@/lib/utils'; // Import cn utility

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
  // Optional: Add display swap for better performance
  display: 'swap',
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
   // Optional: Add display swap for better performance
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'PromptCraft Site',
  description: 'Build full-stack websites with a prompt',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // Apply dark theme by default, suppress hydration warning
    <html lang="en" className="dark" suppressHydrationWarning>
       {/* Use cn to apply font variables and base classes */}
      <body className={cn(
        "min-h-screen bg-background font-sans antialiased", // Use font-sans as base
        geistSans.variable,
        geistMono.variable
      )}>
        {children}
        <Toaster />
      </body>
    </html>
  );
}

    