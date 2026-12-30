import { readFileSync } from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import type { Tone } from "@/components/PageShell";
import { common, guideIds, guides } from "@/content/guides";
import type { Kind } from "@/features/toys/show";
import { texts } from "@/i18n";
import { locales, isLocale, type Locale } from "@/i18n/config";

/* Los muñecos los retrata scripts/retratos.mjs y la letra es la de la web. */
const piece = (file: string) => readFileSync(path.join(process.cwd(), "src/app/social/piezas", file));
const photo = (kind: Kind) => `data:image/png;base64,${piece(kind + ".png").toString("base64")}`;
const mark = () => `data:image/svg+xml;base64,${readFileSync(path.join(process.cwd(), "public/brand/marca.svg")).toString("base64")}`;
const shapes: Record<Kind, [number, number]> = { pc: [774, 507], tv: [826, 477], tablet: [594, 483], phone: [497, 467] };
const Portrait = ({ kind, wide, x = 0, y = 0 }: { kind: Kind; wide: number; x?: number; y?: number }) => {
  const [w, h] = shapes[kind];
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
  return <img src={photo(kind)} width={wide} height={(wide * h) / w} style={{ position: "absolute", left: x, top: y }} />;
};

type Card = { title: string; tone: Tone; toy: Kind };
const cards = (locale: Locale): Record<string, Card> => { const t = texts(locale), claim = t.meta.title.replace(/^.*?: /, ""); return {
  home: { title: claim[0].toUpperCase() + claim.slice(1), tone: "violet", toy: "pc" },
  ...Object.fromEntries(guideIds.map(id => [id, { title: guides[id][locale].title, tone: guides[id].tone, toy: guides[id].toy }])),
  hub: { title: common[locale].hubSearch, tone: "blue", toy: "tablet" }, descargar: { title: t.download.title, tone: "green", toy: "pc" },
  help: { title: t.pages.helpTitle, tone: "violet", toy: "phone" }, cambios: { title: t.pages.changesTitle, tone: "red", toy: "tablet" },
}; };
export const dynamic = "force-static";
export const dynamicParams = false;
export const generateStaticParams = () => locales.flatMap(locale => Object.keys(cards(locale)).map(id => ({ locale, file: id + ".png" })));

export async function GET(_: Request, { params }: { params: Promise<{ locale: string; file: string }> }) {
  const { locale, file } = await params;
  const guide = isLocale(locale) ? cards(locale)[file.replace(/\.png$/, "")] : undefined;
  if (!guide) return new Response(null, { status: 404 });
  const background = { violet: "#3b1c9c", green: "#07543e", blue: "#0b4fa8", red: "#a5233f" }[guide.tone];
  const home = file === "home.png", [w, h] = shapes[guide.toy], tall = Math.min(430, (500 * h) / w), wide = (tall * w) / h;
  return new ImageResponse(
    <div style={{ display: "flex", position: "relative", width: "100%", height: "100%", background, color: "white", fontFamily: "Inter" }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", width: 660, height: "100%", paddingLeft: 72 }}>
        <div style={{ display: "flex", alignItems: "center", fontSize: 46, letterSpacing: "-.035em", marginBottom: 36 }}>
          {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
          <img src={mark()} width={76} height={76} style={{ marginRight: 18 }} />browscreen</div>
        <div style={{ display: "flex", fontSize: guide.title.length > 44 ? 58 : 70, lineHeight: 1.08, letterSpacing: "-.035em" }}>{guide.title}</div>
      </div>
      {home ? [<Portrait key="tv" kind="tv" wide={540} x={620} y={60} />, <Portrait key="tablet" kind="tablet" wide={330} x={590} y={312} />, <Portrait key="phone" kind="phone" wide={270} x={890} y={330} />] : <Portrait kind={guide.toy} wide={wide} x={910 - wide / 2} y={315 - tall / 2} />}
    </div>, { width: 1200, height: 630, fonts: [{ name: "Inter", data: piece("inter-bold.ttf"), weight: 700 }] });
}
