import type {
  CheckDigitResult,
  MrzLines,
  PassportData,
} from "../../mrz-session/context";

interface ParseSuccess {
  lines: MrzLines;
  passportData: PassportData;
  checks: CheckDigitResult[];
}

export type ParseResult =
  | { ok: true; data: ParseSuccess }
  | { ok: false; error: string };

const CHECK_WEIGHTS = [7, 3, 1] as const;

const CHECK_CHAR_WHITELIST =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZ<0123456789".split("");

function sanitizeLine(line: string): string {
  const normalized = line.replace(/[^A-Z0-9<]/g, "");
  return normalized.padEnd(44, "<").slice(0, 44);
}

function extractLines(
  rawText: string,
): { ok: true; lines: MrzLines } | { ok: false; error: string } {
  const cleanedLines = rawText
    .toUpperCase()
    .replace(/\r/g, "")
    .split("\n")
    .map((line) => sanitizeLine(line))
    .filter((line) => line.trim().length > 0);

  if (cleanedLines.length >= 2) {
    const [line1, line2] = cleanedLines;
    return { ok: true, lines: { line1, line2 } };
  }

  const condensed = rawText
    .toUpperCase()
    .replace(/[^A-Z0-9<]/g, "");

  if (condensed.length < 88) {
    return {
      ok: false,
      error: "MRZの2行を特定できませんでした。写真の枠内に2行が収まっているか確認してください。",
    };
  }

  const line1 = sanitizeLine(condensed.slice(0, 44));
  const line2 = sanitizeLine(condensed.slice(44, 88));
  return { ok: true, lines: { line1, line2 } };
}

function charToValue(char: string): number {
  if (char === "<") {
    return 0;
  }
  if (/[0-9]/.test(char)) {
    return Number(char);
  }
  const code = char.charCodeAt(0);
  if (code >= 65 && code <= 90) {
    return code - 55; // A -> 10
  }
  return 0;
}

function computeCheckDigit(value: string): string {
  let sum = 0;
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];
    const weight = CHECK_WEIGHTS[i % CHECK_WEIGHTS.length];
    sum += charToValue(char) * weight;
  }
  return String(sum % 10);
}

function formatField(value: string): string {
  return value.replace(/<+/g, " ").trim();
}

function parseNames(raw: string): { lastName: string; firstName: string } {
  const [surnameSection, givenSection] = raw.split("<<");
  const lastName = formatField(surnameSection ?? "");
  const firstName = formatField((givenSection ?? "").replace(/<+/g, " "));
  return {
    lastName,
    firstName,
  };
}

function resolveDate(value: string, mode: "birth" | "expiry"): string {
  if (!/^[0-9<]{6}$/.test(value) || value.includes("<")) {
    return "";
  }
  const yearPart = Number(value.slice(0, 2));
  const monthPart = Number(value.slice(2, 4));
  const dayPart = Number(value.slice(4, 6));

  if (monthPart === 0 || monthPart > 12 || dayPart === 0 || dayPart > 31) {
    return "";
  }

  const now = new Date();
  const currentYear = now.getFullYear() % 100;
  let century = 2000;

  if (mode === "birth") {
    century = yearPart <= currentYear + 10 ? 2000 : 1900;
  } else {
    century = yearPart >= currentYear - 20 ? 2000 : 1900;
  }

  const fullYear = century + yearPart;
  const month = String(monthPart).padStart(2, "0");
  const day = String(dayPart).padStart(2, "0");
  return `${fullYear}-${month}-${day}`;
}

function validateCheckDigit(
  target: keyof PassportData | "mrzLine1" | "mrzLine2" | "composite",
  value: string,
  checkDigit: string,
  reasonIfInvalid?: string,
): CheckDigitResult {
  const expected = computeCheckDigit(value);
  const valid = expected === checkDigit;
  return {
    target,
    valid,
    expected,
    actual: checkDigit,
    reason: valid ? undefined : reasonIfInvalid,
  };
}

export function parseMrz(rawText: string): ParseResult {
  if (!rawText || rawText.trim().length === 0) {
    return {
      ok: false,
      error: "OCR結果が空でした。撮影画像がブレていないかご確認ください。",
    };
  }

  const linesResult = extractLines(rawText);
  if (!linesResult.ok) {
    return linesResult;
  }

  const { line1, line2 } = linesResult.lines;

  if (
    ![line1, line2].every((line) =>
      [...line].every((char) => CHECK_CHAR_WHITELIST.includes(char)),
    )
  ) {
    return {
      ok: false,
      error:
        "許可されていない文字が含まれています。枠内にMRZ以外の文字が入っていないかご確認ください。",
    };
  }

  const documentType = formatField(line1.slice(0, 2));
  const issuingCountry = formatField(line1.slice(2, 5));
  const nameSection = line1.slice(5);
  const { lastName, firstName } = parseNames(nameSection);

  const passportNumber = line2.slice(0, 9);
  const passportNumberCheck = line2.slice(9, 10);
  const nationality = formatField(line2.slice(10, 13));
  const birthDate = line2.slice(13, 19);
  const birthDateCheck = line2.slice(19, 20);
  const sex = line2.slice(20, 21).replace("<", "X");
  const expiryDate = line2.slice(21, 27);
  const expiryDateCheck = line2.slice(27, 28);
  const personalNumber = line2.slice(28, 42);
  const personalNumberCheck = line2.slice(42, 43);
  const compositeCheckDigit = line2.slice(43, 44);

  const passportNumberClean = passportNumber.replace(/</g, "");
  const personalNumberClean = personalNumber.replace(/</g, "");

  const passportData: PassportData = {
    documentType,
    issuingCountry,
    lastName,
    firstName,
    passportNumber: passportNumberClean,
    nationality,
    dateOfBirth: resolveDate(birthDate, "birth"),
    sex,
    expirationDate: resolveDate(expiryDate, "expiry"),
    personalNumber: personalNumberClean,
  };

  const checks: CheckDigitResult[] = [];
  checks.push(
    validateCheckDigit("passportNumber", passportNumber, passportNumberCheck),
  );
  checks.push(
    validateCheckDigit("dateOfBirth", birthDate, birthDateCheck, "生年月日が正しく読み取られていない可能性があります。"),
  );
  checks.push(
    validateCheckDigit(
      "expirationDate",
      expiryDate,
      expiryDateCheck,
      "有効期限が正しく読み取られていない可能性があります。",
    ),
  );
  checks.push(
    validateCheckDigit(
      "personalNumber",
      personalNumber,
      personalNumberCheck,
      "個人番号が正しく読み取られていない可能性があります。",
    ),
  );

  const compositeValue =
    passportNumber +
    passportNumberCheck +
    birthDate +
    birthDateCheck +
    expiryDate +
    expiryDateCheck +
    personalNumber +
    personalNumberCheck;

  checks.push(
    validateCheckDigit(
      "composite",
      compositeValue,
      compositeCheckDigit,
      "複合チェックディジットが一致しません。",
    ),
  );

  return {
    ok: true,
    data: {
      lines: { line1, line2 },
      passportData,
      checks,
    },
  };
}
