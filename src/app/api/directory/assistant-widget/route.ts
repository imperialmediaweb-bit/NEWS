import { NextRequest } from "next/server";
import { getSiteByDomain } from "@/config/sites";
import { mockupOf } from "@/config/design-cfg";

/**
 * One line on the owner's website loads this: a round chat button in the corner that opens
 * the business's AI Assistant (our /embed/assistant page in a frame).
 *   <script src="https://{paper}/api/directory/assistant-widget?b={slug}" async></script>
 */
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const host = (req.headers.get("host") || "").split(":")[0].replace(/^www\./, "");
  const site = getSiteByDomain(host);
  const slug = (req.nextUrl.searchParams.get("b") || "").replace(/[^a-z0-9-]/gi, "").slice(0, 200);
  if (!site || !slug) return new Response("/* unknown */", { headers: { "Content-Type": "application/javascript" } });
  const acc = mockupOf(site.slug)?.acc || "#b91c1c";
  const src = `https://${site.domain}/embed/assistant/${slug}`;
  const js = `(function(){if(window.__xsAsst)return;window.__xsAsst=1;
var b=document.createElement('button');b.setAttribute('aria-label','Chat with us');b.innerHTML='<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
b.style.cssText='position:fixed;right:20px;bottom:20px;width:62px;height:62px;border-radius:50%;border:0;background:${acc};box-shadow:0 8px 24px rgba(0,0,0,.25);cursor:pointer;z-index:2147483000;display:grid;place-items:center';
var w=document.createElement('div');w.style.cssText='position:fixed;right:20px;bottom:94px;width:min(380px,calc(100vw - 40px));height:min(600px,calc(100vh - 120px));border-radius:16px;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,.3);z-index:2147483000;display:none;background:#fff';
var f;b.onclick=function(){if(!f){f=document.createElement('iframe');f.src='${src}';f.title='Chat';f.style.cssText='width:100%;height:100%;border:0';f.allow='clipboard-write';w.appendChild(f);}w.style.display=w.style.display==='none'?'block':'none';};
function add(){document.body.appendChild(w);document.body.appendChild(b);}if(document.body)add();else document.addEventListener('DOMContentLoaded',add);})();`;
  return new Response(js, { headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "public, max-age=3600", "Access-Control-Allow-Origin": "*" } });
}
