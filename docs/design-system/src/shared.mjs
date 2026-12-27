import { readFileSync } from 'node:fs';
import { pathFor } from '../../mocks/catalog.mjs';
import { components, foundations, patterns } from './catalog.mjs';
export const read = file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
export const values = [...new Set([...read('tokens/tokens.css').matchAll(/(--[\w-]+)\s*:/g)].map(m=>m[1]))];
export const pairs = JSON.parse(read('tokens/contrast-pairs.json')).pairs;
export const title = id => id.charAt(0).toUpperCase()+id.slice(1).replaceAll('-',' ');
export const names = {foundations,components:components.map(c=>c.id),patterns};
export const link = (src, label) => {
  const [id,s] = src.split('.');
  return `<a href="../../mocks/${pathFor(id,s)}">${label||title(id)+' · '+(s||'default').replaceAll('-',' ')}</a>`;
};
export const escape = html => html.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export const section = (id,label,body,na='') => `<section class="ds-section" id="${id}"${na?' data-na="'+na+'"':''}><h2><a href="#${id}">${label}</a></h2>\n${body}\n</section>`;
export const table=(heads,rows)=>`<div class="ds-table-wrap" tabindex="0" role="region" aria-label="${heads[0]} details"><table class="ds-table"><thead><tr>${heads.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>\n${rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('\n')}\n</tbody></table></div>`;
export const pair = ({fg,bg,min,note,themes})=>`<div class="ds-pair"${themes?' data-only="'+themes[0]+'"':''}><b style="background:var(${bg});color:var(${fg})">Aa</b><span>${note}</span><span class="ds-pair__ratio" data-contrast="${fg}|${bg}" data-min="${min}"></span></div>`;
export const tokenTable = (list,foundation=false)=>table(['Token','Light','Dark',...(foundation?['Live value']:[])],list.map(n=>[`<code>${n}</code>`,...['light','dark'].map(theme=>`<span class="ds-swatch-cell" data-theme="${theme}">${/^--(color|palette|sample)-/.test(n)?`<i style="--swatch:var(${n})"></i>`:''}<span ${foundation?'data-value':'data-token'}="${n}"></span></span>`),...(foundation?[`<span data-token="${n}"></span>`]:[])]));
export const compare=(yes,no)=>`<div class="ds-dodont"><figure class="ds-do"><figcaption>${yes}</figcaption></figure><figure class="ds-dont"><figcaption>${no}.</figcaption></figure></div>`;
export const canvas=html=>`<div class="ds-example"><div class="ds-example__canvas"><div class="specimen">${html}</div></div></div>`;
export const both=render=>`<div class="ds-themes">${['light','dark'].map(theme=>`<div data-theme="${theme}"><div class="specimen">${render()}</div></div>`).join('')}</div>`;
export function shell(folder,id,lead,body){
 const prefix=folder?'../':'';
 const name=folder?title(id):'Tutti Mail';
 const nav=Object.entries(names).map(([k,ids])=>`<details open><summary>${title(k)} · ${ids.length}</summary><ul>
${ids.map(n=>`<li><a href="${prefix}${k}/${n}.html"${k===folder&&id===n?' aria-current="page"':''}>${title(n)}</a></li>`).join('\n')}
</ul></details>`).join('\n');
 const contents = [...body.matchAll(/<h2><a href="#([^"]+)">([^<]+)<\/a>/g)].map(([,ref,label])=>`<a href="#${ref}">${label}</a>`).join('');
 return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name} — ${folder?title(folder)+' · ':''}Tutti Mail design system</title>
<meta name="description" content="${lead}">
<link rel="icon" href="${prefix}../design/brand/favicon.svg">
<link rel="stylesheet" href="${prefix}tokens/tokens.css">
<link rel="stylesheet" href="${prefix}assets/components.css">
<link rel="stylesheet" href="${prefix}assets/ds.css">
</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>
<div class="ds-shell">
<nav class="ds-nav" aria-label="Design system">
<div class="ds-nav__brand"><a href="${prefix}index.html"><img alt="" src="${prefix}../design/brand/mark.svg" width="32" height="32">Tutti</a><button class="ds-theme-toggle" type="button" aria-pressed="false">Dark</button></div>
<label class="ds-find">Find a page<input type="search" placeholder="Search the guide" autocomplete="off"></label>
${nav}
</nav>
<main class="ds-main" id="main" tabindex="-1">
<header class="ds-header">
<div class="ds-kicker">${folder?'Tutti Mail / '+title(folder):'Design system'}</div>
<h1>${name}</h1>
<p class="ds-lead">${lead}</p>
${folder?'':`<div class="ds-meta"><a class="button button--primary" href="../mocks/index.html">Open mocks ↗</a><a class="button button--secondary" href="tokens/tokens.json" download>Download tokens</a></div>`}
<nav class="ds-jump" aria-label="On this page">${contents}</nav>
</header>
${body}
<footer class="ds-footer"><a href="#main">Back to top</a> · <a href="${prefix}../mocks/index.html">Mock gallery</a> · <a href="${prefix}tokens/tokens.css">Tokens</a> · <a href="${prefix}assets/components.css">Component CSS</a></footer>
</main></div>
<script src="${prefix}assets/ds.js"></script>
</body>
</html>
`;
}
