import type { JSX } from "react";
import type { MetaFunction } from "react-router";

import LandingHero from "../welcome/LandingHero";

export const meta: MetaFunction = () => [
  {
    title: "MRZリーダー | トップ",
  },
];

export default function LandingRoute(): JSX.Element {
  return <LandingHero />;
}
