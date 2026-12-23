"use client";

import { useEffect, useRef, useState } from "react";
import { Crosshair, X } from "lucide-react";
import "leaflet/dist/leaflet.css";
import type { Map as LeafletMap, Marker } from "leaflet";

export interface Pin {
  lat: number;
  lng: number;
}

// Serrekunda: a sensible middle for most Gambian deliveries.
const DEFAULT_CENTER: [number, number] = [13.4386, -16.6781];

/**
 * Optional "drop a pin" map for checkout. Uses OpenStreetMap tiles through
 * Leaflet, so no API key or billing. The pin is saved on the order and the
 * admin gets a Google Maps link for the driver.
 */
export function LocationPicker({ value, onChange }: { value: Pin | null; onChange: (pin: Pin | null) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  // Create the map once (Leaflet touches `window`, so load it in the browser only).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !el.current || map.current) return;

      const m = L.map(el.current, { zoomControl: true, attributionControl: true }).setView(
        value ? [value.lat, value.lng] : DEFAULT_CENTER,
        value ? 16 : 11
      );
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(m);

      const icon = L.divIcon({
        className: "",
        html: `<div style="width:26px;height:26px;border-radius:50% 50% 50% 0;background:#533a00;transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)"></div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 26],
      });

      const place = (lat: number, lng: number) => {
        if (marker.current) marker.current.setLatLng([lat, lng]);
        else {
          marker.current = L.marker([lat, lng], { icon, draggable: true }).addTo(m);
          marker.current.on("dragend", () => {
            const p = marker.current!.getLatLng();
            onChangeRef.current({ lat: round(p.lat), lng: round(p.lng) });
          });
        }
      };
      if (value) place(value.lat, value.lng);

      m.on("click", (e) => {
        place(e.latlng.lat, e.latlng.lng);
        onChangeRef.current({ lat: round(e.latlng.lat), lng: round(e.latlng.lng) });
      });

      (m as LeafletMap & { _place?: typeof place })._place = place;
      map.current = m;
    })();

    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the marker in step when the pin is cleared from outside.
  useEffect(() => {
    if (!value && marker.current && map.current) {
      marker.current.remove();
      marker.current = null;
    }
  }, [value]);

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoError("Your browser can't share location. Tap the map instead.");
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const pin = { lat: round(pos.coords.latitude), lng: round(pos.coords.longitude) };
        const m = map.current as (LeafletMap & { _place?: (lat: number, lng: number) => void }) | null;
        m?._place?.(pin.lat, pin.lng);
        m?.setView([pin.lat, pin.lng], 17);
        onChange(pin);
      },
      (err) => {
        setLocating(false);
        setGeoError(
          err.code === err.PERMISSION_DENIED
            ? "Location permission was blocked. Allow it in your browser, or tap the map instead."
            : "Couldn't get your location. Tap the map to drop a pin instead."
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={useMyLocation}
          disabled={locating}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#533a00] text-[#533a00] text-xs font-body font-semibold hover:bg-[#533a00] hover:text-white transition-colors disabled:opacity-60"
        >
          <Crosshair className="w-3.5 h-3.5" />
          {locating ? "Finding you…" : "Use my current location"}
        </button>
        {value && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-body text-[#8a7a6a] hover:text-red-600"
          >
            <X className="w-3.5 h-3.5" /> Remove pin
          </button>
        )}
      </div>
      <div ref={el} className="h-64 w-full border border-[#e8dfd3] bg-[#f5f0eb] z-0" />
      <p className="font-body text-xs text-[#8a7a6a]">
        {value ? "Pin set. Drag it to adjust." : "Tap the map where we should deliver, or use your current location."}
      </p>
      {geoError && <p className="font-body text-xs text-red-600">{geoError}</p>}
    </div>
  );
}

const round = (n: number) => Math.round(n * 1e6) / 1e6;
