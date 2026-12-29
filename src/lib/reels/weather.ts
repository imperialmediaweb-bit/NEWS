import { getStateWeather, type CityWeather } from "@/lib/local-data";
import type { ReelScript } from "./script";

/**
 * The morning weather video. Written by code from the National Weather Service forecast,
 * so every figure on screen is the official one and no model can change a number or a name.
 */
const SKY: [RegExp, string[], string][] = [
  [/thunder|t-storm/i, ["storm clouds sky", "dark clouds city", "lightning sky", "storm clouds field"], "storm clouds"],
  [/snow|flurr|sleet|ice|freez|wintry/i, ["snow street", "snow trees", "snowy road", "snow park"], "snow"],
  [/rain|shower|drizzle/i, ["rain street", "rain window", "rain puddle", "umbrella rain street"], "rain"],
  [/fog|haze|smoke/i, ["fog road", "foggy morning trees", "fog city", "misty field"], "fog"],
  [/wind|breez/i, ["wind trees", "windy field grass", "flag wind sky", "clouds moving sky"], "clouds"],
  [/cloud|overcast/i, ["cloudy sky", "clouds over city", "overcast sky trees", "gray clouds field"], "clouds"],
  [/sun|clear|fair|hot/i, ["blue sky sun", "sunny park trees", "sunny city street", "sunrise field"], "blue sky"],
];

/** "Chance Showers And Thunderstorms then Mostly Cloudy" becomes "a chance of showers and thunderstorms". */
const sky = (short: string) => short.split(/\s+then\s+/i)[0].trim().toLowerCase()
  .replace(/^slight chance (of )?/, "a slight chance of ").replace(/^chance (of )?/, "a chance of ").replace(/\bt-storms\b/g, "thunderstorms");

export const weatherDay = () => new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "long", month: "long", day: "numeric" }).format(new Date());

/** Null until the daytime forecast of every city is out (before about 6 AM local time it still speaks of the night). */
export async function weatherScript(paper: string, state: string): Promise<{ script: ReelScript; cities: string[] } | null> {
  const all = (await getStateWeather(state)).filter((c): c is CityWeather & { high: number } => !!c && c.unit === "F" && typeof c.high === "number" && !!c.short).slice(0, 4);
  if (all.length < 3 || all.some((c) => !c.isDay)) return null;
  const [weekday] = weatherDay().split(",");
  const used: Record<string, number> = {};
  const lines = all.map((c) => {
    const kind = SKY.find(([re]) => re.test(c.short)) || SKY[SKY.length - 1], n = (used[kind[2]] = (used[kind[2]] || 0) + 1) - 1;
    const text = sky(c.short), low = typeof c.low === "number" && c.low < c.high ? ` and a low of ${c.low} tonight` : "";
    return { say: `${c.city}: ${text}, with a high of ${c.high}${low}.`, mark: `high of ${c.high}`, photo: kind[1][n % kind[1].length], photo2: kind[2] };
  });
  const names = all.map((c) => c.city), list = `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return {
    cities: names,
    script: {
      cover: `${state} Weather`.length <= 34 ? `${state} Weather` : "Weather Forecast",
      lines: [
        { say: `Here is the ${weekday} forecast across ${state}.`, mark: `${weekday} forecast`, photo: "sunrise sky", photo2: "sky" },
        ...lines,
        { say: `See the full forecast on ${paper}. The link is in the description.`, mark: "full forecast", photo: "sky clouds", photo2: "sky" },
      ],
      description: `${weatherDay()}: the forecast for ${list}, from the National Weather Service. What is the weather like where you are?`,
    },
  };
}
