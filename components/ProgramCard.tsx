import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Program } from "@/data/programs";
import { localize } from "@/lib/localize";

export default function ProgramCard({ program }: { program: Program }) {
  const locale = useLocale();
  const t = useTranslations("Programs");
  const p = localize(program, locale);

  return (
    <div className="group relative flex flex-col gap-4">
      {program.featured && (
        <span className="badge absolute start-3 top-3 z-10">{t("mostRequested")}</span>
      )}
      <div className="relative aspect-[3/2] overflow-hidden rounded-2xl">
        <Image
          src={program.image}
          alt={p.title}
          fill
          sizes="(min-width: 1024px) 380px, 90vw"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <h3 className="text-xl font-bold text-ink">{p.title}</h3>
        <p className="text-base leading-relaxed text-ink-soft">{p.short}</p>
      </div>
      <Link
        href={`/programs/${program.slug}`}
        className="text-base font-semibold text-gold-dark hover:underline"
      >
        {t("viewDetails")}
      </Link>
    </div>
  );
}
