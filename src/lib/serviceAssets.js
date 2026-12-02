// Visual presets for the default parish services when image_url is not set
export const SERVICE_PRESETS = {
  baptism: {
    gradient: 'linear-gradient(135deg, #F6E3B4 0%, #D9AE62 100%)',
    emoji: '🕊️',
    tagline: 'Sacrament of Initiation',
    hint: 'Include child’s full name, parent names, and preferred baptism time.',
  },
  'mass intention': {
    gradient: 'linear-gradient(135deg, #F3D19E 0%, #C88B4B 100%)',
    emoji: '📖',
    tagline: 'Thanksgiving & Memorial',
    hint: 'Specify whether it is Thanksgiving, Soul/Memorial, or Healing intention.',
  },
  candles: {
    gradient: 'linear-gradient(135deg, #2D1808 0%, #7C3F0E 60%, #E08A1E 100%)',
    emoji: '🕯️',
    tagline: 'Prayer Candle Offering',
    hint: 'Share the prayer intention and number of candles requested.',
    lightText: true,
  },
  wedding: {
    gradient: 'linear-gradient(135deg, #FCE8C3 0%, #E5B973 100%)',
    emoji: '💍',
    tagline: 'Holy Matrimony',
    hint: 'Include bride & groom names, contact number, and target ceremony time.',
  },
  'house blessing': {
    gradient: 'linear-gradient(135deg, #FFE885 0%, #E6B800 100%)',
    emoji: '🏠',
    tagline: 'Home & Family Blessing',
    hint: 'Include your complete street address, landmark, and preferred time.',
  },
  'funeral mass': {
    gradient: 'linear-gradient(135deg, #E6D8C5 0%, #A98E6C 100%)',
    emoji: '✝️',
    tagline: 'Requiem & Commendation',
    hint: 'Include the name of the deceased, wake location, and family contact.',
  },
};

export function getServiceVisual(service) {
  const key = (service?.name || '').trim().toLowerCase();
  return (
    SERVICE_PRESETS[key] || {
      gradient: 'linear-gradient(135deg, #FFE47A 0%, #E3B505 100%)',
      emoji: '⛪',
      tagline: 'Parish Service',
      hint: 'Add any important details or preferred time for the parish office.',
    }
  );
}

export function formatDateTime(isoString) {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export const QUICK_TIME_SLOTS = [
  '08:00',
  '09:00',
  '10:00',
  '11:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
];

export function formatTimeSlot(time24) {
  if (!time24 || typeof time24 !== 'string') return '';
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatTime(isoString) {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}
