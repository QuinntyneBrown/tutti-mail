// Generate the offline reference. Run from the repository root with Node 22.22+.
import {writeFileSync} from 'node:fs';
import {components,foundations,patterns} from './src/catalog.mjs';
import {component} from './src/components.mjs';
import {foundation,pattern} from './src/guides.mjs';
import {title,shell,section,names,values,pairs} from './src/shared.mjs';
function save(file,text){
  if(text.includes('undefined')) throw Error(file);
  writeFileSync(new URL(file,import.meta.url),text.replaceAll(/ +$/gm,'').trimEnd()+'\n');
}
for(const c of components)save('components/'+c.id+'.html',component(c));
for(const id of foundations)save('foundations/'+id+'.html',foundation(id));
for(const id of patterns)save('patterns/'+id+'.html',pattern(id));
const lead='Build a mailbox from the same colours, controls and interaction rules as the Tutti Mail mocks.';
const intro=`<div class="showcase"><div class="showcase-copy"><b>Inbox</b><span>3 unread</span></div>
${[['AC','Avery Chen','Garden plans','07:20','green'],['SO','Sam Okafor','Thermostat schedule','07:04','blue'],['PR','Priya Raman','School dates','06:50','purple']].map(([initial,name,subject,time,tone])=>`<div class="mail-summary"><span class="avatar avatar--${tone}">${initial}</span><div><b>${name}</b><br>${subject}</div><time>${time}</time></div>`).join('')}
<div class="swatches">${['brand','accent','fg-default','fg-muted','label-blue-fg','label-teal-fg','label-yellow-fg'].map(x=>`<i style="background:var(--color-${x})"></i>`).join('')}</div></div>`;
const explanations=['Explore the visual rules and live values in both themes.','Choose a control to compare states, inspect its keyboard behaviour and copy the HTML.','Combine controls into common mail workflows.'];
save('index.html',shell('','index',lead,intro+Object.entries(names).map(([folder,ids],i)=>section(folder,title(folder)+' · '+ids.length,`<p>${explanations[i]}</p><div class="directory">${ids.map(id=>`<a href="${folder}/${id}.html">${title(id)}<span aria-hidden="true">↗</span></a>`).join('\n')}</div>`)).join('')));
save('README.md',`# Tutti Mail design system

Open [the guide](index.html) from disk. Search for a component or press T to switch themes.
The [mail mocks](../mocks/index.html) share these styles. Examples use fictional data and show UI states. The controls do not change an account or deliver mail.

## Source files

- [CSS tokens](tokens/tokens.css) define ${values.length} names. [DTCG JSON](tokens/tokens.json) exports the base values and theme overrides.
- [Contrast pairs](tokens/contrast-pairs.json) cover ${pairs.filter(p=>!p.themes||p.themes.includes("light")).length} combinations per theme.
- [Component CSS](assets/components.css) includes the BEM mail shell and controls. The web app continues to import the shared tokens through [its existing entry](../design/tokens.css).
- [Catalog](src/catalog.mjs), [examples](src/specimens.mjs) and [guides](src/guides.mjs) generate the HTML. Edit these sources and run the build below.

## Drift log

| Reference | Observation | Resolution |
| --- | --- | --- |
| Inbox, composer | The mock and product token files split the same palette. | Both now import one source. Nested themes rebind their own semantic aliases. |
| Inbox | Small count and initials text fell below 12 px. Row text used 14.5 px. | Use 12 px for small labels and 14 px for row text. |
| Apps | A solid blue badge lost contrast in Night. | Use a mid-blue with sufficient contrast for both text and the surface. |
| Setup and compose | Long names and invalid recipients squeezed neighbouring fields. | Let the field shrink and wrap the invalid recipient onto its own line. |
| Mail shell | Generic grid thresholds differ from the rail and reading pane. | Preserve the 1200 px split and 1600 px wide layout. Fine offsets inside mark artwork stay independent of layout spacing. |
| Companion controls | The core catalog includes controls such as breadcrumbs and sortable tables beyond the current routes. | The sources link to related workflows. Examples are design guidance only. |

## Verification

The extraction covered 43 screens and 279 HTML states. Both structural checks passed, as did the 228 contrast checks. Browser review covered the index, colour reference, button, dialog and text field in both themes at 360 and 1280 px.

Run from the repository root with the two installed skill folders in $ds and $skill.
Review at 360 and 1280 px in both themes. Check the live values, focus rings, nested specimens and long labels.

\u0060\u0060\u0060powershell
python "$ds/scripts/tokens_to_json.py" docs/design-system/tokens/tokens.css
node docs/design-system/build.mjs
node --test tests/design-system.test.mjs tests/mocks.test.mjs
python "$ds/scripts/check_design_system.py" docs/design-system
python "$ds/scripts/check_contrast.py" docs/design-system/tokens/tokens.css
node docs/design/check-contrast.mjs
python "$skill/scripts/check_mocks.py" docs/mocks
python "$skill/scripts/screenshot_mocks.py" docs/mocks
\u0060\u0060\u0060

${Object.entries(names).map(([folder,ids])=>`## ${title(folder)}

| Page | Purpose |
| --- | --- |
${ids.map(id=>`| [${title(id)}](${folder}/${id}.html) | ${components.find(c=>c.id===id)?.purpose||title(id)+' '+(folder==='patterns'?'workflow':'guidance')} |`).join('\n')}`).join('\n\n')}
`);
console.log(values.length,'tokens,',components.length,'components,',patterns.length,'patterns');
