import type { JSX } from "react";
import { useEffect } from "react";
import { Link, useNavigate } from "react-router";

import { useMrzSession } from "../mrz-session/context";
import type { CheckDigitResult } from "../mrz-session/context";

function formatDate(value: string): string {
  if (!value) {
    return "—";
  }
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) {
    return value;
  }
  return `${year}年${month}月${day}日`;
}

function formatSex(value: string): string {
  switch (value) {
    case "M":
      return "男性 (M)";
    case "F":
      return "女性 (F)";
    case "X":
      return "不明/その他 (X)";
    default:
      return value ? `${value} (不明)` : "—";
  }
}

function overallStatus(checks: { valid: boolean }[]): {
  label: string;
  tone: "success" | "warning";
} {
  if (checks.length === 0) {
    return {
      label: "チェック結果が不足しています",
      tone: "warning",
    };
  }
  const allValid = checks.every((check) => check.valid);
  return allValid
    ? { label: "すべてのチェックディジットが一致しました", tone: "success" }
    : { label: "一部のチェックディジットが一致しません", tone: "warning" };
}

const CHECK_LABELS: Record<CheckDigitResult["target"], string> = {
  passportNumber: "旅券番号",
  issuingCountry: "発行国",
  documentType: "文書種別",
  lastName: "姓",
  firstName: "名",
  nationality: "国籍",
  dateOfBirth: "生年月日",
  sex: "性別",
  expirationDate: "有効期限",
  personalNumber: "個人番号",
  mrzLine1: "MRZ 行1",
  mrzLine2: "MRZ 行2",
  composite: "複合チェック",
};

function resolveCheckLabel(target: CheckDigitResult["target"]): string {
  return CHECK_LABELS[target] ?? target;
}

export default function ResultPage(): JSX.Element {
  const { ocrResult, capturedStill, resetSession } = useMrzSession();
  const navigate = useNavigate();

  useEffect(() => {
    if (!ocrResult) {
      navigate("/mrz");
    }
  }, [navigate, ocrResult]);

  if (!ocrResult) {
    return (
      <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-6 px-6 py-16 text-center text-slate-200">
        <h1 className="text-3xl font-semibold text-slate-50">
          解析結果が見つかりません
        </h1>
        <p className="text-base text-slate-400">
          カメラでMRZの読み取りを完了してからこの画面にアクセスしてください。
        </p>
        <Link
          to="/mrz"
          className="rounded-full bg-teal-400 px-8 py-3 text-base font-semibold text-slate-900 transition hover:bg-teal-300"
        >
          カメラに戻る
        </Link>
      </main>
    );
  }

  const { checks, passportData, lines, rawText, croppedObjectUrl, error } =
    ocrResult;
  const status = overallStatus(checks);

  const handleRestart = () => {
    if (ocrResult?.croppedObjectUrl) {
      URL.revokeObjectURL(ocrResult.croppedObjectUrl);
    }
    if (capturedStill) {
      URL.revokeObjectURL(capturedStill.objectUrl);
    }
    resetSession();
    navigate("/mrz");
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col gap-10 px-6 py-16">
      <header className="flex flex-col gap-3 text-center md:text-left">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-teal-300">
          ステップ 3 / 3
        </p>
        <h1 className="text-3xl font-semibold text-slate-50 md:text-4xl">
          OCR解析結果
        </h1>
        <p className="text-base text-slate-300 md:text-lg">
          読み取ったMRZから抽出したパスポート情報と検証結果を確認できます。
        </p>
      </header>

      {croppedObjectUrl ? (
        <section className="mx-auto w-full max-w-2xl overflow-hidden rounded-3xl border border-slate-800 bg-slate-900/40">
          <img
            src={croppedObjectUrl}
            alt="MRZ切り抜き画像"
            className="h-full w-full object-cover"
          />
        </section>
      ) : null}

      <section
        className={`rounded-3xl border px-6 py-6 text-center md:text-left ${
          status.tone === "success"
            ? "border-teal-500/40 bg-teal-500/10 text-teal-200"
            : "border-amber-400/40 bg-amber-500/10 text-amber-100"
        }`}
      >
        <p className="text-sm uppercase tracking-[0.25em]">
          チェックディジット
        </p>
        <p className="mt-3 text-2xl font-semibold">{status.label}</p>
      </section>

      {error ? (
        <section className="rounded-3xl border border-red-500/40 bg-red-500/10 px-6 py-6 text-slate-100">
          <h2 className="text-xl font-semibold text-red-200">
            解析結果に問題がありました
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-red-100">{error}</p>
        </section>
      ) : null}

      {passportData ? (
        <section className="grid gap-6 md:grid-cols-2 md:gap-8">
          <div className="rounded-3xl border border-slate-800 bg-slate-900/40 p-6">
            <h2 className="text-lg font-semibold text-slate-100">
              パスポート情報
            </h2>
            <dl className="mt-4 space-y-3 text-sm text-slate-300">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-400">文書種別</dt>
                <dd className="font-semibold text-slate-100">
                  {passportData.documentType || "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-400">発行国</dt>
                <dd className="font-semibold text-slate-100">
                  {passportData.issuingCountry || "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-400">姓</dt>
                <dd className="font-semibold text-slate-100">
                  {passportData.lastName || "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-400">名</dt>
                <dd className="font-semibold text-slate-100">
                  {passportData.firstName || "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-400">旅券番号</dt>
                <dd className="font-semibold text-slate-100">
                  {passportData.passportNumber || "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-400">国籍</dt>
                <dd className="font-semibold text-slate-100">
                  {passportData.nationality || "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-400">生年月日</dt>
                <dd className="font-semibold text-slate-100">
                  {formatDate(passportData.dateOfBirth)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-400">性別</dt>
                <dd className="font-semibold text-slate-100">
                  {formatSex(passportData.sex)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-400">有効期限</dt>
                <dd className="font-semibold text-slate-100">
                  {formatDate(passportData.expirationDate)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-400">個人番号</dt>
                <dd className="font-semibold text-slate-100">
                  {passportData.personalNumber || "—"}
                </dd>
              </div>
            </dl>
          </div>
          <div className="rounded-3xl border border-slate-800 bg-slate-900/40 p-6">
            <h2 className="text-lg font-semibold text-slate-100">
              チェックディジット詳細
            </h2>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-slate-300">
              {checks.map((check) => (
                <li
                  key={check.target}
                  className={`flex flex-col rounded-2xl border px-4 py-3 ${
                    check.valid
                      ? "border-teal-500/50 bg-teal-500/10 text-teal-100"
                      : "border-amber-500/50 bg-amber-500/10 text-amber-50"
                  }`}
                >
                  <span className="text-xs uppercase tracking-widest text-slate-200">
                    {resolveCheckLabel(check.target)}
                  </span>
                  <span className="mt-1 text-base font-semibold">
                    {check.valid ? "一致" : "不一致"}
                  </span>
                  {!check.valid ? (
                    <span className="mt-2 text-xs text-amber-100">
                      {check.reason ??
                        `期待値: ${check.expected} / 読み取り: ${check.actual}`}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {lines ? (
        <section className="rounded-3xl border border-slate-800 bg-slate-900/40 p-6 text-slate-200">
          <h2 className="text-lg font-semibold text-slate-100">
            正規化されたMRZ文字列
          </h2>
          <div className="mt-4 space-y-2 font-mono text-sm">
            <p>{lines.line1}</p>
            <p>{lines.line2}</p>
          </div>
        </section>
      ) : null}

      <section className="rounded-3xl border border-slate-800 bg-slate-900/40 p-6">
        <h2 className="text-lg font-semibold text-slate-100">
          生のOCRテキスト
        </h2>
        <pre className="mt-4 whitespace-pre-wrap break-words rounded-2xl border border-slate-800 bg-slate-950/60 p-4 text-sm text-slate-300">
          {rawText.trim() || "（テキストがありません）"}
        </pre>
      </section>

      <div className="mt-4 flex flex-col gap-3 md:flex-row md:justify-end">
        <button
          type="button"
          className="rounded-full bg-teal-400 px-8 py-3 text-base font-semibold text-slate-900 transition hover:bg-teal-300"
          onClick={handleRestart}
        >
          新しく読み取る
        </button>
        <Link
          to="/mrz"
          className="rounded-full border border-slate-700 px-8 py-3 text-base font-semibold text-slate-200 transition hover:border-slate-500 hover:text-slate-50"
        >
          カメラに戻る
        </Link>
      </div>
    </main>
  );
}
