import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Breadcrumb } from "@/components/ui";

type Item = { q: string; a: string; href?: string; link?: string };

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Faq" });
  return { title: t("metaTitle"), description: t("metaDescription") };
}

export default async function FaqPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Faq");
  const tNav = await getTranslations("Nav");
  const items = t.raw("items") as Item[];

  return (
    <div className="container-page section">
      <Breadcrumb items={[{ label: tNav("home"), href: "/" }, { label: t("nav") }]} />

      <div className="mx-auto mt-8 max-w-3xl">
        <h1 className="text-3xl font-bold leading-snug text-ink sm:text-4xl">{t("title")}</h1>
        <p className="mt-3 text-lg text-ink-soft">
          {t("intro")}{" "}
          <Link href="/contact" className="font-semibold text-gold-dark hover:underline">
            {t("contact")}
          </Link>
        </p>

        <div className="mt-10 border-t border-line">
          {items.map((item) => (
            <details key={item.q} className="group border-b border-line">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-lg py-5 text-lg font-semibold text-ink hover:text-gold-dark focus-visible:outline-2 focus-visible:outline-gold-dark [&::-webkit-details-marker]:hidden">
                {item.q}
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-5 w-5 shrink-0 text-gold-dark transition-transform group-open:rotate-180"
                  aria-hidden="true"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </summary>
              <div className="pb-6 leading-loose text-ink-soft">
                <p>{item.a}</p>
                {item.href && (
                  <Link href={item.href} className="mt-1 inline-block font-semibold text-gold-dark hover:underline">
                    {item.link}
                  </Link>
                )}
              </div>
            </details>
          ))}
        </div>
      </div>
    </div>
  );
}
