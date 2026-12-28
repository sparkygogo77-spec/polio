import { CarFront } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";

/* The page and its Three.js cars load strictly on demand (`tests/route-split.mjs`). */
const VehiclesPage = dynamic<RouteProps>(
  () => import("./VehiclesPage").then((m) => m.VehiclesPage),
  { ssr: false },
);

export const vehicles = defineFeature({
  id: "vehicles",
  name: "US Vehicle Engineering 3D",
  description:
    "Six common US cars built six different ways, as 3D cutaways with live gearing, grip, hybrid and towing numbers and a side-by-side comparison.",
  icon: CarFront,
  tags: ["vehicles", "cars", "engineering", "drivetrain", "hybrid", "electric", "learning", "3d"],
  routes: [
    { path: "/vehicles", component: VehiclesPage, title: "US Vehicle Engineering 3D", fullBleed: true, workspace: true },
  ],
  nav: [
    { label: "US Vehicles 3D", href: "/vehicles", icon: CarFront, group: "Studio", placement: "top" },
  ],
  commands: [
    {
      id: "vehicles.open",
      label: "Open US Vehicle Engineering 3D",
      group: "Navigate",
      icon: CarFront,
      keywords: ["car", "truck", "f-150", "wrangler", "civic", "camry", "model y", "mustang", "gearbox", "hybrid", "suspension", "towing", "axle"],
      run: (c) => c.navigate("/vehicles"),
    },
  ],
});
