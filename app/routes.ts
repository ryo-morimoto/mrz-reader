import { route, type RouteConfig } from "@react-router/dev/routes";

const routes = [
  route("/", "./routes/landing.tsx"),
  route("/mrz", "./routes/mrz.tsx", { id: "mrz-root" }, [
    route("result", "./routes/mrz.result.tsx", { id: "mrz-result" }),
  ]),
] satisfies RouteConfig;

export default routes;
