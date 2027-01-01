"use client";

import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { ReactNode, useEffect } from "react";
import BookingBar, { hasBookingBar } from "./BookingBar";
import Header from "./Header";
import RamadanStrip from "./RamadanStrip";
import Footer from "./Footer";
import PageTransition from "./PageTransition";
import DonatePopup from "./DonatePopup";
import ChatWidget from "./ChatWidget";
import WhatsAppButton from "./WhatsAppButton";

export default function SiteChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const t = useTranslations("Nav");
  // The sign-up page used to leave the whole form, password included, in the
  // browser. Clear it from devices that signed up back then.
  useEffect(() => {
    try {
      localStorage.removeItem("motqen_booking");
      localStorage.removeItem("motqen_onboarding");
    } catch {}
  }, []);

  const isDashboard = pathname?.startsWith("/dashboard") || pathname?.startsWith("/admin");

  if (isDashboard) {
    return (
      <>
        <a
          href="#main-content"
          className="sr-only z-[200] rounded-pill bg-ink px-5 py-2.5 text-sm font-bold text-white focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
        >
          {t("skipToContent")}
        </a>
        <main id="main-content" className="flex-1">
          <PageTransition pathname={pathname}>{children}</PageTransition>
        </main>
      </>
    );
  }

  const bookingBar = hasBookingBar(pathname);
  // On a phone the floating buttons would sit on top of these forms' buttons.
  const isForm = pathname === "/signup" || pathname === "/join-as-teacher";

  return (
    <>
      <a
        href="#main-content"
        className="sr-only z-[200] rounded-pill bg-ink px-5 py-2.5 text-sm font-bold text-white focus:not-sr-only focus:fixed focus:start-4 focus:top-4"
      >
        {t("skipToContent")}
      </a>
      {pathname === "/" && <RamadanStrip />}
      <Header />
      <main id="main-content" className="flex-1">
        <PageTransition pathname={pathname}>{children}</PageTransition>
      </main>
      <Footer />
      <DonatePopup />
      {bookingBar && <BookingBar />}
      {/* --bar lifts the floating buttons, and the page's end, above the bar. */}
      <div className={bookingBar ? "max-md:pb-[var(--bar)] max-md:[--bar:4.75rem]" : isForm ? "max-md:hidden" : undefined}>
        <ChatWidget />
        <WhatsAppButton />
      </div>
    </>
  );
}
