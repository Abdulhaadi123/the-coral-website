'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import Header from '@/components/Header';
import FooterSection from '@/components/FooterSection';
import { FadeIn, ScaleIn, StaggerContainer, StaggerItem } from '@/components/Animated';
import {
  IconBrandIdentity,
  IconUiUx,
  IconWebsiteDesign,
  IconMobileApp,
  IconSocialMedia,
  IconPackaging,
  IconCampaign,
  IconDigitalAssets,
} from '@/components/icons/Icons';

export default function DesignPage() {
  return (
    <main className="min-h-screen bg-white text-[#111827] flex flex-col justify-between overflow-x-clip">
      
      {/* Header Navigation */}
      <Header />

      {/* Hero Section */}
      <section className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-[13.1%] pt-6 sm:pt-8 lg:pt-10 pb-16 w-full">
        <FadeIn direction="up">
          {/* Category Tag */}
          <span className="text-xs font-bold tracking-widest text-gray-500 uppercase block mb-4">
            DESIGN SERVICES
          </span>

          {/* Main Heading */}
          <h1 className="text-2xl sm:text-4xl md:text-5xl lg:text-[48px] font-semibold tracking-tight max-w-4xl mb-8" style={{ lineHeight: '1.10' }}>
            Design that looks sharp,{' '}
            <span className="text-gradient-figma">
              feels natural, and supports action
            </span>
          </h1>

          {/* Subtitle */}
          <p className="text-base sm:text-lg text-gray-700 max-w-3xl leading-relaxed">
            From brand identity and UI/UX to social media creatives, packaging, and campaign visuals, we create design systems that help your brand look consistent, feel credible, and move people closer to choosing you.
          </p>
        </FadeIn>
      </section>

      {/* Section 2: Brand Recognition & Trust */}
      <section className="w-full bg-[#F8FAFC] py-16 sm:py-20 border-t border-gray-100">
        <div className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-[13.1%]">
          <FadeIn direction="up">
            {/*
              Not the usual 12-column split: the comp needs >=545px for the heading
              and >=444px for the body, and no 12-col ratio gives both inside this
              grid. 1.25fr/1fr with a 32px gutter lands at 566/453, which does.
            */}
            <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-10 md:gap-8 items-stretch">

              {/* Left Title — 567px is the middle of the 545-589px window that keeps the comp's four-line break. */}
              <div className="flex flex-col justify-between">
                <h2 className="text-2xl sm:text-[48px] font-medium text-[#111827] leading-[1.25] tracking-[0px] max-w-[567px]">
                  Design that makes your brand easier to recognize, trust, and choose
                </h2>
              </div>

              {/* Right Description — 450px is the middle of the 444-457px window that reproduces the Figma line breaks. */}
              <div className="flex flex-col justify-between py-0.5 text-sm sm:text-base text-gray-700 leading-relaxed gap-4 sm:gap-6">
                <p className="max-w-[450px]">
                  Your brand is judged before a customer speaks to you. It shows up in your logo, website, packaging, ads, social content, and every visual touchpoint people see.
                </p>
                <p className="max-w-[450px]">
                  At The Coral Room, we help brands build a visual presence that feels clear, consistent, and ready to work across every customer touchpoint.
                </p>
                <p className="font-medium max-w-[450px]">
                  Our design work follows the Fourth-Dimension™ framework which keeps every creative decision connected to strategy, usability, performance, and growth.
                </p>
              </div>

            </div>
          </FadeIn>
        </div>
      </section>

      {/* Section 3: Design Services Grid (Gradient Mesh Section) */}
      <section className="w-full bg-[url('/images/cta-banner-bg.webp')] bg-cover bg-center py-16 sm:py-20 relative">
        <div className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-[13.1%] grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start relative z-10">

          {/* Left Heading */}
          <FadeIn direction="up" className="lg:col-span-5">
            <h2 className="text-2xl sm:text-4xl lg:text-5xl font-semibold text-[#111827] leading-tight max-w-md">
              Design services built for every brand touchpoint
            </h2>
          </FadeIn>

          {/* Right: 2-Column Cards Grid */}
          <StaggerContainer className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
            {[
              { Icon: IconBrandIdentity,  title: 'Brand Identity',        desc: 'Logo, color, typography, and visual direction for a clear brand look.' },
              { Icon: IconUiUx,           title: 'UI/UX Design',          desc: 'Website and app interfaces shaped around clarity, flow, and action.' },
              { Icon: IconWebsiteDesign,  title: 'Website Design',        desc: 'Responsive designs for websites, ecommerce stores, and landing pages.' },
              { Icon: IconMobileApp,      title: 'Mobile App Design',     desc: 'App screens and user flows built for smooth mobile interaction.' },
              { Icon: IconSocialMedia,    title: 'Social Media Creatives', desc: 'Branded posts, ads, stories, banners, and campaign assets.' },
              { Icon: IconPackaging,      title: 'Packaging Design',      desc: 'Product packaging that helps your brand stand out and feel credible.' },
              { Icon: IconCampaign,       title: 'Campaign Visuals',      desc: 'Creative assets for launches, offers, ads, emails, and promotions.' },
              { Icon: IconDigitalAssets,  title: 'Digital Design Assets', desc: 'Decks, brochures, profiles, lead magnets, and branded collateral.' },
            ].map(({ Icon, title, desc }) => (
              <StaggerItem
                key={title}
                className="bg-white/60 backdrop-blur-md border border-white/60 rounded-2xl p-4 sm:p-6 shadow-[0_4px_20px_rgba(0,0,0,0.03)] transition-all duration-300 hover:bg-white/80 hover:scale-[1.02]"
              >
                <div className="w-9 h-9 flex items-center justify-start text-[#111827] mb-3">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-[#111827] mb-1.5">{title}</h3>
                <p className="text-xs text-gray-700 leading-relaxed font-normal">{desc}</p>
              </StaggerItem>
            ))}
          </StaggerContainer>

        </div>
      </section>

      {/* ── Our Approach Section ── */}
      <section className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-[13.1%] py-16 sm:py-20 w-full">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-16 items-center">

          {/* Left: Fourth Dimension Graphic */}
          <ScaleIn className="md:col-span-5 flex items-center justify-center" delay={0.1}>
            <Image
              src="/images/fourth-dimension-graphic.webp"
              width={587}
              height={776}
              sizes="(min-width: 640px) 528px, 370px"
              alt="Fourth Dimension Framework - Design, Develop, Optimise, Marketing"
              className="shrink-0 w-full md:w-[132%] max-w-[449px] sm:max-w-[528px] h-auto object-contain drop-shadow-md hover:scale-[1.02] transition-transform duration-500 [aspect-ratio:587/776]"
            />
          </ScaleIn>

          {/* Right: Text Content */}
          <FadeIn direction="up" className="md:col-span-7 flex flex-col gap-5" delay={0.15}>
            <h2 className="text-2xl sm:text-4xl font-semibold text-[#111827] leading-tight">
              Our Approach
            </h2>
            <p className="text-base font-semibold text-gray-800">
              Design starts with direction, not decoration.
            </p>
            <div className="flex flex-col gap-4 text-sm sm:text-base text-gray-700 leading-relaxed">
              <p>
                Every design project at The Coral Room follows our Fourth-Dimension™ framework, a four-stage process that turns brand clarity into visual work people can recognise, trust, and act on.
              </p>
              <p>
                We study the brand, audience, market, message, and touchpoints before shaping the identity, interface, and creative assets. That keeps the work focused, consistent, and useful across every channel.
              </p>
            </div>

            {/* Buttons */}
            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 sm:gap-6 mt-2">
              <Link
                href="/fourth-dimension-framework"
                className="btn-hover-gradient group shrink-0 px-5 sm:px-6 py-3 rounded-full border border-[#111827] text-[#111827] font-semibold text-sm inline-flex items-center justify-between sm:justify-start gap-3 hover:border-transparent transition-all duration-300 whitespace-normal sm:whitespace-nowrap shadow-sm hover:scale-105 active:scale-95 text-center sm:text-left"
              >
                <span>Learn more about Fourth Dimension™</span>
                <span className="w-6 h-6 rounded-full border border-current flex items-center justify-center shrink-0 group-hover:rotate-45 transition-transform duration-300">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </Link>
              <Link
                href="/book-a-call"
                className="btn-cta group shrink-0 px-5 sm:px-6 py-3 rounded-full border border-[#111827] text-[#111827] font-semibold text-sm inline-flex items-center justify-between sm:justify-start gap-3 whitespace-normal sm:whitespace-nowrap shadow-sm text-center sm:text-left"
              >
                <span>Book a Discovery Call</span>
                <span className="w-6 h-6 rounded-full border border-current flex items-center justify-center shrink-0 group-hover:rotate-45 transition-transform duration-300">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </Link>
            </div>
          </FadeIn>

        </div>
      </section>

      {/* ── 4 Steps: Discover → Define → Develop → Drive ── */}
      <section className="w-full border-t border-gray-100 overflow-hidden">
        <div className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-[13.1%]">
        <StaggerContainer className="grid grid-cols-1 sm:grid-cols-4 gap-8 sm:gap-12 lg:gap-16">
          {[
            { num: '01', step: 'Discover', desc: 'Research, audit, and understanding' },
            { num: '02', step: 'Define',   desc: 'Strategy, positioning, and direction' },
            { num: '03', step: 'Develop',  desc: 'Design, build, and refine' },
            { num: '04', step: 'Drive',    desc: 'Launch, optimise, and grow' },
          ].map(({ num, step, desc }) => (
            <StaggerItem key={step} className="relative flex items-center py-8 sm:py-10 min-h-[100px]">
              {/* Ghost Number — exact original left position behind text */}
              <span
                className={`absolute top-1/2 -translate-y-1/2 text-[64px] sm:text-[100px] lg:text-[120px] font-extrabold text-[#F3F7F2] leading-none select-none pointer-events-none tracking-tight z-0 ${
                  num === '01'
                    ? '-left-2 sm:-left-4 lg:-left-6'
                    : '-left-4 sm:-left-10 lg:-left-14'
                }`}
                aria-hidden="true"
              >
                {num}
              </span>
              {/* Text — exact original left padding relative to number */}
              <div className="relative z-10 flex flex-col gap-1 min-w-0 pl-12 sm:pl-16 lg:pl-20">
                <span className="text-xs sm:text-sm font-bold text-[#78B249]">{step}</span>
                <span className="text-[10px] sm:text-xs lg:text-sm text-gray-600 leading-snug">{desc}</span>
              </div>
            </StaggerItem>
          ))}
        </StaggerContainer>
        </div>
      </section>

      {/* ── CTA Banner ── */}
      <section className="w-full bg-[url('/images/cta-banner-bg.webp')] bg-cover bg-center py-16 sm:py-20 relative">
        <div className="max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-[13.1%]">
        <FadeIn direction="up" className="max-w-3xl mx-auto flex flex-col items-center text-center gap-5 relative z-10">
          <h2 className="text-2xl sm:text-4xl font-semibold text-[#111827] tracking-tight leading-snug">
            Need sharper design direction, fast?
          </h2>
          {/* 648px is the middle of the 640-671px window that gives the Figma line breaks. */}
          <p className="text-sm sm:text-base text-gray-800 max-w-[648px] leading-relaxed font-medium">
            Start with a focused Design Clarity Session. We review your brand, website, visuals, and customer touchpoints, then map the clearest next move for your identity, UI, content, or campaigns.
          </p>
          <Link
            href="/book-a-call"
            className="btn-cta group mt-2 px-7 py-3 rounded-full border border-[#111827] bg-transparent text-[#111827] font-semibold text-sm inline-flex items-center gap-3"
          >
            <span>Book a Discovery Call</span>
            <span className="w-6 h-6 rounded-full border border-[#111827] flex items-center justify-center shrink-0 group-hover:rotate-45 transition-all duration-300">
              <ArrowUpRight className="w-3.5 h-3.5 text-[#111827]" />
            </span>
          </Link>
        </FadeIn>
        </div>
      </section>

      {/* Footer */}
      <FooterSection />

    </main>
  );
}
