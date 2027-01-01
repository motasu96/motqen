import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ramadanDay } from "@/lib/ramadan";

// The line above the home page's header, until the last day of Ramadan.
export default function RamadanStrip() {
  const t = useTranslations("Ramadan");
  if (ramadanDay() > 30) return null;
  return (
    <div className="bg-glow px-5 py-2 text-center text-[15px] font-semibold text-[#2B2117]">
      {t("bannerTitle")}: {t("bannerDesc")}{" "}
      <Link href="/ramadan" className="ms-2 whitespace-nowrap underline underline-offset-4">
        {t("bannerCta")}
      </Link>
    </div>
  );
}
