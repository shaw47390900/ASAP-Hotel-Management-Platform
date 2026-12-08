"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useMemo, useRef } from "react";
import { Circle, MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import { CATEGORY_META, TIER_META, formatDistance, formatWhen } from "@/lib/leads/meta";
import type { FitTier, VenueGroup } from "@/lib/leads/types";

interface Props {
  hotel: { name: string; lat: number; lng: number };
  radiusKm: number;
  groups: VenueGroup[];
  selectedKey: string | null;
  onSelectGroup: (key: string) => void;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function bestTier(group: VenueGroup): FitTier {
  return group.leads.reduce<FitTier>(
    (best, l) => (TIER_META[l.fit.tier].order < TIER_META[best].order ? l.fit.tier : best),
    "nurture",
  );
}

const iconCache = new Map<string, L.DivIcon>();

function pinIcon(group: VenueGroup, selected: boolean): L.DivIcon {
  const multi = group.leads.length > 1;
  const tier = bestTier(group);
  const text = multi ? String(group.leads.length) : CATEGORY_META[group.leads[0].category].letter;
  const key = `${tier}|${text}|${selected}`;
  const hit = iconCache.get(key);
  if (hit) return hit;
  const width = multi ? 40 : 32;
  const icon = L.divIcon({
    className: "lead-pin-wrap",
    html: `<span class="lead-pin lead-pin--${tier}${multi ? " lead-pin--wide" : ""}${
      selected ? " lead-pin--selected" : ""
    }" aria-hidden="true">${text}</span>`,
    iconSize: [width, 32],
    iconAnchor: [width / 2, 16],
  });
  iconCache.set(key, icon);
  return icon;
}

const hotelIcon = L.divIcon({
  className: "lead-pin-wrap",
  html: '<span class="hotel-pin" aria-hidden="true">H</span>',
  iconSize: [34, 34],
  iconAnchor: [17, 17],
});

/**
 * Frames the hotel plus every visible location so pins stay readable. With no
 * locations it falls back to the whole search radius.
 */
function FitToContent({
  lat,
  lng,
  radiusKm,
  points,
}: {
  lat: number;
  lng: number;
  radiusKm: number;
  points: Array<[number, number]>;
}) {
  const map = useMap();
  const pointsKey = points.map((p) => p.join(",")).join("|");
  useEffect(() => {
    if (pointsKey === "") {
      // Square around the hotel whose side equals the search diameter (in meters).
      map.fitBounds(L.latLng(lat, lng).toBounds(radiusKm * 2 * 1000), {
        padding: [16, 16],
        animate: false,
      });
      return;
    }
    const bounds = L.latLngBounds([[lat, lng]]);
    for (const p of pointsKey.split("|")) {
      const [la, ln] = p.split(",").map(Number);
      bounds.extend([la, ln]);
    }
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14, animate: false });
  }, [map, lat, lng, radiusKm, pointsKey]);
  return null;
}

function PanToSelected({ group }: { group: VenueGroup | undefined }) {
  const map = useMap();
  useEffect(() => {
    if (group) {
      map.panTo([group.lat, group.lng], { animate: !prefersReducedMotion() });
    }
  }, [map, group]);
  return null;
}

function GroupMarker({
  group,
  selected,
  onSelect,
}: {
  group: VenueGroup;
  selected: boolean;
  onSelect: (key: string) => void;
}) {
  const ref = useRef<L.Marker | null>(null);
  const icon = useMemo(() => pinIcon(group, selected), [group, selected]);

  const first = group.leads[0];
  const hot = group.leads.filter((l) => l.fit.tier === "hot").length;
  const label =
    group.leads.length === 1
      ? `${first.name}. ${CATEGORY_META[first.category].label}. ${
          TIER_META[first.fit.tier].label
        } fit. ${formatWhen(first.startsAt)}. ${formatDistance(first.distanceKm)} from hotel.`
      : `${group.venue ?? "Location"}: ${group.leads.length} events${
          hot > 0 ? `, ${hot} hot fit` : ""
        }. Earliest: ${formatWhen(
          group.leads.map((l) => l.startsAt ?? "9999").sort()[0],
        )}.`;

  // Leaflet only sets a title on div icons; give the focusable element a real accessible name.
  useEffect(() => {
    ref.current?.getElement()?.setAttribute("aria-label", label);
  }, [label, icon]);

  return (
    <Marker
      ref={ref}
      position={[group.lat, group.lng]}
      icon={icon}
      title={label}
      keyboard
      zIndexOffset={selected ? 1000 : 0}
      eventHandlers={{
        click: () => onSelect(group.key),
        keydown: (e) => {
          const key = (e.originalEvent as KeyboardEvent).key;
          if (key === "Enter" || key === " ") {
            (e.originalEvent as KeyboardEvent).preventDefault();
            onSelect(group.key);
          }
        },
      }}
    />
  );
}

function HotelMarker({ hotel }: { hotel: Props["hotel"] }) {
  const ref = useRef<L.Marker | null>(null);
  useEffect(() => {
    const el = ref.current?.getElement();
    el?.setAttribute("aria-label", `Hotel: ${hotel.name}`);
    el?.setAttribute("role", "img");
  }, [hotel.name]);
  return (
    <Marker
      ref={ref}
      position={[hotel.lat, hotel.lng]}
      icon={hotelIcon}
      title={`Hotel: ${hotel.name}`}
      keyboard={false}
    />
  );
}

export default function LeadsMap({ hotel, radiusKm, groups, selectedKey, onSelectGroup }: Props) {
  const selected = groups.find((g) => g.key === selectedKey);

  return (
    <MapContainer
      center={[hotel.lat, hotel.lng]}
      zoom={10}
      scrollWheelZoom={false}
      className="leads-map"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitToContent
        lat={hotel.lat}
        lng={hotel.lng}
        radiusKm={radiusKm}
        points={groups.map((g) => [g.lat, g.lng])}
      />
      <Circle
        center={[hotel.lat, hotel.lng]}
        radius={radiusKm * 1000}
        pathOptions={{ color: "#1d5f86", weight: 2, fillOpacity: 0.05, dashArray: "6 6" }}
      />
      <HotelMarker hotel={hotel} />
      {groups.map((group) => (
        <GroupMarker
          key={group.key}
          group={group}
          selected={group.key === selectedKey}
          onSelect={onSelectGroup}
        />
      ))}
      <PanToSelected group={selected} />
    </MapContainer>
  );
}
