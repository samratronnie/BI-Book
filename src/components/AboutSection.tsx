export function AboutSection() {
  return (
    <section
      id="about"
      className="scroll-mt-20 border-b border-slate-200 bg-white py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-sm font-medium text-amber-700">About Us</p>
            <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              Bringing Quality Books to Readers Worldwide
            </h2>
            <p className="mt-4 text-sm text-slate-500">
              BI Books Publisher <span aria-hidden="true" className="mx-1.5">·</span> Headquartered
              in Kolkata, India
            </p>
          </div>

          <div className="space-y-10 lg:col-span-7">
            <div className="grid grid-cols-1 gap-8 sm:grid-cols-2">
              <div>
                <h3 className="font-serif text-xl font-semibold text-slate-900">Who We Are</h3>
                <p className="mt-3 text-base leading-relaxed text-slate-700">
                  BI Book is a modern publishing platform dedicated to bringing quality books to
                  readers worldwide. Our goal is to make discovering and accessing books simple,
                  engaging, and accessible for everyone.
                </p>
              </div>

              <div>
                <h3 className="font-serif text-xl font-semibold text-slate-900">Mission</h3>
                <p className="mt-3 text-base leading-relaxed text-slate-700">
                  To connect readers with valuable books across education, business, technology,
                  literature, and more.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 border-t border-slate-200 pt-8 sm:grid-cols-3">
              <div>
                <p className="font-serif text-lg font-semibold text-slate-900">
                  Editorial Rigor
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Every manuscript undergoes peer review, clear typesetting, and archival print
                  production.
                </p>
              </div>
              <div>
                <p className="font-serif text-lg font-semibold text-slate-900">
                  Eight Core Disciplines
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Spanning fiction, non-fiction, educational textbooks, technology, business,
                  literature, history, and science.
                </p>
              </div>
              <div>
                <p className="font-serif text-lg font-semibold text-slate-900">
                  Reader-First Access
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Available in hardcover, paperback, and digital editions with transparent ISBN
                  cataloging.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
