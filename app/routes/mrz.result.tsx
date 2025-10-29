import type { JSX } from "react";
import type { MetaFunction } from "react-router";

import ResultPage from "../mrz/ResultPage";

export const meta: MetaFunction = () => [
  { title: "MRZリーダー | 結果" },
];

export default function MrzResultRoute(): JSX.Element {
  return <ResultPage />;
}
