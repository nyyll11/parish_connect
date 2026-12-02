// Default starting point (Parish Church) if GPS is not enabled yet
export const DEFAULT_PARISH_ORIGIN = {
  lat: 14.5995,
  lng: 120.9842,
  label: 'Parish Church',
};

export function haversineKm(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function getBrowserLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported on this device.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      (err) => {
        reject(new Error(err.message || 'Unable to access GPS location.'));
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });
}

export async function reverseGeocode(lat, lng) {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
      { headers: { Accept: 'application/json' } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data.display_name || null;
  } catch {
    return null;
  }
}

export function orderNearestStops(origin, stops) {
  const remaining = [...stops];
  const ordered = [];
  let current = origin;

  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestDist = haversineKm(current, remaining[0]);
    for (let i = 1; i < remaining.length; i += 1) {
      const dist = haversineKm(current, remaining[i]);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    const [nextStop] = remaining.splice(bestIdx, 1);
    ordered.push(nextStop);
    current = nextStop;
  }

  return ordered;
}

export function watchBrowserLocation(onPosition, onError) {
  if (!navigator.geolocation) {
    onError?.(new Error('Geolocation is not supported on this device.'));
    return () => {};
  }
  const watchId = navigator.geolocation.watchPosition(
    (pos) => {
      onPosition({
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6)),
      });
    },
    (err) => {
      onError?.(new Error(err.message || 'Unable to track GPS location.'));
    },
    { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 }
  );
  return () => navigator.geolocation.clearWatch(watchId);
}

export function formatStepDistance(meters) {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(1)} km`;
  }
  return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
}

function getDirectionAction(type, modifier) {
  if (type === 'arrive') return { verb: 'Arrive at destination', icon: 'arrive' };
  if (type === 'depart') return { verb: 'Start', icon: 'straight' };
  if (type === 'roundabout' || type === 'rotary') return { verb: 'Enter roundabout', icon: 'roundabout' };
  if (modifier === 'uturn') return { verb: 'Make a U-turn', icon: 'uturn' };
  if (modifier === 'sharp left' || modifier === 'left') return { verb: 'Turn left', icon: 'left' };
  if (modifier === 'slight left') return { verb: 'Keep left', icon: 'left' };
  if (modifier === 'sharp right' || modifier === 'right') return { verb: 'Turn right', icon: 'right' };
  if (modifier === 'slight right') return { verb: 'Keep right', icon: 'right' };
  return { verb: 'Continue straight', icon: 'straight' };
}

function formatManeuver(step) {
  const type = step?.maneuver?.type || 'continue';
  const modifier = step?.maneuver?.modifier || 'straight';
  const road = step?.name ? ` onto ${step.name}` : '';
  const { verb, icon } = getDirectionAction(type, modifier);

  const instruction =
    type === 'arrive'
      ? 'Arrive at destination'
      : type === 'depart'
        ? step?.name
          ? `Head toward ${step.name}`
          : 'Start route'
        : `${verb}${road}`;

  const [lng, lat] = step?.maneuver?.location || [0, 0];
  return {
    instruction,
    icon,
    distanceMeters: Math.round(step?.distance || 0),
    distanceLabel: formatStepDistance(step?.distance || 0),
    lat,
    lng,
  };
}

export async function fetchDrivingRoute(waypoints) {
  if (!waypoints || waypoints.length < 2) {
    return null;
  }

  const coordString = waypoints.map((p) => `${p.lng},${p.lat}`).join(';');
  const url = `https://router.project-osrm.org/route/v1/driving/${coordString}?overview=full&geometries=geojson&steps=true`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('OSRM request failed');
    const data = await res.json();
    const route = data.routes?.[0];
    if (!route?.geometry?.coordinates?.length) {
      throw new Error('No driving route returned');
    }

    const steps = (route.legs || []).flatMap((leg) =>
      (leg.steps || []).map((s) => formatManeuver(s))
    );

    return {
      distanceKm: Number((route.distance / 1000).toFixed(2)),
      durationMin: Math.max(1, Math.round(route.duration / 60)),
      polyline: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
      steps,
      isFallback: false,
    };
  } catch {
    // Graceful straight-line fallback if public routing API is unreachable
    let totalKm = 0;
    for (let i = 0; i < waypoints.length - 1; i += 1) {
      totalKm += haversineKm(waypoints[i], waypoints[i + 1]);
    }
    return {
      distanceKm: Number(totalKm.toFixed(2)),
      durationMin: Math.max(1, Math.round((totalKm / 25) * 60)),
      polyline: waypoints.map((p) => [p.lat, p.lng]),
      steps: [
        {
          instruction: 'Follow direct line toward destination',
          icon: 'straight',
          distanceMeters: Math.round(totalKm * 1000),
          distanceLabel: `${totalKm.toFixed(1)} km`,
          lat: waypoints[waypoints.length - 1].lat,
          lng: waypoints[waypoints.length - 1].lng,
        },
      ],
      isFallback: true,
    };
  }
}

export function buildGoogleMapsUrl(destination, origin) {
  const destParam = `${destination.lat},${destination.lng}`;
  const originParam = origin ? `&origin=${origin.lat},${origin.lng}` : '';
  return `https://www.google.com/maps/dir/?api=1&destination=${destParam}${originParam}&travelmode=driving`;
}

export function buildOpenStreetMapUrl(destination) {
  return `https://www.openstreetmap.org/?mlat=${destination.lat}&mlon=${destination.lng}#map=17/${destination.lat}/${destination.lng}`;
}

export function buildWazeUrl(destination) {
  return `https://waze.com/ul?ll=${destination.lat},${destination.lng}&navigate=yes`;
}

export function buildVisitSlipText({
  serviceName,
  parishionerName,
  preferredDate,
  address,
  lat,
  lng,
  notes,
  priestName,
}) {
  const lines = [
    'PARISH VISIT DETAILS',
    `Service: ${serviceName || 'Parish Visit'}`,
    `Parishioner: ${parishionerName || 'Parishioner'}`,
    `Preferred Date: ${preferredDate || 'TBD'}`,
  ];
  if (priestName) lines.push(`Assigned Priest: Fr. ${priestName}`);
  if (address) lines.push(`Address / Landmark: ${address}`);
  if (notes) lines.push(`Notes: ${notes}`);
  if (lat != null && lng != null) {
    lines.push(`Coordinates: ${lat}, ${lng}`);
    lines.push(`Map Pin (OSM): ${buildOpenStreetMapUrl({ lat, lng })}`);
    lines.push(`Directions Link: ${buildGoogleMapsUrl({ lat, lng })}`);
  }
  return lines.join('\n');
}

export async function shareOrCopyText({ title, text }) {
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title, text });
      return 'shared';
    } catch (err) {
      if (err?.name === 'AbortError') return 'cancelled';
    }
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return 'copied';
  }
  return 'unsupported';
}
