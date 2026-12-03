import './globals.css';
export const metadata = { title: { default: 'Nexus Jur', template: '%s · Nexus Jur' }, description: 'Plataforma de gestão para escritórios de advocacia.' };
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#4A1028' };
export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
