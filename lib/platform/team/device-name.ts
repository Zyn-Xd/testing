/** "Chrome on Windows", from what a browser says about itself. Order matters: Edge also says Chrome, and Chrome also says Safari. */
export function deviceName(agent: string | null) {
  const pick = (options: [RegExp, string][]) => options.find(([pattern]) => pattern.test(agent ?? ""))?.[1];
  const browser = pick([[/Edg/, "Edge"], [/OPR\//, "Opera"], [/SamsungBrowser/, "Samsung Internet"], [/Firefox|FxiOS/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"]]);
  const system = pick([[/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Android/, "Android"], [/Windows/, "Windows"], [/Mac OS X|Macintosh/, "Mac"], [/CrOS/, "Chromebook"], [/Linux/, "Linux"]]);
  return browser && system ? `${browser} on ${system}` : (browser ?? system ?? "Unknown device");
}
