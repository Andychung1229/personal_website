"use client";

import { MapPin } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, Marker } from "leaflet";
import "leaflet/dist/leaflet.css";
import trips from "@/data/travel-map.json";
import styles from "./travel-map.module.css";

const views = [{ id: "all", label: "All trips" }, ...trips];

export function TravelMap() {
  const container = useRef<HTMLDivElement>(null);
  const markers = useRef(new Map<string, Marker>());
  const [selectedView, setSelectedView] = useState("all");
  const [leaflet, setLeaflet] = useState<{ library: typeof import("leaflet"); map: LeafletMap }>();
  const [mapError, setMapError] = useState(false);
  const visibleTrips = selectedView === "all" ? trips : trips.filter((trip) => trip.id === selectedView);

  useEffect(() => {
    let cancelled = false;
    let map: LeafletMap | undefined;
    let resizeObserver: ResizeObserver | undefined;

    async function loadMap() {
      try {
        const library = await import("leaflet");
        if (cancelled || !container.current) return;

        map = library.map(container.current, { scrollWheelZoom: false, worldCopyJump: true });
        library.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          maxZoom: 19
        }).addTo(map);

        const activeMap = map;
        resizeObserver = new ResizeObserver(() => activeMap.invalidateSize({ pan: false }));
        resizeObserver.observe(container.current);
        setLeaflet({ library, map: activeMap });
      } catch {
        if (!cancelled) setMapError(true);
      }
    }

    void loadMap();

    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      map?.remove();
    };
  }, []);

  useEffect(() => {
    if (!leaflet) return;

    const { library, map } = leaflet;
    const layer = library.layerGroup().addTo(map);
    const bounds = library.latLngBounds([]);
    const icon = library.divIcon({ className: styles.marker, iconSize: [18, 18] });
    const activeMarkers = new Map<string, Marker>();
    const selectedTrips = selectedView === "all" ? trips : trips.filter((trip) => trip.id === selectedView);

    for (const trip of selectedTrips) {
      for (const place of trip.places) {
        const title = [place.name, place.country].filter(Boolean).join(", ");
        const popup = document.createElement("div");
        const heading = document.createElement("strong");
        heading.textContent = title;
        popup.append(heading);
        if (place.note) {
          const note = document.createElement("div");
          note.textContent = place.note;
          popup.append(note);
        }

        const marker = library.marker([place.lat, place.lng], { icon, title }).bindPopup(popup);
        marker.on("add", () => marker.getElement()?.setAttribute("aria-label", title));
        marker.addTo(layer);
        activeMarkers.set(`${trip.id}/${place.name}`, marker);
        bounds.extend(marker.getLatLng());
      }
    }

    markers.current = activeMarkers;
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [30, 34], maxZoom: 9, animate: false });
    }

    return () => {
      layer.remove();
      markers.current.clear();
    };
  }, [leaflet, selectedView]);

  return (
    <section id="travel-map" aria-labelledby="travel-title" className="mt-12 scroll-mt-24">
      <h2 id="travel-title" className="text-2xl font-semibold text-slate-950">Travel Map</h2>
      <div className="soft-panel mt-5 min-w-0 overflow-hidden rounded-2xl">
        <div role="group" aria-label="Choose a trip" className="flex flex-wrap gap-2 p-4 sm:px-5">
          {views.map((view) => (
            <button
              key={view.id}
              type="button"
              aria-pressed={selectedView === view.id}
              onClick={() => setSelectedView(view.id)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 aria-pressed:border-teal-800 aria-pressed:bg-teal-800 aria-pressed:text-white"
            >
              {view.label}
            </button>
          ))}
        </div>

        <div className="relative isolate border-y border-slate-900/10 bg-slate-100">
          <div
            ref={container}
            role="region"
            aria-label="Map of travel destinations"
            className={styles.map}
          />
          {!leaflet && (
            <p role="status" className="pointer-events-none absolute inset-0 grid place-items-center px-4 text-center text-slate-600">
              {mapError ? "The map could not load." : "Loading map…"}
            </p>
          )}
        </div>

        <ul className="flex flex-wrap gap-x-4 gap-y-2 p-4 sm:px-5">
          {visibleTrips.flatMap((trip) => trip.places.map((place) => {
            const key = `${trip.id}/${place.name}`;
            return (
              <li key={key}>
                <button
                  type="button"
                  className="inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-teal-800 underline underline-offset-4 disabled:text-slate-600 disabled:no-underline"
                  disabled={!leaflet}
                  onClick={() => markers.current.get(key)?.openPopup()}
                >
                  <MapPin size={14} aria-hidden="true" />
                  {place.name}
                </button>
              </li>
            );
          }))}
        </ul>
      </div>
    </section>
  );
}
