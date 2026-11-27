import { useState } from 'react';

export function AboutSection() {
  const [photoError, setPhotoError] = useState(false);

  return (
    <section
      id="about"
      className="scroll-mt-20 border-b border-slate-200 bg-white py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Portrait of Dr. Ratan Ghosh */}
          <div className="lg:col-span-4">
            <p className="text-sm font-medium text-amber-700">About Us</p>
            <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              Bharat International Book Press
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              A unit of Aami Bharat Bolchhi Trust <span aria-hidden="true" className="mx-1">·</span>{' '}
              Est. 2020, W.B, Bharat
            </p>

            <figure className="mt-6 max-w-sm rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="aspect-square w-full overflow-hidden rounded-md bg-slate-200">
                {!photoError ? (
                  <img
                    src="/assets/aistudio/Ratan_Ghosh_Photo_b4dc0e9d.jpeg"
                    alt="Dr. Ratan Ghosh, Director of Bharat International Book Press"
                    onError={() => setPhotoError(true)}
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-[#0F172A] px-6 text-center font-serif text-lg text-white">
                    Dr. Ratan Ghosh
                  </div>
                )}
              </div>
              <figcaption className="mt-3.5 border-t border-slate-200 pt-3">
                <p className="font-serif text-lg font-semibold text-slate-900">Dr. Ratan Ghosh</p>
                <p className="mt-0.5 text-xs font-medium text-amber-800">
                  Director · Bharat International Book Press
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Acclaimed Author &amp; Nonprofit Publication House Lead
                </p>
              </figcaption>
            </figure>
          </div>

          {/* Right Column: Official Publisher Statement & Signature */}
          <div className="lg:col-span-8 lg:pt-8">
            <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-6 sm:p-8 lg:p-10">
              <div className="space-y-5 text-base leading-relaxed text-slate-800 sm:text-[17px] sm:leading-8">
                <p>
                  BHARAT INTERNATIONAL BOOK PRESS is a unit of AAMI BHARAT BOLCHHI TRUST
                  established in 2020 under the provision of Society Act, is an Independent
                  Traditional Publication House from W.B, Bharat. The Press is widely known for
                  publishing Scholarly Books in English and Bengali. The House is devoted to
                  discovering and Publishing the works of Literature especially poetry, literary
                  fiction, and creative nonfictions of established and renowned Authors. This is a
                  nonprofit Publication House run by Dr. Ratan Ghosh, an acclaimed author and
                  established with the aims of promoting centuries old Bharatiya (भारतीय)
                  Philosophy, Culture and Literature.
                </p>

                <p>
                  What we look for is a blend of urgency of language, imagination, distinctiveness,
                  and craft. What we produce and how we produce it — from design to printing to
                  paper quality — honors the writing in books which boast the uniquely sensual look
                  and feel of a Bharat International Book Press book. Hope, readers and writers
                  alike will find here a space to express their views globally.
                </p>
              </div>

              <div className="mt-8 border-t border-slate-200 pt-5 text-right">
                <p className="font-serif text-base font-semibold text-slate-900">Director</p>
                <p className="mt-0.5 text-sm font-medium text-slate-700">
                  Bharat International Book Press
                </p>
              </div>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 border-t border-slate-200 pt-7 sm:grid-cols-3">
              <div>
                <h3 className="font-serif text-lg font-semibold text-slate-900">
                  English &amp; Bengali Scholarship
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Dedicated to poetry, literary fiction, creative nonfiction, and enduring academic
                  works.
                </p>
              </div>
              <div>
                <h3 className="font-serif text-lg font-semibold text-slate-900">
                  Bharatiya Heritage
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  A nonprofit initiative promoting centuries-old Bharatiya philosophy, culture, and
                  literature.
                </p>
              </div>
              <div>
                <h3 className="font-serif text-lg font-semibold text-slate-900">
                  Distinctive Bookcraft
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Honoring every manuscript through deliberate design, fine printing, and archival
                  paper quality.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
