import { Link } from 'react-router-dom';

const BRAND_LOGOS = [
  'SYNC DUBAI',
  'THE RED ROOM',
  'EMBER LIVE',
  'KOTA MAGAZINE',
  'NOOR-E-SUROOR',
  'PIXORA',
  'NITYA TEATRO',
  'MASTER FINAL',
  'BESEHA',
];

const FEATURE_CARDS = [
  {
    badge: 'Instant Passes',
    title: 'Seamless ticket booking with real-time seat availability.',
  },
  {
    badge: 'Atomic Checkout',
    title: 'Zero overselling — your seats are locked the moment you book.',
  },
  {
    badge: 'Flexible Plans',
    title: 'Cancel anytime before the event starts with instant seat restoration.',
  },
];

export default function LandingPage() {
  return (
    <main className="mx-auto max-w-7xl px-4 py-12">
      <section className="grid gap-10 lg:grid-cols-12 lg:items-center">
        {/* Left Category Rail */}
        <aside className="hidden space-y-2 text-sm font-medium text-slate-600 lg:col-span-2 lg:block">
          <div className="mb-3 text-lg font-bold text-[#00c853]">✳</div>
          <p>Shows</p>
          <p>Conferences</p>
          <p>Events</p>
          <p>Workshops</p>
          <p>Recurring Events</p>
        </aside>

        {/* Hero Banner */}
        <div className="lg:col-span-10">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <h1 className="max-w-3xl text-3xl font-extrabold leading-tight tracking-tight text-slate-950 sm:text-4xl lg:text-5xl">
              Where Events <span className="text-[#00c853]">✦</span>
              <br />
              Begin, and Memories
              <br />
              <span className="text-[#00c853]">Get Made</span> with BookMySpot
            </h1>

            <p className="max-w-xs text-sm leading-relaxed text-slate-600">
              <span className="font-semibold text-[#00a844]">
                Trusted by event organizers,
              </span>{' '}
              from startup expos, concerts, and community meetups to college fests
              and coding workshops.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-6 py-3 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#00c853] text-xs font-bold text-slate-950">
                →
              </span>
              Get Started
            </Link>
            <Link
              to="/login"
              className="rounded-full border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-100"
            >
              Login
            </Link>
          </div>
        </div>
      </section>

      {/* Branded Events Marquee */}
      <section className="mt-12 overflow-hidden border-y border-slate-200/80 py-4">
        <div className="animate-marquee items-center gap-12">
          {[...BRAND_LOGOS, ...BRAND_LOGOS].map((brand, idx) => (
            <span
              key={`${brand}-${idx}`}
              className="whitespace-nowrap text-sm font-extrabold tracking-widest text-slate-800/80"
            >
              {brand}
            </span>
          ))}
        </div>
      </section>

      {/* Bento Showcase Banner */}
      <section className="mt-10 grid gap-4 lg:grid-cols-12">
        {/* Column 1 */}
        <div className="flex flex-col gap-4 lg:col-span-3">
          <div className="flex flex-col gap-2.5 rounded-2xl bg-slate-900 p-5 text-xs text-white">
            <div className="flex items-center justify-between rounded-full border border-slate-700 px-3 py-1.5">
              <span>Personal Ticket Page</span>
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#00c853] text-slate-950 font-bold">
                →
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#00c853] text-slate-950 font-bold">
                →
              </span>
              <span className="flex-1 rounded-full border border-slate-700 px-3 py-1.5 text-center">
                Instant Seat Lock
              </span>
            </div>
            <div className="rounded-full border border-slate-700 px-3 py-1.5 text-center">
              Booking History
            </div>
          </div>
          <div className="flex h-28 items-center justify-center rounded-2xl bg-[#00c853] text-3xl font-black text-white">
            ✦
          </div>
        </div>

        {/* Column 2: Illustration */}
        <div className="flex items-end justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white pt-4 lg:col-span-3">
          <img
            src="/hero-illustration.png"
            alt="BookMySpot attendee"
            className="h-64 w-auto object-contain"
          />
        </div>

        {/* Column 3: Mini Cards */}
        <div className="flex flex-col gap-4 lg:col-span-2">
          <div className="flex flex-1 flex-col items-center justify-center rounded-2xl bg-[#00c853] p-4 text-center text-white">
            <span className="rounded-lg bg-white/20 px-2.5 py-1 text-xs font-extrabold tracking-wider">
              CHECK-IN
            </span>
            <p className="mt-2 text-xs font-semibold text-emerald-50">
              Instant confirmation
            </p>
          </div>
          <div className="flex h-24 items-center justify-center rounded-2xl border border-slate-200 bg-white text-2xl">
            🎟️
          </div>
        </div>

        {/* Column 4: Dark OS Card */}
        <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl bg-slate-900 p-6 text-white lg:col-span-4">
          <p className="relative z-10 text-sm leading-relaxed text-slate-200">
            <span className="font-semibold text-[#00c853]">
              The all-in-one event platform
            </span>{' '}
            that makes ticketing seamless, bookings atomic, and your guests go,
            &ldquo;Whoa, that was smooth.&rdquo;
          </p>
          <div className="pointer-events-none -mb-16 mt-6 flex items-center justify-center">
            <div className="flex h-44 w-44 items-center justify-center rounded-full border-[12px] border-white/90">
              <div className="flex h-24 w-24 items-center justify-center rounded-full border-[12px] border-white/90">
                <div className="h-8 w-8 rounded-full bg-white/90" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Light Grey Promotional Cards */}
      <section className="mt-16 grid gap-5 sm:grid-cols-3">
        {FEATURE_CARDS.map((card) => (
          <div
            key={card.badge}
            className="rounded-2xl border border-slate-200 bg-slate-100 p-6 shadow-sm"
          >
            <span className="inline-block rounded-full bg-[#00c853]/15 px-3 py-1 text-xs font-bold text-[#00a844]">
              {card.badge}
            </span>
            <p className="mt-4 text-base font-semibold text-slate-900">
              {card.title}
            </p>
          </div>
        ))}
      </section>
    </main>
  );
}
