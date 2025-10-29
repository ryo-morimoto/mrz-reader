import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useReducer,
} from "react";
import type { JSX, ReactNode } from "react";

export interface CapturedStill {
  blob: Blob;
  objectUrl: string;
  capturedAt: number;
}

export type OcrStatus = "idle" | "running" | "success" | "error";

export interface OcrProgress {
  status: OcrStatus;
  percent: number;
  message?: string;
}

export interface MrzLines {
  line1: string;
  line2: string;
}

export interface PassportData {
  documentType: string;
  issuingCountry: string;
  lastName: string;
  firstName: string;
  passportNumber: string;
  nationality: string;
  dateOfBirth: string;
  sex: string;
  expirationDate: string;
  personalNumber: string;
}

export interface CheckDigitResult {
  target: keyof PassportData | "mrzLine1" | "mrzLine2" | "composite";
  valid: boolean;
  expected: string;
  actual: string;
  reason?: string;
}

export interface MrzOcrResult {
  lines?: MrzLines;
  rawText: string;
  passportData?: PassportData;
  checks: CheckDigitResult[];
  error?: string;
  croppedObjectUrl?: string;
}

interface MrzSessionState {
  capturedStill?: CapturedStill;
  ocrProgress: OcrProgress;
  ocrResult?: MrzOcrResult;
}

type MrzSessionAction =
  | { type: "SET_CAPTURED_STILL"; payload: CapturedStill }
  | { type: "CLEAR_CAPTURED_STILL" }
  | { type: "OCR_STARTED" }
  | { type: "OCR_PROGRESS"; payload: Pick<OcrProgress, "percent" | "message"> }
  | { type: "OCR_SUCCESS"; payload: MrzOcrResult }
  | { type: "OCR_FAILURE"; payload: string }
  | { type: "RESET_SESSION" };

const DEFAULT_STATE: MrzSessionState = {
  ocrProgress: { status: "idle", percent: 0 },
};

function reducer(state: MrzSessionState, action: MrzSessionAction): MrzSessionState {
  switch (action.type) {
    case "SET_CAPTURED_STILL": {
      return {
        ...state,
        capturedStill: action.payload,
        ocrResult: undefined,
        ocrProgress: { status: "idle", percent: 0 },
      };
    }
    case "CLEAR_CAPTURED_STILL": {
      return {
        ...state,
        capturedStill: undefined,
      };
    }
    case "OCR_STARTED": {
      return {
        ...state,
        ocrProgress: { status: "running", percent: 0 },
        ocrResult: undefined,
      };
    }
    case "OCR_PROGRESS": {
      return {
        ...state,
        ocrProgress: {
          status: "running",
          percent: action.payload.percent,
          message: action.payload.message,
        },
      };
    }
    case "OCR_SUCCESS": {
      return {
        ...state,
        ocrProgress: { status: "success", percent: 1 },
        ocrResult: action.payload,
      };
    }
    case "OCR_FAILURE": {
      return {
        ...state,
        ocrProgress: { status: "error", percent: 1, message: action.payload },
        ocrResult: {
          rawText: "",
          checks: [],
          error: action.payload,
        },
      };
    }
    case "RESET_SESSION": {
      return DEFAULT_STATE;
    }
    default: {
      return state;
    }
  }
}

interface MrzSessionContextValue extends MrzSessionState {
  setCapturedStill: (payload: CapturedStill) => void;
  clearCapturedStill: () => void;
  setOcrStarted: () => void;
  setOcrProgress: (percent: number, message?: string) => void;
  setOcrSuccess: (result: MrzOcrResult) => void;
  setOcrFailure: (message: string) => void;
  resetSession: () => void;
}

const MrzSessionContext = createContext<MrzSessionContextValue | undefined>(
  undefined,
);

export function MrzSessionProvider({
  children,
}: {
  children: ReactNode;
}): JSX.Element {
  const [state, dispatch] = useReducer(reducer, DEFAULT_STATE);

  const setCapturedStill = useCallback(
    (payload: CapturedStill) => {
      dispatch({ type: "SET_CAPTURED_STILL", payload });
    },
    [dispatch],
  );

  const clearCapturedStill = useCallback(() => {
    dispatch({ type: "CLEAR_CAPTURED_STILL" });
  }, [dispatch]);

  const setOcrStarted = useCallback(() => {
    dispatch({ type: "OCR_STARTED" });
  }, [dispatch]);

  const setOcrProgress = useCallback(
    (percent: number, message?: string) => {
      dispatch({ type: "OCR_PROGRESS", payload: { percent, message } });
    },
    [dispatch],
  );

  const setOcrSuccess = useCallback(
    (result: MrzOcrResult) => {
      dispatch({ type: "OCR_SUCCESS", payload: result });
    },
    [dispatch],
  );

  const setOcrFailure = useCallback(
    (message: string) => {
      dispatch({ type: "OCR_FAILURE", payload: message });
    },
    [dispatch],
  );

  const resetSession = useCallback(() => {
    dispatch({ type: "RESET_SESSION" });
  }, [dispatch]);

  const value = useMemo<MrzSessionContextValue>(
    () => ({
      ...state,
      setCapturedStill,
      clearCapturedStill,
      setOcrStarted,
      setOcrProgress,
      setOcrSuccess,
      setOcrFailure,
      resetSession,
    }),
    [
      state,
      setCapturedStill,
      clearCapturedStill,
      setOcrStarted,
      setOcrProgress,
      setOcrSuccess,
      setOcrFailure,
      resetSession,
    ],
  );

  return (
    <MrzSessionContext.Provider value={value}>
      {children}
    </MrzSessionContext.Provider>
  );
}

export function useMrzSession(): MrzSessionContextValue {
  const ctx = useContext(MrzSessionContext);
  if (!ctx) {
    throw new Error("MrzSessionProviderの外部でuseMrzSessionが呼ばれました。");
  }
  return ctx;
}
