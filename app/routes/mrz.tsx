import type { JSX } from "react";
import type { MetaFunction } from "react-router";

import CameraPage from "../mrz/CameraPage";

export const meta: MetaFunction = () => [
  { title: "MRZリーダー | カメラ" },
];

export default function MrzRoute(): JSX.Element {
  return <CameraPage />;
}
