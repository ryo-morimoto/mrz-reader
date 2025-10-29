import type { JSX } from "react";
import { Link } from "react-router";

export default function LandingHero(): JSX.Element {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-12 px-6 py-16">
      <section className="flex flex-col gap-4 text-center md:gap-6">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-slate-400">
          MRZリーダー
        </p>
        <h1 className="text-4xl font-semibold leading-tight text-slate-50 md:text-5xl">
          パスポートのMRZをブラウザだけで即座に読み取る
        </h1>
        <p className="text-lg leading-relaxed text-slate-300 md:text-xl">
          カメラ対応タブレット向けのMRZ読み取りアプリです。撮影からOCR解析まで、すべて端末内で完結します。
        </p>
      </section>
      <section className="flex flex-col items-center gap-8 md:flex-row md:justify-center md:gap-12">
        <Link
          to="/mrz"
          className="rounded-full bg-teal-400 px-8 py-3 text-base font-semibold text-slate-900 transition hover:bg-teal-300 md:text-lg"
        >
          MRZ読み取りを開始
        </Link>
        <div className="max-w-md text-left text-sm leading-relaxed text-slate-300 md:text-base">
          <p>準備するもの：</p>
          <ul className="list-inside list-disc space-y-1">
            <li>TD3形式（2行・44文字）のパスポート</li>
            <li>背面カメラ搭載タブレット</li>
            <li>十分な照明と反射の少ない撮影環境</li>
          </ul>
        </div>
      </section>
      <section className="grid gap-6 rounded-3xl border border-slate-800 bg-slate-900/40 p-8 text-left md:grid-cols-3 md:gap-8">
        <div>
          <h2 className="text-xl font-semibold text-slate-100">撮影</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            ガイド枠にMRZの2行を収め、ブレないように撮影します。撮影後に静止画を確認してから解析に進みます。
          </p>
        </div>
        <div>
          <h2 className="text-xl font-semibold text-slate-100">解析</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            ブラウザ内でTesseract.jsがMRZ領域を解析し、チェックディジットも計算します。処理状況は進捗バーで確認できます。
          </p>
        </div>
        <div>
          <h2 className="text-xl font-semibold text-slate-100">結果確認</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            解読されたパスポート情報、MRZ文字列、検証結果を一目で確認できます。撮影し直しもすぐに行えます。
          </p>
        </div>
      </section>
    </main>
  );
}
