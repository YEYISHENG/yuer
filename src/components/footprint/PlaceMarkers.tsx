import { Collection } from "../../ui/Collection";
import { useState } from "react";
import { AppModal } from "../AppModal";
import type { FootprintCoordinateSystem } from "../../services/footprintMapProvider";

export type FootprintMapPlaceMarker = {
  id: string;
  placeId?: string;
  litTargetId?: string;
  favoriteTargetId?: string;
  name: string;
  lat: number;
  lng: number;
  coordinateSystem: FootprintCoordinateSystem;
  representativeImageUrl?: string;
  isLit: boolean;
  isFavorite: boolean;
  isPlanned: boolean;
};

type Pixel = { x: number; y: number };
type Group<Point> = {
  point: Point;
  anchor: Pixel;
  places: FootprintMapPlaceMarker[];
  spread: number;
};

function placeStatus(place: FootprintMapPlaceMarker) {
  if (place.isLit && place.isFavorite) return "已点亮 · ★ 收藏";
  return place.isLit ? "已点亮" : "★ 收藏";
}

function placeSymbol(places: FootprintMapPlaceMarker[], zoom: number) {
  const count = places.length;
  const lit = places.some(place => place.isLit);
  const badge = count === 1 && lit && places[0].isFavorite;
  const size = count > 1 ? Math.max(34, 16 + String(count).length * 8)
    : Math.max(18, Math.min(30, 18 + (zoom - 13) * 2));
  const glyph = lit ? "👣" : "★";
  // 两个地图 SDK 都接收 HTML，内容只由固定图符和数字组成。
  const content = badge ? glyph + '<span class="footprint-star">★</span>' : glyph;
  const fontSize = count > 1 ? 12 : Math.round(size * 0.6);
  const body = count > 1 ? glyph + " " + count : content;
  return {
    size,
    html: `<span class="footprint-symbol${lit ? "" : " favorite"}" style="font-size:${fontSize}px">${body}</span>`,
    title: count > 1 ? `${count} 个地点` : `${places[0].name} · ${placeStatus(places[0])}`
  };
}

// 按屏幕距离分组。只比较相邻格的首个落点，避免沿街的地点连锁合并。
export function layoutPlaceMarkers<Point>(
  points: { place: FootprintMapPlaceMarker; point: Point }[],
  project: (point: Point) => Pixel,
  viewport: { clientWidth: number; clientHeight: number },
  zoom: number,
  maxZoom: number,
  actions: {
    select: (id: string) => void;
    list: (places: FootprintMapPlaceMarker[]) => void;
    zoomTo: (point: Point, zoom: number) => void;
  }
) {
  const spacing = 44;
  const cells = new Map<string, Group<Point>[]>();
  const groups: Group<Point>[] = [];
  for (const { place, point } of points) {
    if (!place.isLit && !place.isFavorite) continue;
    const pixel = project(point);
    if (pixel.x < 0 || pixel.y < 0 || pixel.x > viewport.clientWidth || pixel.y > viewport.clientHeight) continue;
    const col = Math.floor(pixel.x / spacing);
    const row = Math.floor(pixel.y / spacing);
    let nearest: Group<Point> | undefined;
    let distance = spacing;
    for (let x = col - 1; x <= col + 1; x++) {
      for (let y = row - 1; y <= row + 1; y++) {
        for (const group of cells.get(`${x},${y}`) ?? []) {
          const gap = Math.hypot(group.anchor.x - pixel.x, group.anchor.y - pixel.y);
          if (gap < distance) {
            nearest = group;
            distance = gap;
          }
        }
      }
    }
    if (nearest) {
      nearest.places.push(place);
      nearest.spread = Math.max(nearest.spread, distance);
    } else {
      const group = { point, anchor: pixel, places: [place], spread: 0 };
      groups.push(group);
      const key = `${col},${row}`;
      const bucket = cells.get(key) ?? [];
      bucket.push(group);
      cells.set(key, bucket);
    }
  }

  return groups.map(({ point, places, spread }) => {
    // 每放大一级，像素距离约翻倍。优先跳到能拆出地点的层级。
    const nextZoom = spread > 0 && zoom < maxZoom
      ? Math.min(maxZoom, zoom + Math.ceil(Math.log2((spacing + 1) / spread))) : undefined;
    const activate = () => {
      if (places.length === 1) return actions.select(markerTarget(places[0]));
      if (nextZoom === undefined) return actions.list(places);
      actions.zoomTo(point, nextZoom);
    };
    return { ...placeSymbol(places, zoom), point, activate };
  });
}

function markerTarget(place: FootprintMapPlaceMarker) {
  return (place.isLit ? place.litTargetId : place.favoriteTargetId) ?? place.id;
}

export function PlaceMarkerList({ places, onSelect, onClose }: {
  places: FootprintMapPlaceMarker[];
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  return (
    <AppModal label="附近的地点" title="附近的地点" className="footprint-place-list" onClose={onClose}>
      {places.length > 12 && <input type="search" value={query} aria-label="搜索地点" placeholder="搜索地点" onChange={e => setQuery(e.target.value)} />}
      <Collection items={places.filter(p => p.name.includes(query.trim()))} scope={query}>{place => (
        <button key={place.id} type="button" className="ghost-button" onClick={() => {
          onClose();
          onSelect(markerTarget(place));
        }}>
          {place.name}
          <small>{placeStatus(place)}</small>
        </button>
      )}</Collection>
    </AppModal>
  );
}
