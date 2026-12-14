import type { Metadata } from 'next'
import { Archivo, DM_Mono, Hanken_Grotesk } from 'next/font/google'
import './globals.css'

const display = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--f-display' })
const body = Hanken_Grotesk({ subsets: ['latin'], variable: '--f-body' })
const mono = DM_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--f-mono' })

export const metadata: Metadata = {
  title: 'Travel Booking Agent',
  description: 'Find flights and hotels with AI',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  )
}
