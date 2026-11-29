/** A single-file bootstrap reader: no build step, native BarcodeDetector, same QRS1 wire format. */
export function microReader() {
  const end = '</scr' + 'ipt>';
  return `<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>QR Stream Reader</title>
<style>body{margin:0;background:#000;color:#fff;font:16px system-ui,sans-serif;text-align:center}video{width:100%;max-height:70vh;object-fit:cover;background:#111}p{padding:0 12px}pre{white-space:pre-wrap;word-break:break-all;text-align:left;padding:12px}button,a{display:inline-block;font:inherit;padding:12px 20px;margin:8px;background:#000;color:#fff;border:1px solid #fff;text-decoration:none}</style>
<video id=v autoplay muted playsinline></video><p id=s>Point the camera at the QR stream</p><pre id=o hidden></pre><a id=a hidden>Save</a>
<script>
var f=new Map(),n=0,c=document.createElement("canvas"),x=c.getContext("2d"),v=document.getElementById("v"),s=document.getElementById("s"),o=document.getElementById("o"),a=document.getElementById("a"),d=new BarcodeDetector({formats:["qr_code"]});
function tick(){if(v.readyState<2)return;c.width=c.height=480;x.drawImage(v,0,0,480,480);d.detect(c).then(function(r){for(var k=0;k<r.length;k++){var p=r[k].rawValue.split(":");if(p[0]!="QRS1")continue;n=+p[3];f.set(+p[2],p.slice(4).join(":"));s.textContent=f.size+"/"+(n+1);if(f.has(0)&&f.size==n+1)done()}}).catch(function(){})}
async function done(){try{var m=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(f.get(0)),function(c){return c.charCodeAt(0)}))),b="";for(var i=1;i<=n;i++)b+=f.get(i);var u=Uint8Array.from(atob(b),function(c){return c.charCodeAt(0)});if(m.z)u=new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());var bl=new Blob([u],{type:m.t});a.href=URL.createObjectURL(bl);a.download=m.n;a.hidden=false;s.textContent=m.n;s.textContent+=" — done";if(m.t.indexOf("text/")==0){o.textContent=await bl.text();o.hidden=false}}catch(e){s.textContent="Error: "+e}}
navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"}}).then(function(st){v.srcObject=st;setInterval(tick,300)}).catch(function(e){s.textContent="Camera unavailable: "+e});
${end}`;
}
