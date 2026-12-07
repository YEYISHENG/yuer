export type FootprintLocationSnapshot = {
  lat: number;
  lng: number;
  accuracyMeters: number;
  timestamp: number;
  coordinateSystem: "wgs84";
};

export type FootprintLocationError = {
  code: number;
  message: string;
};

export type FootprintLocationAdapter = Pick<Geolocation, "watchPosition" | "clearWatch">;
export type FootprintLocationSession = { stop: () => void };

export const footprintLocationRequestOptions: PositionOptions = {
  enableHighAccuracy: true,
  maximumAge: 0,
  timeout: 10000
};

export function createBrowserFootprintLocationAdapter(
  geolocation: Pick<Geolocation, "watchPosition" | "clearWatch"> | null | undefined
): FootprintLocationAdapter | null {
  return geolocation ?? null;
}

export function createFootprintLocationSession(
  adapter: FootprintLocationAdapter,
  onLocation: (snapshot: FootprintLocationSnapshot) => void,
  onError: (error: FootprintLocationError) => void
): FootprintLocationSession {
  let stopped = false;
  const watchId = adapter.watchPosition(
    (position) => {
      if (stopped) return;

      onLocation({
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        accuracyMeters: Math.max(0, position.coords.accuracy),
        timestamp: position.timestamp,
        coordinateSystem: "wgs84"
      });
    },
    (error) => {
      if (stopped) return;
      onError({ code: error.code, message: error.message });
    },
    footprintLocationRequestOptions
  );

  return {
    stop() {
      if (stopped) return;
      stopped = true;
      adapter.clearWatch(watchId);
    }
  };
}
