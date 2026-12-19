"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/I18nProvider";

export default function NotFound() {
  const { t, href } = useI18n();
  return (
    <div className="container-x flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <p className="eyebrow mb-4">{t.notFound.eyebrow}</p>
      <h1 className="h-display max-w-2xl text-4xl sm:text-6xl">{t.notFound.title}</h1>
      <p className="mt-5 max-w-md text-muted">{t.notFound.text}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href={href("/")} className="btn-primary">
          {t.actions.backHome}
        </Link>
        <Link href={href("/menu")} className="btn-outline">
          {t.actions.viewMenu}
        </Link>
      </div>
    </div>
  );
}
