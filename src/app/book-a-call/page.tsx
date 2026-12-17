'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Header from '@/components/Header';
import { ArrowUpRight, Loader2 } from 'lucide-react';
import { FadeIn, StaggerContainer, StaggerItem } from '@/components/Animated';
import { IconLayersStep } from '@/components/icons/Icons';
import { trackGaEvent } from '@/lib/analytics';

const EMPTY_FORM = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  company: '',
  website: '',
  message: '',
  hasBrief: '',
};

export default function BookACallPage() {
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const setField = (key: keyof typeof EMPTY_FORM, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;

    setSending(true);
    setError('');

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Something went wrong. Please try again.');
        return;
      }

      setForm(EMPTY_FORM);
      setSubmitted(true);
      trackGaEvent('book_a_call_submit', { page_path: '/book-a-call' });
    } catch {
      setError('Network error. Please check your connection and try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="min-h-screen flex flex-col bg-white overflow-x-clip relative">
      <Header />

      <div className="flex flex-col lg:flex-row flex-1">

        {/* ── LEFT COLUMN (Form) — carries the hero indent: its h1 sits directly
             under the hamburger, so it takes the same +56 as every other hero ── */}
        <div className="w-full lg:w-1/2 bg-white px-5 sm:px-8 lg:px-[13.1%] lg:pr-12 pt-0 pb-16 flex flex-col justify-between">

          {submitted ? (
            /* ── SUCCESS STATE ── */
            <div className="w-full max-w-lg my-auto">
              <div
                className="relative rounded-3xl overflow-hidden p-10 sm:p-14 flex flex-col items-start gap-6"
                style={{ background: 'linear-gradient(135deg, #9FE66F 0%, #78B249 50%, #21A0A3 100%)' }}
              >
                {/* Decorative circles */}
                <div className="absolute -top-10 -right-10 w-48 h-48 rounded-full bg-white/10 blur-3xl pointer-events-none" />
                <div className="absolute bottom-0 left-0 w-32 h-32 rounded-full bg-black/10 blur-2xl pointer-events-none" />

                {/* Checkmark */}
                <div className="relative z-10 w-16 h-16 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center border border-white/30 shadow-lg">
                  <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </div>

                <div className="relative z-10 flex flex-col gap-3">
                  <span className="text-xs font-bold tracking-widest text-white/70 uppercase">
                    Submission Received
                  </span>
                  <h2 className="text-3xl sm:text-4xl font-semibold text-white leading-tight">
                    We&apos;ve got<br />your details!
                  </h2>
                  <p className="text-sm sm:text-base text-white/85 leading-relaxed max-w-sm">
                    Our team will review your information and reach out within{' '}
                    <strong className="text-white">1–2 business days</strong>{' '}
                    with a clear next step for your project.
                  </p>
                </div>

                <div className="relative z-10 w-full border-t border-white/20 pt-5 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  <Link
                    href="/"
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-white text-[#111827] font-semibold text-sm hover:bg-white/90 transition-all duration-200 shadow-sm"
                  >
                    ← Back to Home
                  </Link>
                  <Link
                    href="/portfolio"
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full border border-white/40 text-white font-semibold text-sm hover:bg-white/10 transition-all duration-200"
                  >
                    View Our Work ↗
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            /* ── FORM STATE ── */
            <FadeIn direction="up" className="w-full max-w-lg my-auto">
              <h1 className="text-3xl sm:text-4xl font-semibold text-[#111827] mb-3">
                Book a Discovery Call
              </h1>
              <p className="text-xs sm:text-sm text-gray-600 mb-8 max-w-md leading-relaxed">
                Tell us what you&apos;re building, fixing, or trying to grow. We&apos;ll review your details and come back with a clear next step.
              </p>

              <form onSubmit={handleSubmit} className="flex flex-col gap-5 w-full">

                {/* Row 1 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="bc-first-name" className="text-xs font-semibold text-gray-700">
                      First name <span className="text-red-400">*</span>
                    </label>
                    <input
                      id="bc-first-name"
                      autoComplete="given-name"
                      value={form.firstName}
                      onChange={(e) => setField('firstName', e.target.value)}
                      type="text"
                      required
                      className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#78B249] transition-colors"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="bc-last-name" className="text-xs font-semibold text-gray-700">
                      Last name <span className="text-red-400">*</span>
                    </label>
                    <input
                      id="bc-last-name"
                      autoComplete="family-name"
                      value={form.lastName}
                      onChange={(e) => setField('lastName', e.target.value)}
                      type="text"
                      required
                      className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#78B249] transition-colors"
                    />
                  </div>
                </div>

                {/* Row 2 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="bc-email" className="text-xs font-semibold text-gray-700">
                      Work email <span className="text-red-400">*</span>
                    </label>
                    <input
                      id="bc-email"
                      autoComplete="email"
                      value={form.email}
                      onChange={(e) => setField('email', e.target.value)}
                      type="email"
                      required
                      className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#78B249] transition-colors"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="bc-phone" className="text-xs font-semibold text-gray-700">
                      Phone / WhatsApp
                    </label>
                    <input
                      id="bc-phone"
                      autoComplete="tel"
                      value={form.phone}
                      onChange={(e) => setField('phone', e.target.value)}
                      type="tel"
                      className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#78B249] transition-colors"
                    />
                  </div>
                </div>

                {/* Row 3 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="bc-company" className="text-xs font-semibold text-gray-700">
                      Company or brand name
                    </label>
                    <input
                      id="bc-company"
                      autoComplete="organization"
                      value={form.company}
                      onChange={(e) => setField('company', e.target.value)}
                      type="text"
                      className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#78B249] transition-colors"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="bc-website" className="text-xs font-semibold text-gray-700">
                      Website or social link
                    </label>
                    <input
                      id="bc-website"
                      autoComplete="url"
                      value={form.website}
                      onChange={(e) => setField('website', e.target.value)}
                      type="text"
                      inputMode="url"
                      placeholder="e.g. yourwebsite.com or social link"
                      className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#78B249] transition-colors"
                    />
                  </div>
                </div>

                {/* Textarea */}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="bc-message" className="text-xs font-semibold text-gray-700">
                    What do you need help with?
                  </label>
                  <textarea
                      id="bc-message"
                      value={form.message}
                      onChange={(e) => setField('message', e.target.value)}
                    rows={4}
                    className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#78B249] transition-colors resize-none"
                  />
                </div>

                {/* Radio */}
                <fieldset className="flex flex-col gap-2 border-0 p-0 m-0 min-w-0">
                  <legend className="mb-2 text-xs font-semibold text-gray-700">
                    Do you already have a project brief?
                  </legend>
                  <p className="text-xs text-gray-600">A few notes, deck, or rough outline is enough.</p>
                  <div className="flex items-center gap-6 mt-1">
                    <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                      <input type="radio" name="brief" value="yes" checked={form.hasBrief === 'yes'} onChange={() => setField('hasBrief', 'yes')} className="accent-[#78B249]" />
                      Yes
                    </label>
                    <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                      <input type="radio" name="brief" value="no" checked={form.hasBrief === 'no'} onChange={() => setField('hasBrief', 'no')} className="accent-[#78B249]" />
                      No
                    </label>
                  </div>
                </fieldset>

                {/* Error message */}
                {error && (
                  <p className="text-sm text-red-500 font-medium" role="alert">
                    {error}
                  </p>
                )}

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={sending}
                  className="group self-start mt-2 inline-flex items-center gap-3 px-7 py-3 rounded-full bg-[#111827] text-white font-semibold text-sm hover:bg-[#111827]/90 transition-all duration-300 shadow-md hover:scale-105 active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:scale-100"
                >
                  <span>{sending ? 'Sending...' : 'Submit'}</span>
                  <span className="w-6 h-6 rounded-full border border-white flex items-center justify-center shrink-0 group-hover:rotate-45 transition-transform duration-300">
                    {sending ? (
                      <Loader2 className="w-3.5 h-3.5 text-white animate-spin" />
                    ) : (
                      <ArrowUpRight className="w-3.5 h-3.5 text-white" />
                    )}
                  </span>
                </button>

              </form>
          </FadeIn>
          )}

          <div />
        </div>

        {/* ── RIGHT COLUMN ── */}
        <div className="w-full lg:w-1/2 bg-[url('/images/cta-banner-bg.webp')] bg-cover bg-center px-5 sm:px-8 lg:px-[13.1%] lg:pl-12 pt-4 pb-16 flex flex-col justify-between">

          <StaggerContainer className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 sm:gap-x-12 gap-y-10 sm:gap-y-12 w-full max-w-xl my-auto">
            {[
              {
                tag: 'STEP 1',
                title: 'Book a Discovery Call',
                desc: 'We talk through your business, current digital presence, goals, problems, and what you want to improve first.',
              },
              {
                tag: 'STEP 2',
                title: 'We Find the Opportunity',
                desc: 'We review what you need, where the gaps are, and which services can make the strongest impact. You get a practical direction with scope, timelines, and budget range.',
              },
              {
                tag: 'STEP 3',
                title: 'We Shape the Plan',
                desc: 'We refine the priorities, ask the right questions, and agree on the best way forward before anything is signed.',
              },
              {
                tag: 'STEP 4',
                title: 'We Start the Work',
                desc: 'Once the proposal is approved, we move ahead with a defined scope, shared responsibilities, and a focused plan of action.',
              },
            ].map(({ tag, title, desc }) => (
              <StaggerItem key={tag} className="flex flex-col">
                <div className="flex items-center gap-2.5 mb-1">
                  <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-sm shrink-0">
                    <IconLayersStep className="w-3.5 h-3.5 text-[#555555]" />
                  </div>
                  <span className="text-[11px] font-semibold tracking-wider text-gray-600 uppercase">{tag}</span>
                </div>
                <h2 className="text-base sm:text-lg font-semibold text-[#111827] mt-2 mb-1.5">{title}</h2>
                <p className="text-xs sm:text-sm text-gray-700 leading-relaxed font-normal">{desc}</p>
              </StaggerItem>
            ))}
          </StaggerContainer>

          <div />
        </div>

      </div>

      {/* ── FIGMA CUSTOM DARK FOOTER FOR BOOK A CALL PAGE ── */}
      <section className="w-full px-4 sm:px-8 pb-8 pt-6 bg-white">
        <div className="max-w-[1600px] mx-auto bg-[#202020] rounded-[32px] sm:rounded-[40px] px-8 sm:px-16 lg:px-20 pt-12 sm:pt-16 pb-8 flex flex-col justify-between min-h-[360px] relative overflow-hidden shadow-2xl">
          
          {/* Massive "the coral room." Logo Banner */}
          <div className="w-full flex justify-center items-center my-auto py-6">
            <Image
              src="/images/the-coral-room-footer-logo.webp"
              alt="the coral room."
              width={1400}
              height={300}
              className="w-full h-auto max-h-[160px] sm:max-h-[220px] object-contain brightness-200 opacity-30 hover:opacity-50 transition-opacity duration-500"
            />
          </div>

          {/* Bottom Divider & Row matching Figma */}
          <div className="w-full border-t border-white/15 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm text-gray-400 font-medium">
            <a
              href="mailto:info@thecoralroom.co"
              className="underline hover:text-white transition-colors cursor-pointer"
            >
              info@thecoralroom.co
            </a>
            <span className="text-gray-400">Ready to get started?</span>
          </div>

        </div>
      </section>

    </main>
  );
}
