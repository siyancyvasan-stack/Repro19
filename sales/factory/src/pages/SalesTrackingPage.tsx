import React, { Suspense, lazy, useEffect, useRef, useState } from "react";
import { Gauge, Loader2, Maximize2, Minimize2 } from "lucide-react";
import { FactoryLayout } from "../components/layout/FactoryLayout";
import { loadAgents } from "../services/domainApi";
import { useLiveAgentTracking } from "../hooks/useLiveAgentTracking";
import { Agent } from "../types";
import { ProfileAvatar } from "../components/common/ProfileAvatar";
import {
  Card,
  Heading,
  SearchBox,
  Status,
} from "../components/factory/portalShared";

const InteractiveCityMap = lazy(() =>
  import("../components/map/InteractiveCityMap").then((module) => ({
    default: module.InteractiveCityMap,
  })),
);

export const SalesTrackingContent = () => {
  const [directory, setDirectory] = useState<Agent[]>([]);
  const [selected, setSelected] = useState<string>();
  const [search, setSearch] = useState("");
  const mapShellRef = useRef<HTMLDivElement>(null);
  const [isMapFullscreen, setIsMapFullscreen] = useState(false);

  useEffect(() => {
    void loadAgents([]).then(setDirectory);
  }, []);

  const { agents, connectionState } = useLiveAgentTracking(directory);
  const shown = agents.filter((a) =>
    a.name.toLowerCase().includes(search.toLowerCase()),
  );

  useEffect(() => {
    const handleFullscreenChange = () =>
      setIsMapFullscreen(document.fullscreenElement === mapShellRef.current);
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const toggleMapFullscreen = async () => {
    if (!mapShellRef.current) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await mapShellRef.current.requestFullscreen();
    }
  };

  return (
    <div className="space-y-5">
      <Heading
        icon={Gauge}
        title="Sales Tracking"
        subtitle="Live salesperson GPS for active factory deliveries"
        action={
          <div className="flex items-center gap-3">
            <Status value={connectionState.toUpperCase()} />
            <SearchBox value={search} onChange={setSearch} />
          </div>
        }
      />
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="max-h-[650px] overflow-y-auto p-3">
          {shown.map((agent) => (
            <button
              key={agent.id}
              onClick={() => setSelected(agent.id)}
              className={`mb-2 flex w-full items-center justify-between rounded-xl border p-3 text-left transition-colors ${
                selected === agent.id
                  ? "border-indigo-500 bg-indigo-50"
                  : "border-slate-100 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center gap-3">
                <ProfileAvatar
                  src={agent.avatar}
                  name={agent.name}
                  className="h-10 w-10 rounded-full"
                />
                <div>
                  <b className="text-sm text-slate-900">{agent.name}</b>
                  <p className="text-xs text-slate-500">
                    {agent.currentLocation}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-400">
                    GPS {agent.gpsStatus ?? "UNAVAILABLE"} · Battery {agent.batteryLevel ?? 0}% · Accuracy {agent.gpsAccuracyMeters == null ? "—" : `±${Math.round(agent.gpsAccuracyMeters)}m`}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <Status value={agent.gpsStatus} />
                <p className="mt-1 text-[10px] text-slate-500">
                  {Number.isFinite(Number(agent.speedKmH))
                    ? Math.round(Number(agent.speedKmH))
                    : "—"}{" "}
                  km/h
                </p>
                  <p className="text-[10px] text-slate-400">
                    {agent.lastUpdatedAt ? new Date(agent.lastUpdatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "No update"}
                  </p>
              </div>
            </button>
          ))}
          {!shown.length && (
            <p className="p-4 text-center text-sm text-slate-400">
              No salespersons found.
            </p>
          )}
        </Card>
        <Card
          ref={mapShellRef}
          className={`relative overflow-hidden lg:col-span-2 ${isMapFullscreen ? "bg-slate-950 p-4" : ""}`}
        >
          <button
            type="button"
            onClick={() => void toggleMapFullscreen()}
            className="absolute right-3 top-3 z-[700] inline-flex items-center gap-1.5 rounded-lg border border-white/70 bg-white/95 px-3 py-2 text-xs font-bold text-slate-800 shadow-lg hover:bg-white"
            title={isMapFullscreen ? "Exit full screen" : "Open full screen map"}
          >
            {isMapFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            {isMapFullscreen ? "Exit full screen" : "Full screen map"}
          </button>
          <Suspense
            fallback={
                <div className="grid h-[min(78vh,760px)] min-h-[620px] place-items-center">
                <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
              </div>
            }
          >
            <InteractiveCityMap
              agents={agents}
              selectedAgentId={selected}
              onSelectAgent={(a) => setSelected(a.id)}
              heightClass={isMapFullscreen ? "h-[calc(100vh-2rem)]" : "h-[min(78vh,760px)] min-h-[620px]"}
              connectionState={connectionState}
            />
          </Suspense>
        </Card>
      </div>
    </div>
  );
};

export const SalesTrackingPage = () => {
  return (
    <FactoryLayout>
      <SalesTrackingContent />
    </FactoryLayout>
  );
};

export default SalesTrackingPage;
