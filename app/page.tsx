import type { CSSProperties } from "react";
import Image from "next/image";
import HomeMotion from "@/components/HomeMotion";
import PublicHeader from "@/components/PublicHeader";
import UtilityBar from "@/components/UtilityBar";
import {
  caseStudies,
  contact,
  hero,
  howWeWork,
  products,
  productsSection,
  utilityLabel,
  whoWeServe,
  whyMns,
} from "@/lib/content";
import { btnPrimary, card, chip } from "@/lib/ui";

function delayStyle(varName: "--hero-delay" | "--reveal-delay", ms: number): CSSProperties {
  return { [varName]: `${ms}ms` } as CSSProperties;
}

export default function HomePage() {
  return (
    <>
      <HomeMotion />
      <UtilityBar label={utilityLabel} />
      <PublicHeader />

      <main>
        {/* 1. Hero */}
        <section
          id="about"
          className="border-b border-border bg-surface-alt/60 px-6 py-16 md:py-20"
        >
          <div className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-2">
            <div>
              <h1
                className="home-hero-enter font-heading text-3xl font-bold leading-tight text-ink md:text-4xl"
                style={delayStyle("--hero-delay", 0)}
              >
                {hero.headline}
              </h1>
              <p
                className="home-hero-enter mt-4 max-w-xl text-base leading-relaxed text-copy"
                style={delayStyle("--hero-delay", 100)}
              >
                {hero.intro}
              </p>
              <div
                className="home-hero-enter mt-6"
                style={delayStyle("--hero-delay", 200)}
              >
                <a
                  href={hero.buttonHref}
                  className={`${btnPrimary} home-btn gap-2 duration-200`}
                >
                  {hero.buttonLabel}
                  <span aria-hidden className="home-btn-arrow">
                    →
                  </span>
                </a>
              </div>
            </div>
            <div
              className="home-hero-enter overflow-hidden rounded-[14px] border border-border bg-white shadow-[0_1px_1.5px_rgba(0,0,0,0.06)]"
              style={delayStyle("--hero-delay", 160)}
            >
              <Image
                src={hero.image.src}
                alt={hero.image.alt}
                width={hero.image.width}
                height={hero.image.height}
                preload
                sizes="(min-width: 768px) 50vw, 100vw"
                className="block h-auto w-full object-cover"
              />
            </div>
          </div>
        </section>

        {/* 2. Why MNS */}
        <section className="mx-auto max-w-6xl px-6 py-14">
          <h2
            data-reveal
            className="font-heading text-2xl font-bold text-ink"
          >
            {whyMns.title}
          </h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {whyMns.items.map((item, idx) => (
              <article
                key={item.title}
                data-reveal
                style={delayStyle("--reveal-delay", idx * 80)}
                className={`${card} home-card flex flex-col gap-2 p-5`}
              >
                <h3 className="font-heading text-base font-bold text-ink">
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed text-copy">
                  {item.description}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* 3. Products and services */}
        <section
          id="products"
          className="border-y border-border bg-surface-alt/60 px-6 py-14"
        >
          <div className="mx-auto max-w-6xl">
            <h2
              data-reveal
              className="font-heading text-2xl font-bold text-ink"
            >
              {productsSection.title}
            </h2>
            <div className="mt-6 grid gap-6 md:grid-cols-3">
              {products.map((product, idx) => (
                <article
                  key={product.title}
                  data-reveal
                  style={delayStyle("--reveal-delay", idx * 80)}
                  className={`${card} home-card flex flex-col gap-3 p-6`}
                >
                  <div className="h-32 overflow-hidden rounded-[12px] border border-border bg-white">
                    <Image
                      src={product.image.src}
                      alt={product.image.alt}
                      width={product.image.width}
                      height={product.image.height}
                      sizes="(min-width: 768px) 33vw, 100vw"
                      className="home-card-img h-full w-full object-cover"
                    />
                  </div>
                  <h3 className="font-heading text-base font-bold text-ink">
                    {product.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-copy">
                    {product.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 4. How we work */}
        <section className="mx-auto max-w-6xl px-6 py-14">
          <h2
            data-reveal
            className="font-heading text-2xl font-bold text-ink"
          >
            {howWeWork.title}
          </h2>
          <ol className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {howWeWork.steps.map((step, idx) => (
              <li
                key={step.number}
                data-reveal
                style={delayStyle("--reveal-delay", idx * 80)}
                className={`${card} home-card flex flex-col gap-2 p-5`}
              >
                <span className="font-heading text-2xl font-bold text-brand-red">
                  {step.number}
                </span>
                <h3 className="font-heading text-base font-bold text-ink">
                  {step.title}
                </h3>
                <p className="text-sm leading-relaxed text-copy">
                  {step.description}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* 5. Who we serve */}
        <section className="border-y border-border bg-surface-alt/60 px-6 py-14">
          <div className="mx-auto max-w-6xl">
            <h2
              data-reveal
              className="font-heading text-2xl font-bold text-ink"
            >
              {whoWeServe.title}
            </h2>
            <p
              data-reveal
              style={delayStyle("--reveal-delay", 80)}
              className="mt-2 text-sm text-copy"
            >
              {whoWeServe.intro}
            </p>
            <ul className="mt-5 flex flex-wrap gap-2">
              {whoWeServe.tags.map((tag, idx) => (
                <li
                  key={tag}
                  data-reveal
                  style={delayStyle("--reveal-delay", idx * 80)}
                  className={`${chip} px-3.5 py-1.5 text-xs`}
                >
                  {tag}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 6. Case studies */}
        <section id="case-studies" className="mx-auto max-w-6xl px-6 py-14">
          <h2
            data-reveal
            className="font-heading text-2xl font-bold text-ink"
          >
            {caseStudies.sectionTitle}
          </h2>
          <article
            data-reveal
            style={delayStyle("--reveal-delay", 80)}
            className={`${card} home-card mt-6 max-w-3xl p-6 md:p-8`}
          >
            <h3 className="font-heading text-lg font-bold text-ink">
              {caseStudies.title}
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-copy">
              {caseStudies.text}
            </p>
          </article>
        </section>

        {/* 7. Contact */}
        <section
          id="contact"
          className="border-t border-border bg-surface-alt/60 px-6 py-14"
        >
          <div className="mx-auto max-w-6xl">
            <div data-reveal className={`${card} p-6 md:p-8`}>
              <h2 className="font-heading text-2xl font-bold text-ink">
                {contact.title}
              </h2>
              <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
                <div>
                  <dt className="font-heading text-xs font-semibold uppercase text-muted">
                    {contact.labels.email}
                  </dt>
                  <dd className="mt-1 text-ink">
                    <a
                      href={`mailto:${contact.email}`}
                      className="underline decoration-border-strong underline-offset-2 transition-colors duration-200 hover:text-brand-red"
                    >
                      {contact.email}
                    </a>
                  </dd>
                </div>
                <div>
                  <dt className="font-heading text-xs font-semibold uppercase text-muted">
                    {contact.labels.phone}
                  </dt>
                  <dd className="mt-1 text-ink">{contact.phone}</dd>
                </div>
                <div>
                  <dt className="font-heading text-xs font-semibold uppercase text-muted">
                    {contact.labels.address}
                  </dt>
                  <dd className="mt-1 text-ink">{contact.address}</dd>
                </div>
              </dl>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
