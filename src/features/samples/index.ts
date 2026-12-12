import { Images } from "lucide-react";
import dynamic from "next/dynamic";
import { defineFeature, type RouteProps } from "@/core/types";

const SamplesPage = dynamic<RouteProps>(() => import("./SamplesPage").then((m) => m.SamplesPage), { ssr: false });

export const SAMPLES_HREF = "/builder/samples";

/** 🖼 MEDIASAMPLER: one sample of every kind of thing a chat can make from one picture, each in its interface, each to rate. */
export const samples = defineFeature({
  id: "samples",
  name: "Samples",
  description: "One of everything a chat can make from a picture, each in its own interface, for you to rate.",
  icon: Images,
  hidden: true,
  routes: [{ path: SAMPLES_HREF, component: SamplesPage, title: "Samples", workspace: true }],
  nav: [{ label: "Samples", href: SAMPLES_HREF, icon: Images, group: "Builder", placement: "top" }],
  commands: [
    {
      id: "samples.open",
      label: "Samples: one of everything a chat can make from a picture",
      group: "Navigate",
      icon: Images,
      keywords: ["sample", "samples", "media", "picture", "artifact", "document", "interface", "rate"],
      run: (c) => c.navigate(SAMPLES_HREF),
    },
  ],
});
