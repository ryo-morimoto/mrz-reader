import { useCallback, useEffect, useMemo, useState } from "react";

export type CameraStatus = "idle" | "requesting" | "ready" | "error";

interface UseCameraOptions {
  idealResolution?: {
    width: number;
    height: number;
  };
}

interface UseCameraResult {
  status: CameraStatus;
  stream: MediaStream | null;
  error: string | null;
  start: () => Promise<MediaStream | null>;
  stop: () => void;
}

export function useCamera(options?: UseCameraOptions): UseCameraResult {
  const [status, setStatus] = useState<CameraStatus>("idle");
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const preferredConstraints = useMemo(() => {
    const base: MediaTrackConstraints = {
      facingMode: { ideal: "environment" },
    };
    if (options?.idealResolution) {
      base.width = { ideal: options.idealResolution.width };
      base.height = { ideal: options.idealResolution.height };
    }
    return base;
  }, [options?.idealResolution?.height, options?.idealResolution?.width]);

  const stopTracks = useCallback(() => {
    if (!stream) {
      return;
    }
    stream.getTracks().forEach((track) => {
      track.stop();
    });
  }, [stream]);

  const start = useCallback(async (): Promise<MediaStream | null> => {
    if (typeof window !== "undefined" && !window.isSecureContext) {
      setError(
        "httpsでアクセスするとカメラを利用できます。アドレスバーの接頭辞をご確認ください。",
      );
      setStatus("error");
      return null;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError("カメラ機能を利用できない端末です。対応ブラウザをご確認ください。");
      setStatus("error");
      return null;
    }
    setStatus("requesting");
    setError(null);
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: preferredConstraints,
        audio: false,
      });
      setStream(mediaStream);
      setStatus("ready");
      return mediaStream;
    } catch (err) {
      console.error("getUserMedia error:", err);
      let errorMessage = "カメラを初期化できませんでした。デバイスやブラウザの設定をご確認ください。";

      if (err instanceof DOMException) {
        switch (err.name) {
          case "NotAllowedError":
            errorMessage = "カメラへのアクセスが許可されませんでした。端末の設定でアクセスを許可してください。";
            break;
          case "NotFoundError":
            errorMessage = "カメラデバイスが見つかりませんでした。カメラが接続されているか確認してください。";
            break;
          case "NotReadableError":
            errorMessage = "カメラが他のアプリケーションで使用中です。他のアプリを閉じてから再試行してください。";
            break;
          case "OverconstrainedError":
            errorMessage = "要求された解像度がサポートされていません。";
            break;
          case "SecurityError":
            errorMessage = "セキュリティ上の理由でカメラにアクセスできません。HTTPSで接続しているか確認してください。";
            break;
          case "AbortError":
            errorMessage = "カメラの起動が中断されました。再度お試しください。";
            break;
        }
      }

      setError(errorMessage);
      setStatus("error");
      return null;
    }
  }, [preferredConstraints]);

  const stop = useCallback(() => {
    stopTracks();
    setStream(null);
    setStatus("idle");
  }, [stopTracks]);

  useEffect(
    () => () => {
      stopTracks();
    },
    [stopTracks],
  );

  return {
    status,
    stream,
    error,
    start,
    stop,
  };
}
