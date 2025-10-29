import { useCallback, useRef, useState } from "react";
import {
  PSM,
  createWorker,
  type LoggerMessage,
  type RecognizeResult,
  type Worker,
} from "tesseract.js";

export type WorkerStatus =
  | "idle"
  | "loading"
  | "ready"
  | "processing"
  | "error";

interface RecognizeOptions {
  onProgress?: (progress: number, status: string) => void;
}

export function useMrzWorker() {
  const workerRef = useRef<Worker | null>(null);
  const progressCallbackRef =
    useRef<RecognizeOptions["onProgress"] | null>(null);
  const [status, setStatus] = useState<WorkerStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  const ensureWorker = useCallback(async (): Promise<Worker> => {
    if (workerRef.current) {
      return workerRef.current;
    }

    setStatus("loading");
    setError(null);

    const worker = await createWorker(undefined, undefined, {
      logger: (message: LoggerMessage) => {
        if (
          typeof message.progress === "number" &&
          progressCallbackRef.current
        ) {
          progressCallbackRef.current(message.progress, message.status);
        }
      },
    });

    await worker.reinitialize("ocrb");
    await worker.setParameters({
      tessedit_pageseg_mode: PSM.SINGLE_LINE,
      tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZ<0123456789",
      preserve_interword_spaces: "1",
    });

    workerRef.current = worker;
    setStatus("ready");
    return worker;
  }, []);

  const recognize = useCallback(
    async (
      image: Parameters<Worker["recognize"]>[0],
      options?: RecognizeOptions,
    ): Promise<RecognizeResult> => {
      const worker = await ensureWorker();
      progressCallbackRef.current = options?.onProgress ?? null;
      setStatus("processing");
      try {
        const result = await worker.recognize(image);
        setStatus("ready");
        return result;
      } catch (err) {
        setStatus("error");
        setError(
          err instanceof Error
            ? err.message
            : "OCR処理中にエラーが発生しました。",
        );
        throw err;
      } finally {
        progressCallbackRef.current = null;
      }
    },
    [ensureWorker],
  );

  const terminate = useCallback(async () => {
    if (workerRef.current) {
      await workerRef.current.terminate();
    }
    workerRef.current = null;
    setStatus("idle");
  }, []);

  return {
    status,
    error,
    recognize,
    terminate,
  };
}
