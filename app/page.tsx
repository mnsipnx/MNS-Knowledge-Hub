import PublicHeader from "@/components/PublicHeader";
import UtilityBar from "@/components/UtilityBar";
import { caseStudies, contact, hero, products } from "@/lib/content";
import { btnPrimary, card } from "@/lib/ui";

export default function HomePage() {
  return (
    <>
      <UtilityBar label="Managed Network Services" />
      <PublicHeader />

      <main>
        {/* Hero */}
        <section
          id="about"
          className="border-b border-border bg-surface-alt/60 px-6 py-16 md:py-20"
        >
          <div className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-2">
            <div>
              <h1 className="font-heading text-3xl font-bold leading-tight text-ink md:text-4xl">
                {hero.headline}
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-copy">
                {hero.intro}
              </p>
              <a href="#products" className={`${btnPrimary} mt-6`}>
                {hero.buttonLabel}
              </a>
            </div>
            <div className="flex h-56 items-center justify-center rounded-[14px] border-[1.5px] border-dashed border-border-strong bg-placeholder text-xs text-muted md:h-64">
              Hero image
            </div>
          </div>
        </section>

        {/* Products and services */}
        <section id="products" className="mx-auto max-w-6xl px-6 py-14">
          <h2 className="font-heading text-2xl font-bold text-ink">
            Products and services
          </h2>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {products.map((product) => (
              <article key={product.title} className={`${card} flex flex-col gap-3 p-6`}>
                <div className="flex h-28 items-center justify-center rounded-[12px] border-[1.5px] border-dashed border-border-strong bg-placeholder text-xs text-muted">
                  Image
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
        </section>

        {/* Case studies */}
        <section
          id="case-studies"
          className="border-y border-border bg-surface-alt/60 px-6 py-14"
        >
          <div className="mx-auto max-w-6xl">
            <h2 className="font-heading text-2xl font-bold text-ink">
              {caseStudies.title}
            </h2>
            <p className="mt-3 max-w-2xl text-sm text-copy">
              {caseStudies.description}
            </p>
          </div>
        </section>

        {/* Contact */}
        <section id="contact" className="mx-auto max-w-6xl px-6 py-14">
          <div className={`${card} p-6 md:p-8`}>
            <h2 className="font-heading text-2xl font-bold text-ink">
              {contact.title}
            </h2>
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="font-heading text-xs font-semibold uppercase text-muted">
                  Email
                </dt>
                <dd className="mt-1 text-ink">
                  <a
                    href={`mailto:${contact.email}`}
                    className="underline decoration-border-strong underline-offset-2 hover:text-brand-red"
                  >
                    {contact.email}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="font-heading text-xs font-semibold uppercase text-muted">
                  Phone
                </dt>
                <dd className="mt-1 text-ink">{contact.phone}</dd>
              </div>
              <div>
                <dt className="font-heading text-xs font-semibold uppercase text-muted">
                  Address
                </dt>
                <dd className="mt-1 text-ink">{contact.address}</dd>
              </div>
            </dl>
          </div>
        </section>
      </main>
    </>
  );
}
