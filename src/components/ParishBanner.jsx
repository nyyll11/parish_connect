import { Clock, MapPin } from 'lucide-react';

const MASS_SCHEDULE = [
  { day: 'Sunday Masses', times: '7:30 AM • 9:30 AM • 4:00 PM • 6:00 PM' },
  { day: 'Monday – Saturday (Except Thursday)', times: '6:00 AM' },
  { day: 'Thursday (Devotion to SJMVP)', times: '4:30 PM' },
  { day: 'Saturday', times: '6:30 PM (Anticipated Mass)' },
];

export default function ParishBanner() {
  return (
    <div
      className="relative overflow-hidden rounded-2xl border p-4 shadow-md"
      style={{
        background: 'linear-gradient(135deg, #FFF3CC 0%, #F7D87C 52%, #EAB84B 100%)',
        borderColor: 'rgba(92, 52, 9, 0.2)',
        color: '#4A2804',
      }}
    >
      <div className="flex items-stretch gap-3">
        {/* Parish Patron Saint image */}
        <div className="w-[104px] shrink-0 overflow-hidden rounded-xl bg-white shadow-sm">
          <img
            src="/images/patron-saint.jpg"
            alt="St. John Mary Vianney"
            className="h-full w-full object-cover object-top"
          />
        </div>

        {/* Schedule details */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-[#5C3409] px-2.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-[#FFD400]">
              Mass Schedule
            </span>
            <span className="flex items-center gap-1 text-[11px] font-semibold text-[#5C3409]">
              <MapPin size={12} /> Lalaan 2nd, Silang, Cavite
            </span>
          </div>

          <div className="mt-2 space-y-1.5">
            {MASS_SCHEDULE.map((item) => (
              <div key={item.day} className="leading-tight">
                <p className="text-[11px] font-extrabold text-[#4A2804]">{item.day}</p>
                <p className="text-[11px] font-medium text-[#6B3E0B]">{item.times}</p>
              </div>
            ))}
          </div>

          <div className="mt-2 flex items-center gap-1 text-[10px] font-semibold text-[#5C3409]/90">
            <Clock size={11} />
            <span>Office Hours: Tuesday – Saturday, 8:00 AM – 4:00 PM</span>
            <span>Sunday, 7:00 AM – 12:00 PM</span>
          </div>
        </div>
      </div>
    </div>
  );
}
