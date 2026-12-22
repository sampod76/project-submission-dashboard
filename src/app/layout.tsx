import { ThemeProvider } from "@/components/theme-context";
import ImagePreloads from "@/components/shared/image-preloads";

import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "sonner";
import { Metadata } from "next";
import ReduxProvider from "@/provider/redux-provider";
import "../styles/globals.css";

export const metadata: Metadata = {
  title: "Project Submission Dashboard",
  description:
    "Project submission and management dashboard for administrators, mentors, and students.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <ImagePreloads />
      </head>
      <body className="custom-sidebar-menu" suppressHydrationWarning>
        <ReduxProvider>
          <ThemeProvider>
            <TooltipProvider delayDuration={250}>
              {children}
              <Toaster richColors position="top-right" />
            </TooltipProvider>
          </ThemeProvider>
        </ReduxProvider>
      </body>
    </html>
  );
}
