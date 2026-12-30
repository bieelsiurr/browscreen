/** Robots que se identifican. No cuentan. */
export const isBot = (agent: string | null) => !agent || /bot|crawl|spider|slurp|preview|monitor|headlesschrome|lighthouse/i.test(agent);

const first = (agent: string, options: [RegExp, string][]) => options.find(([pattern]) => pattern.test(agent))?.[1] ?? "Otro";
/** Solo la familia, nunca la versión ni el modelo. El orden importa: casi todos dicen ser Chrome y Safari. */
export const browserOf = (agent: string) => first(agent, [
  [/Edg(e|A|iOS)?\//, "Edge"], [/OPR\/|Opera/, "Opera"], [/SamsungBrowser/, "Samsung Internet"], [/Firefox|FxiOS/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"],
]);
export const isTv = (agent: string) => /Smart-?TV|Web0S|webOS|Tizen.*TV|BRAVIA|VIDAA|GoogleTV|Android TV|\bAFT[A-Z]/i.test(agent);
export const systemOf = (agent: string) => (isTv(agent) ? "Tele" : first(agent, [
  [/Windows/, "Windows"], [/Android/, "Android"], [/iPhone|iPad|iPod/, "iOS"], [/Mac OS X/, "macOS"], [/CrOS/, "ChromeOS"], [/Linux/, "Linux"],
]));
