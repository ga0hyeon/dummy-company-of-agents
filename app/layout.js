import "./globals.css";

export const metadata = {
  title: "Persona Company Simulator",
  description: "월 단위 페르소나 의사결정 IT 회사 시뮬레이터",
};

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
