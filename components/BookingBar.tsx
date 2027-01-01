import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

const PAGES = ["/", "/about", "/programs", "/teachers", "/pricing", "/articles", "/ramadan", "/faq"];

// Pages a visitor reads before signing up. A teacher's own page already has
// its booking box.
export function hasBookingBar(pathname: string): boolean {
  return PAGES.includes(pathname) || pathname.startsWith("/programs/") || pathname.startsWith("/articles/");
}

// Phones only: stays at the bottom of the screen while the page scrolls.
export default function BookingBar() {
  const t = useTranslations("Cta");
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card px-4 py-3 md:hidden">
      <Link href="/signup" className="btn-primary w-full text-base">
        {t("book")}
      </Link>
    </div>
  );
}
