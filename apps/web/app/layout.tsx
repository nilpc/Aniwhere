import "./viewport.css";
import type { ReactNode } from "react";
export const metadata = { title: "Aniwhere | Discover anime" };
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="/site.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}
