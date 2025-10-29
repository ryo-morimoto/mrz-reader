import type { JSX } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";

import {
  type CapturedStill,
  useMrzSession,
} from "../mrz-session/context";
import { useCamera } from "./hooks/useCamera";
import { parseMrz } from "./parser/mrzParser";
import { useMrzWorker } from "./useMrzWorker";

interface CaptureError {
  message: string;
}

async function captureFrame(video: HTMLVideoElement): Promise<CapturedStill> {
  if (video.videoWidth === 0 || video.videoHeight === 0) {
    throw new Error("映像がまだ初期化されていません。");
  }

const canvas = document.createElement("canvas");
canvas.width = video.videoWidth;
canvas.height = video.videoHeight;

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Canvasコンテキストを取得できませんでした。");
  }

  context.drawImage(video, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (value) => {
        if (!value) {
          reject(new Error("画像データの変換に失敗しました。"));
          return;
        }
        resolve(value);
      },
      "image/jpeg",
      0.92,
    );
  });

  const objectUrl = URL.createObjectURL(blob);

  return {
    blob,
    objectUrl,
    capturedAt: Date.now(),
  };
}

const OVERLAY_DIMENSIONS = {
  widthRatio: 0.92,
  heightRatio: 0.22,
  bottomOffsetRatio: 0.12,
} as const;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

async function createMrzCrop(
  blob: Blob,
): Promise<{ canvas: HTMLCanvasElement; objectUrl: string }> {
  const bitmap = await createImageBitmap(blob);
  const width = bitmap.width;
  const height = bitmap.height;

  const cropWidth = Math.floor(width * OVERLAY_DIMENSIONS.widthRatio);
  const cropHeight = Math.floor(height * OVERLAY_DIMENSIONS.heightRatio);
  const offsetX = Math.floor((width - cropWidth) / 2);
  const offsetY = Math.floor(
    height -
      cropHeight -
      height * OVERLAY_DIMENSIONS.bottomOffsetRatio,
  );
  const safeOffsetX = clamp(offsetX, 0, Math.max(width - cropWidth, 0));
  const safeOffsetY = clamp(offsetY, 0, Math.max(height - cropHeight, 0));

  const canvas = document.createElement("canvas");
  canvas.width = cropWidth;
  canvas.height = cropHeight;

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Canvasコンテキストを取得できませんでした。");
  }

  context.drawImage(
    bitmap,
    safeOffsetX,
    safeOffsetY,
    cropWidth,
    cropHeight,
    0,
    0,
    cropWidth,
    cropHeight,
  );

  bitmap.close();

  const cropBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (value) => {
        if (!value) {
          reject(new Error("MRZ領域の切り出しに失敗しました。"));
          return;
        }
        resolve(value);
      },
      "image/jpeg",
      0.95,
    );
  });

  const objectUrl = URL.createObjectURL(cropBlob);

  return { canvas, objectUrl };
}

function translateWorkerStatus(status: string): string {
  switch (status) {
    case "loading tesseract core":
      return "OCRエンジンを読み込み中…";
    case "initializing tesseract":
      return "OCRエンジンを初期化しています…";
    case "loading language traineddata":
      return "学習データを読み込み中…";
    case "recognizing text":
      return "文字を解析しています…";
    default:
      return "処理中…";
  }
}

function mapErrorMessage(message: string): string {
  if (message.includes("Failed to load language")) {
    return "OCR学習データを読み込めませんでした。リロードして再試行してください。";
  }
  if (message.includes("Load failed")) {
    return "カメラ画像の読み込みに失敗しました。撮り直して再試行してください。";
  }
  return `OCR処理に失敗しました: ${message}`;
}

function isIOSSafari(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua);
  const isWebKit = /WebKit/.test(ua);
  const isChrome = /CriOS/.test(ua);
  const isFirefox = /FxiOS/.test(ua);
  return isIOS && isWebKit && !isChrome && !isFirefox;
}

export default function CameraPage(): JSX.Element {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [captureError, setCaptureError] = useState<CaptureError | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [isIOS] = useState(() => isIOSSafari());
  const {
    capturedStill,
    setCapturedStill,
    clearCapturedStill,
    ocrProgress,
    ocrResult,
    setOcrStarted,
    setOcrProgress,
    setOcrSuccess,
    setOcrFailure,
  } = useMrzSession();
  const camera = useCamera({
    idealResolution: { width: 1920, height: 1080 },
  });
  const { start: requestCameraStream, stop: releaseCameraStream } = camera;
  const {
    recognize: recognizeMrz,
    terminate: terminateWorker,
  } = useMrzWorker();

  const startCameraPreview = useCallback(async () => {
    setPreviewError(null);
    const stream = await requestCameraStream();
    if (!stream) {
      return;
    }
    const video = videoRef.current;
    if (!video) {
      return;
    }

    // iOS Safari対策: video要素の属性を明示的に設定
    video.setAttribute("autoplay", "");
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");

    // iOS Safari対策: MediaStreamTrackのイベントリスナーを設定
    stream.getTracks().forEach((track) => {
      track.addEventListener("ended", () => {
        console.warn("MediaStreamTrack ended unexpectedly");
        setPreviewError(
          "カメラ映像が予期せず停止しました。他のアプリがカメラを使用している可能性があります。",
        );
      });

      track.addEventListener("mute", () => {
        console.warn("MediaStreamTrack muted");
      });
    });

    video.srcObject = stream;
    try {
      const playPromise = video.play();
      if (playPromise) {
        await playPromise;
      }
    } catch (err) {
      console.error("Video play error:", err);
      setPreviewError(
        "カメラプレビューの再生に失敗しました。プレビューをタップするか、ブラウザ設定を確認してください。",
      );
    }
  }, [requestCameraStream]);

  const stopCameraPreview = useCallback(() => {
    const video = videoRef.current;
    if (video && video.srcObject) {
      // iOS Safari対策: トラックを確実に停止してからsrcObjectをクリア
      const stream = video.srcObject as MediaStream;
      stream.getTracks().forEach((track) => {
        track.stop();
      });
      video.srcObject = null;
      video.load();
    }
    releaseCameraStream();
    setPreviewError(null);
  }, [releaseCameraStream]);

  useEffect(() => {
    return () => {
      stopCameraPreview();
      void terminateWorker();
    };
  }, [stopCameraPreview, terminateWorker]);

  const handleStartCamera = async () => {
    await startCameraPreview();
  };

  const handleCapture = async () => {
    if (!videoRef.current) {
      return;
    }
    setCaptureError(null);
    setIsCapturing(true);
    try {
      const still = await captureFrame(videoRef.current);
      if (capturedStill) {
        URL.revokeObjectURL(capturedStill.objectUrl);
      }
      setCapturedStill(still);
      stopCameraPreview();
    } catch (err) {
      setCaptureError({
        message:
          err instanceof Error
            ? err.message
            : "撮影に失敗しました。もう一度お試しください。",
      });
    } finally {
      setIsCapturing(false);
    }
  };

  const handleRetake = async () => {
    if (capturedStill) {
      URL.revokeObjectURL(capturedStill.objectUrl);
    }
    clearCapturedStill();
    await startCameraPreview();
  };

  const handleConfirm = async () => {
    if (!capturedStill || ocrProgress.status === "running") {
      return;
    }
    setOcrStarted();
    setOcrProgress(0, "OCRの準備をしています…");

    let cropUrl: string | null = null;

    try {
      const { canvas, objectUrl } = await createMrzCrop(capturedStill.blob);
      cropUrl = objectUrl;

      const result = await recognizeMrz(canvas, {
        onProgress: (progress, status) => {
          setOcrProgress(progress, translateWorkerStatus(status));
        },
      });

      const text = result.data.text ?? "";
      const parsed = parseMrz(text);

      if (!parsed.ok) {
        if (cropUrl) {
          URL.revokeObjectURL(cropUrl);
        }
        setOcrFailure(parsed.error);
        return;
      }

      if (ocrResult?.croppedObjectUrl) {
        URL.revokeObjectURL(ocrResult.croppedObjectUrl);
      }

      setOcrSuccess({
        rawText: text,
        lines: parsed.data.lines,
        passportData: parsed.data.passportData,
        checks: parsed.data.checks,
        croppedObjectUrl: cropUrl ?? undefined,
      });
      setOcrProgress(1, "解析が完了しました。");
      navigate("/mrz/result");
    } catch (err) {
      if (cropUrl) {
        URL.revokeObjectURL(cropUrl);
      }

      const message =
        err instanceof Error
          ? mapErrorMessage(err.message)
          : "OCR処理で予期しないエラーが発生しました。";
      setOcrFailure(message);
    }
  };

  return (
    <main className="relative mx-auto flex min-h-screen max-w-4xl flex-col gap-8 px-6 py-12">
      <header className="flex flex-col gap-2 text-center md:text-left">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-teal-300">
          ステップ 1 / 3
        </p>
        <h1 className="text-3xl font-semibold text-slate-50 md:text-4xl">
          パスポートのMRZを撮影
        </h1>
        <p className="text-base text-slate-300 md:text-lg">
          ガイド枠にMRZの2行が収まるように位置合わせし、静止画を撮影してください。
        </p>
      </header>

      {!capturedStill ? (
        <section className="flex flex-col gap-6 md:flex-row md:items-start md:gap-10">
          <div className="relative aspect-[3/2] w-full overflow-hidden rounded-3xl border border-slate-800 bg-slate-900">
            <video
              ref={videoRef}
              className={`h-full w-full object-cover transition-opacity duration-200 ${
                camera.stream ? "opacity-100" : "opacity-0"
              }`}
              autoPlay
              playsInline
              muted
            />
            {!camera.stream ? (
              <div className="absolute inset-0 flex items-center justify-center text-slate-500">
                {camera.status === "requesting" ? (
                  <p role="status">カメラを初期化しています…</p>
                ) : (
                  <p role="status">カメラを起動するとプレビューが表示されます。</p>
                )}
              </div>
            ) : null}
            <div className="pointer-events-none absolute inset-0 flex items-end justify-center">
              <div
                className="rounded-2xl border-4 border-teal-400/80 bg-black/30 shadow-[0_0_40px_rgba(13,148,136,0.35)]"
                style={{
                  width: `${OVERLAY_DIMENSIONS.widthRatio * 100}%`,
                  height: `${OVERLAY_DIMENSIONS.heightRatio * 100}%`,
                  marginBottom: `${OVERLAY_DIMENSIONS.bottomOffsetRatio * 100}%`,
                }}
              />
            </div>
            <div className="pointer-events-none absolute inset-x-8 bottom-8 rounded-2xl bg-slate-950/70 px-6 py-4 text-sm text-slate-200 backdrop-blur">
              <p>ポイント：</p>
              <ul className="list-inside list-disc space-y-1">
                <li>光源を背にせず、フラットな台の上で撮影</li>
                <li>枠内に2行すべてが入るように位置取り</li>
                <li>ピントが合うまで少し待ってから撮影</li>
              </ul>
            </div>
          </div>
          <aside className="flex w-full flex-col gap-4 md:w-72">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 px-5 py-4 text-sm leading-relaxed text-slate-300">
              {camera.status === "error" ? (
                <p className="text-red-300">
                  {camera.error ??
                    "カメラを利用できません。設定を確認してから再試行してください。"}
                </p>
              ) : previewError ? (
                <p className="text-red-300">{previewError}</p>
              ) : camera.status === "idle" ? (
                <p>
                  「カメラを起動」ボタンを押して、端末の背面カメラ使用を許可してください。
                  {isIOS && (
                    <span className="mt-2 block text-amber-200">
                      iOS/iPadOS端末: HTTPSでのアクセスが必要です。
                    </span>
                  )}
                </p>
              ) : camera.status === "requesting" ? (
                <p>端末からの許可ダイアログに同意するとプレビューが始まります。</p>
              ) : camera.status === "ready" ? (
                <p>映像が表示されたら枠内にMRZの2行が入るように調整してください。</p>
              ) : null}
            </div>
            {captureError ? (
              <p className="rounded-2xl border border-red-500/40 bg-red-500/10 px-5 py-3 text-sm text-red-200">
                {captureError.message}
              </p>
            ) : null}
            <div className="mt-auto flex flex-col gap-3">
              <button
                type="button"
                className="w-full rounded-full bg-teal-400 px-6 py-3 text-base font-semibold text-slate-900 transition hover:bg-teal-300 disabled:cursor-not-allowed disabled:opacity-50"
                onClick={
                  camera.status === "ready" ? handleCapture : handleStartCamera
                }
                disabled={
                  camera.status === "requesting" ||
                  camera.status === "error" ||
                  isCapturing
                }
              >
                {camera.status === "idle" || camera.status === "error"
                  ? "カメラを起動"
                  : isCapturing
                    ? "保存中…"
                    : "撮影する"}
              </button>
              <Link
                to="/"
                className="w-full rounded-full border border-slate-700 px-6 py-3 text-base font-semibold text-slate-200 transition hover:border-slate-500 hover:text-slate-50"
              >
                トップへ戻る
              </Link>
            </div>
          </aside>
        </section>
      ) : (
        <section className="flex flex-col gap-6 md:flex-row md:items-start md:gap-10">
          <div className="relative aspect-[3/2] w-full overflow-hidden rounded-3xl border border-slate-800 bg-slate-900">
            <img
              src={capturedStill.objectUrl}
              alt="撮影したMRZの静止画"
              className="h-full w-full object-cover"
            />
            <div
              className="pointer-events-none absolute inset-0 flex items-end justify-center"
            >
              <div
                className="rounded-2xl border-4 border-teal-400/80 bg-black/30 shadow-[0_0_40px_rgba(13,148,136,0.35)]"
                style={{
                  width: `${OVERLAY_DIMENSIONS.widthRatio * 100}%`,
                  height: `${OVERLAY_DIMENSIONS.heightRatio * 100}%`,
                  marginBottom: `${OVERLAY_DIMENSIONS.bottomOffsetRatio * 100}%`,
                }}
              />
            </div>
          </div>
          <aside className="flex w-full flex-col gap-4 md:w-72">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 px-5 py-4 text-sm leading-relaxed text-slate-300">
              <p>
                MRZの2行が枠内に収まっているか、文字が鮮明かを確認してください。問題なければ解析に進めます。
              </p>
            </div>
            {ocrProgress.status === "error" && ocrProgress.message ? (
              <p className="rounded-2xl border border-red-500/40 bg-red-500/10 px-5 py-3 text-sm text-red-200">
                {ocrProgress.message}
              </p>
            ) : null}
            <div className="mt-auto flex flex-col gap-3">
              <button
                type="button"
                className="w-full rounded-full bg-teal-400 px-6 py-3 text-base font-semibold text-slate-900 transition hover:bg-teal-300 disabled:cursor-not-allowed disabled:opacity-50"
                onClick={handleConfirm}
                disabled={ocrProgress.status === "running"}
              >
                {ocrProgress.status === "running" ? "解析中…" : "解析に進む"}
              </button>
              <button
                type="button"
                className="w-full rounded-full border border-slate-700 px-6 py-3 text-base font-semibold text-slate-200 transition hover:border-slate-500 hover:text-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                onClick={handleRetake}
                disabled={ocrProgress.status === "running"}
              >
                撮り直す
              </button>
            </div>
          </aside>
        </section>
      )}

      {ocrProgress.status === "running" ? (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 backdrop-blur">
          <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/80 p-8 text-center text-slate-100">
            <p className="text-base font-semibold">
              {ocrProgress.message ?? "OCRを実行しています…"}
            </p>
            <div className="mt-6 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-teal-400 transition-all"
                style={{
                  width: `${Math.round(ocrProgress.percent * 100)}%`,
                }}
              />
            </div>
            <p className="mt-4 text-sm text-slate-300">
              {Math.round(ocrProgress.percent * 100)}%
            </p>
          </div>
        </div>
      ) : null}
    </main>
  );
}
