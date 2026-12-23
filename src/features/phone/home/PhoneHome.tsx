"use client";
/**
 * 📱 PHONEBUILD (J, 14 Dec 2026, from his phone): the Builder's essential parts as five big keys, each its own full screen
 * with a thumb-sized way back. Served at one address through the Helper's phone door (helper/server/phoneDoor.ts).
 */
import * as React from "react";
import { useSentRounds } from "../../verdict/roundSend";
import { PcOffline } from "../PcOffline";
import { readPhone, useAnswered, usePhone, usePhoneFeed } from "./data";
import { PanelPage } from "./PanelPage";
import { StartPage } from "./StartPage";
import { CSS, go, useAt, useRoom, useSureTaps } from "./parts";

const QuestionsPage = React.lazy(() => import("./QuestionsPage").then((m) => ({ default: m.QuestionsPage })));
const ModelsPage = React.lazy(() => import("./ModelsPage").then((m) => ({ default: m.ModelsPage })));
const SandboxPage = React.lazy(() => import("./SandboxPage").then((m) => ({ default: m.SandboxPage })));

function Keys() {
  const { home, off, asked } = usePhone(), answered = useAnswered((s) => s.sent), gone = useSentRounds((s) => s.list);
  const working = home?.chats.filter((c) => c.state === "work").length ?? 0;
  const open = home ? home.rounds.filter((r) => !gone.some((x) => x.id === r.id)).length + home.asks.filter((a) => !answered.includes(a.id)).length : 0;
  const keys: [string, string, string, string][] = [
    ["panel", "🧭", "Panel", home ? `${working} working` : "Your chats"],
    ["questions", "❓", "Questions", home ? `${open} open` : "Score in 3D"],
    ["models", "🧊", "Models", "Turn and play"],
    ["sandbox", "⛰", "Sandbox", "Walk your world"],
    ["start", "🚀", "Start a chat", home ? `${home.starts.length} ready` : "Prepared chats"],
  ];
  return (
    <div className="ph-body" data-ph-page="home">
      <h1 style={{ fontSize: 22, margin: "14px 2px 6px" }}>Polio</h1>
      <div className="ph-soft" data-ph-reach={off ? "off" : home ? "on" : "wait"} style={{ margin: "0 2px 6px" }}>{off ? <PcOffline onRetry={() => void readPhone(true)} /> : asked ? "Your PC is on" : "Reading your PC…"}</div>
      <div className="ph-keys">{keys.map(([id, icon, name, words]) => <button key={id} type="button" data-ph-key={id} onClick={() => go(id)}><i aria-hidden>{icon}</i>{name}<small>{words}</small></button>)}</div>
      <div className="ph-row" style={{ flexWrap: "wrap" }}>
        <a className="k" href="/phone/pad" data-ph-link="pad">Draw on my PC</a>
        <a className="k" href="/home" data-ph-link="all">The whole Builder</a>
      </div>
    </div>
  );
}

export function PhoneHome() {
  useRoom();
  useSureTaps();
  usePhoneFeed();
  const where = useAt(), [page, ...rest] = where.split("/"), inner = rest.join("/");
  return (
    <main className="ph" data-phone-home="">
      <style>{CSS}</style>
      <React.Suspense fallback={<p style={{ padding: 20 }}>Opening…</p>}>
        {page === "panel" ? <PanelPage /> : page === "questions" ? <QuestionsPage id={inner} /> : page === "models" ? <ModelsPage id={inner} /> : page === "sandbox" ? <SandboxPage bring={inner} /> : page === "start" ? <StartPage /> : <Keys />}
      </React.Suspense>
    </main>
  );
}
