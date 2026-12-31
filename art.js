'use strict';
const lines={
 arrow:'M4 12h16m-6-6 6 6-6 6',prev:'M20 12H4m6-6-6 6 6 6',down:'m6 9 6 6 6-6',
 start:'m7 4 12 8-12 8Z',tick:'m4 13 5 5L20 6',x:'m6 6 12 12M18 6 6 18',
 menu:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
 card:'M3 9h15v11H3zM6 6h15v11M8 3h13M7 14h7',
 bookmark:'M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4z',
 book:'M12 6C8 3 4 4 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 calc:'M6 2h12q2 0 2 2v16q0 2-2 2H6q-2 0-2-2V4q0-2 2-2ZM8 6h8v3H8zM8 13h.2m3.7 0h.2m3.7 0h.2M8 17h.2m3.7 0h.2m3.7 0h.2',
 layers:'m2 7 10-5 10 5-10 5Zm0 5 10 5 10-5M2 17l10 5 10-5',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
 reload:'M3 11a9 9 0 1 1 2 7M3 5v6h6',
 flip:'M2 9a10 6 0 0 1 19 0m0-5v5h-5m6 6a10 6 0 0 1-19 0m0 5v-5h5',
 eye:'M2 12Q12-3 22 12 12 27 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
 signal:'M2 13h4l3-9 5 16 3-10 2 3h3',info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.3',
 shuffle:'M3 6h2c6 0 7 12 13 12h3l-3-3m3 3-3 3M3 18h2q2 0 4-3m6-7q1-2 3-2h3l-3-3m3 3-3 3',
 edit:'M4 17 16 5l3 3L7 20l-4 1Zm10-10 3 3M13 20h8',
 list:'M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1',
 upload:'M12 16V3m-6 6 6-6 6 6M4 15v5h16v-5',
 download:'M12 3v13m-6-6 6 6 6-6M4 15v5h16v-5',
 plus:'M4 12h16M12 4v16',chart:'M4 3v17h17M8 15l4-6 4 3 5-7',
 expand:'M15 4h5v5M9 20H4v-5M20 4l-7 7m-9 9 7-7',corner:'M6 18 18 6M6 6h12v12',
 sun:'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8Zm0-6v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4m11.4-11.4 1.4-1.4',
 moon:'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z',
 eyeOff:'M3 3l18 18M10.6 10.6a3 3 0 0 0 4.2 4.2M6.5 6.8C4.4 8.2 3 10.1 2 12c2.4 4.2 6 6.5 10 6.5 1.8 0 3.5-.5 5-1.4M9.9 5.3c.7-.2 1.4-.3 2.1-.3 4 0 7.6 2.3 10 6.5-.7 1.3-1.6 2.5-2.7 3.4',
};
function icon(k,n=18){
 return `<svg aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${lines[k]}"/></svg>`
}
// Exploded axonometric view of a differential capacitor.
function instrument(){
 const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
 const plate=(y,copper=false)=>`<g transform="translate(202 ${y})">
  <path d="M-116 0 0 48 116 0v9L0 57-116 9Z" fill="${copper?'#c7642e':'#286659'}"/>
  <path d="M0 48 116 0v9L0 57Z" fill="${copper?'#934126':'#19483e'}"/>
  <path d="M-116 0 0-48 116 0 0 48Z" fill="${copper?'url(#cu)':'url(#gr)'}"/>
  <path d="M-102 0 0-42 102 0 0 42Z" stroke="${copper?'#a04a22':'#377767'}" fill="none"/>
  <g transform="matrix(1 .414 -1 .414 0 -48)">
    <rect x="20" y="20" width="76" height="76" rx="4" fill="${copper?'#ffe0a2':'#c2dfcb'}" stroke-width="1.4"/>
    ${seq(7,i=>`<path d="M${26+i*10} 24v68" stroke="${copper?'#de8e42':'#88bca3'}" stroke-width="4"/>`)}
    ${[[11,11],[105,11],[11,105],[105,105]].map(([a,b])=>`<circle cx="${a}" cy="${b}" r="4" stroke-width="1.6" fill="#fdf6d8"/>`).join('')}
    ${seq(7,i=>`<path d="M${25+i*11} 99v10m-16 -12" stroke="${copper?'#984824':'#407866'}" stroke-width="1.7"/>`)}
  </g>
  ${seq(8,i=>`<path d="M${-94+i*11} ${10+i*4.55}v6" stroke="#ffd691" stroke-width="4"/>`)}
  </g>`
 return `<svg class="device" viewBox="0 0 410 266" aria-label="差动电容的三层极板分解示意图" role="img">
 <defs><linearGradient id="gr" x1="0" y1="0" x2=".9" y2="1"><stop stop-color="#c4e4cf"/><stop offset="1" stop-color="#78b8a0"/></linearGradient>
 <linearGradient id="cu" x2=".8" y2="1"><stop stop-color="#ffe3a1"/><stop offset="1" stop-color="#ef954c"/></linearGradient>
 <pattern id="grid" width="42" height="17.4" patternUnits="userSpaceOnUse"><path d="m0 0 42 17.4M0 17.4 42 0" fill="none" stroke="#629981" opacity=".22" stroke-width=".75"/></pattern>
 <radialGradient id="v"><stop offset=".5" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></radialGradient>
 <mask id="fade"><rect width="410" height="266" fill="url(#v)"/></mask></defs>
 <rect width="410" height="266" fill="url(#grid)" mask="url(#fade)"/>
 <path d="M81 205 202 255 333 202 212 152Z" fill="#28624e" opacity=".11"/>
 <g stroke="#225547" stroke-width="1.4" stroke-linejoin="round">
 ${plate(186)}${plate(127,true)}${plate(68)}
 <g stroke-dasharray="3 4" opacity=".72"><path d="M108 46v162M296 46v162M202 106v139M202 3v21"/></g>
 <path d="M133 50 90 30H54m68 90-49-21H37m254 88 47-20h34" fill="none" stroke-width="1"/>
 <g fill="#fff8df"><circle cx="133" cy="50" r="3"/><circle cx="122" cy="120" r="3"/><circle cx="291" cy="187" r="3"/></g>
 <path d="M329 78h16m-16 57h16m-8-56v55m-4-47 4-8 4 8m-8 39 4 8 4-8" fill="none" stroke-width="1.2"/>
 </g>
 <g font-size="15" font-family="Georgia,serif" font-style="italic" fill="#28594c"><text x="49" y="24">C₁</text><text x="354" y="162">C₂</text><text x="346" y="111">d − x</text><text x="32" y="93" fill="#ae5020">Δx</text></g>
 <g stroke="#96b9a4" fill="none"><path d="M57 174h12m-6-6v12M331 39h10m-5-5v10M115 222h8m-4-4v8"/></g>
 </svg>`
}
