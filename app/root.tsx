import type { LinksFunction, MetaFunction } from "react-router";
import type { JSX } from "react";
import { Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";

import stylesheet from "./app.css?url";
import { MrzSessionProvider } from "./mrz-session/context";

export const meta: MetaFunction = () => [
  { charSet: "utf-8" },
  { name: "viewport", content: "width=device-width,initial-scale=1" },
  { title: "MRZリーダー | パスポート読み取り" },
  {
    name: "description",
    content:
      "タブレット向けのパスポートMRZ読み取りアプリ。カメラで撮影し、ブラウザ内で解析。",
  },
];

export const links: LinksFunction = () => [
  { rel: "stylesheet", href: stylesheet },
];

export default function Root(): JSX.Element {
  return (
    <html lang="ja" className="bg-slate-950 text-slate-100">
      <head>
        <Meta />
        <Links />
      </head>
      <body className="min-h-full bg-slate-950 text-slate-100 antialiased">
        <MrzSessionProvider>
          <Outlet />
        </MrzSessionProvider>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}
