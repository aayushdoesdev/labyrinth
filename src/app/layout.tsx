import type { Metadata, Viewport } from "next"
import { Bricolage_Grotesque, JetBrains_Mono } from "next/font/google"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { hideAmountsBootScript } from "@/components/hide-amounts"
import "./globals.css"

const display = Bricolage_Grotesque({
  variable: "--font-display",
  subsets: ["latin"],
  axes: ["opsz", "wdth"],
})

const figures = JetBrains_Mono({
  variable: "--font-figures",
  subsets: ["latin"],
})

export const metadata: Metadata = {
  title: { default: "Labyrinth", template: "%s · Labyrinth" },
  description: "My money: balance, what's coming up, and where it goes.",
  appleWebApp: { capable: true, title: "Labyrinth", statusBarStyle: "black-translucent" },
}

export const viewport: Viewport = {
  themeColor: "#12110e",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" suppressHydrationWarning className={`dark ${display.variable} ${figures.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: hideAmountsBootScript }} />
      </head>
      <body className="min-h-full" suppressHydrationWarning>
        <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
        <Toaster position="top-center" />
      </body>
    </html>
  )
}
