import { getTranslations } from "next-intl/server";
import { Breadcrumb, Eyebrow } from "@/components/ui";

type Section = { title: string; body: string[] };

// The privacy policy, the terms and the child protection policy: same layout,
// each with its own messages.
export default async function PolicyPage({
  namespace,
  label,
}: {
  namespace: "Privacy" | "Terms" | "ChildSafety";
  label: string;
}) {
  const t = await getTranslations(namespace);
  const tNav = await getTranslations("Nav");
  const sections = t.raw("sections") as Section[];

  return (
    <div className="container-page section">
      <Breadcrumb items={[{ label: tNav("home"), href: "/" }, { label: label }]} />

      <div className="mx-auto mt-8 max-w-3xl">
        <Eyebrow>{t("eyebrow")}</Eyebrow>
        <h1 className="mt-4 text-2xl font-extrabold leading-snug text-ink sm:text-3xl">{t("title")}</h1>
        <p className="mt-3 text-sm text-ink-soft">{t("lastUpdated")}</p>
        <p className="mt-6 leading-loose text-ink-soft">{t("intro")}</p>

        <div className="mt-10 flex flex-col gap-8">
          {sections.map((s) => (
            <div key={s.title}>
              <h2 className="text-lg font-extrabold text-ink">{s.title}</h2>
              <div className="mt-3 flex flex-col gap-3">
                {s.body.map((p, i) => (
                  <p key={i} className="leading-loose text-ink-soft">
                    {p}
                  </p>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="card mt-10 flex flex-col gap-2 p-7">
          <h3 className="text-base font-extrabold text-ink">{t("contactTitle")}</h3>
          <p className="text-sm leading-relaxed text-ink-soft">{t("contactDesc")}</p>
        </div>
      </div>
    </div>
  );
}
