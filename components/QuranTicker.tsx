"use client";

import { useEffect, useState } from "react";
import { quranQuotes } from "@/data/quranQuotes";

const ROTATE_MS = 6000;

export default function QuranTicker() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % quranQuotes.length);
    }, ROTATE_MS);
    return () => clearInterval(id);
  }, []);

  const quote = quranQuotes[index];

  return (
    <div dir="rtl" lang="ar" className="flex min-h-[7.5rem] items-center justify-center px-5 py-4 text-center sm:min-h-[5.5rem]">
      <div key={index} className="animate-fade-up flex flex-col items-center gap-1">
        <p className="max-w-4xl text-lg font-semibold leading-relaxed text-ink">{quote.text}</p>
        <span className="text-sm font-medium text-gold-dark">{quote.source}</span>
      </div>
    </div>
  );
}
