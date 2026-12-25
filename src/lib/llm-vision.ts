/** One photo and a prompt in, JSON out. Groq first, then Gemini, then OpenAI. The photo is sent for reading and never stored or logged. */
export async function visionJson<T>(prompt: string, dataUrl: string, maxTokens = 700): Promise<{ data: T; by: string }> {
  const errors: string[] = [], b64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const chat = async (url: string, key: string, model: string, by: string) => {
    const r = await fetch(url, {
      method: "POST", signal: AbortSignal.timeout(20000), headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, ...(by === "openai" ? { max_completion_tokens: maxTokens } : { max_tokens: maxTokens, temperature: 0.1 }), response_format: { type: "json_object" }, messages: [{ role: "user", content: [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: dataUrl } }] }] }),
    });
    if (!r.ok) throw new Error(`${by} ${r.status} ${(await r.text().catch(() => "")).slice(0, 120)}`);
    return { data: JSON.parse((await r.json())?.choices?.[0]?.message?.content || "") as T, by };
  };
  const { GROQ_API_KEY: gq, GEMINI_API_KEY: gm, OPENAI_API_KEY: oa } = process.env;
  if (gq) try { return await chat("https://api.groq.com/openai/v1/chat/completions", gq, process.env.VISION_MODEL || "meta-llama/llama-4-scout-17b-16e-instruct", "groq"); } catch (e) { errors.push(String(e)); }
  if (gm) try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.VISION_GEMINI_MODEL || "gemini-2.5-flash"}:generateContent?key=${gm}`, {
      method: "POST", signal: AbortSignal.timeout(20000), headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: "image/jpeg", data: b64 } }] }], generationConfig: { temperature: 0.1, maxOutputTokens: maxTokens + 1500, responseMimeType: "application/json" } }),
    });
    if (!r.ok) throw new Error(`gemini ${r.status}`);
    return { data: JSON.parse((await r.json())?.candidates?.[0]?.content?.parts?.[0]?.text || "") as T, by: "gemini" };
  } catch (e) { errors.push(String(e)); }
  if (oa) try { return await chat("https://api.openai.com/v1/chat/completions", oa, process.env.VISION_OPENAI_MODEL || "gpt-4o-mini", "openai"); } catch (e) { errors.push(String(e)); }
  throw new Error(errors.join("; ") || "no vision key");
}
