import { title,shell,section,table,compare,link,tokenTable,pair,canvas,both,pairs,escape } from './shared.mjs';
import { example, passive, sized } from './specimens.mjs';
const role = {
  button:'Button · native button with aria-pressed for toggles',menu:'Menu Button · aria-haspopup and aria-expanded on the trigger',combobox:'Combobox · aria-controls and aria-activedescendant on the input',
  dialog:'Modal Dialog · name the dialog, set aria-modal and make the page inert',drawer:'Modal Dialog · a labelled panel with a close control',popover:'Disclosure · aria-expanded on the anchor',tabs:'Tabs · tablist, tab and associated tabpanel with automatic activation',
  switch:'Switch · role switch with aria-checked',toast:'Status · polite updates and persistent alerts for failures',alert:'Alert · reserve assertive announcements for new failures',
  table:'Table · caption, scoped headers and aria-sort on the sorted column',tooltip:'Tooltip · aria-describedby on the trigger', 'command-palette':'Dialog with a combobox for commands',
  'radio-group':'Radio Group · native inputs with a shared name and legend', checkbox:'Checkbox · group related inputs in a fieldset',link:'Link · a native anchor with a destination', 'progress-bar':'Progressbar · omit the value when the total is unknown'
};
const additions = ['breadcrumb','pagination','divider','tooltip','spinner','container','table'];
export function component(c) {
  const {id,source,variants,extra,parts,purpose,keys,avoid,layout}=c;
  const demo=(v=variants[0],s='default',size='md')=>example(id,v,s,size);
  const states=[...new Set([...(passive.has(id)?['default']:['default','hover','focus','active','disabled']),...extra])];
  const tokenList=['color-fg-default','color-bg-surface','color-border-strong','color-focus-ring','space-3','radius-md',...(/button|switch|tab|chip/.test(id)?['color-accent','color-fg-on-accent','control-height-md']:/toast|alert|error|inline/.test(id)?['color-danger-fg','color-danger-bg','color-bg-inverse']:['color-fg-muted','color-bg-raised','font-size-md'])].map(n=>'--'+n);
  const contrast = pairs.filter(p=>p.bg==='--color-bg-surface'&&['--color-fg-default','--color-focus-ring'].includes(p.fg)||p.bg==='--color-accent'&&p.fg==='--color-fg-on-accent'&&tokenList.includes(p.fg)||p.bg==='--color-danger-bg'&&tokenList.includes(p.fg));
  const small=passive.has(id);
  const sample=demo();
  const matrix=`<div class="ds-matrix" role="region" tabindex="0" aria-label="State comparison"><table><thead><tr><th scope="col">Variant</th>${states.map(s=>`<th scope="col">${title(s)}</th>`).join('')}</tr></thead><tbody>${variants.map(v=>`<tr><th scope="row">${v}</th>${states.map(s=>`<td><div class="specimen" data-example="${s}">${demo(v,s)}</div></td>`).join('')}</tr>`).join('\n')}</tbody></table></div>`;
  return shell('components',id,purpose,[
    section('overview','Overview',canvas(sample)+`<p>In ${link(source)}, start with the ${parts[0].toLowerCase()}. ${purpose}</p>`),
    section('anatomy','Anatomy',`<div class="ds-anatomy"><figure class="ds-anatomy__figure"><div class="specimen">${demo()}</div></figure><ol class="ds-anatomy__list">${parts.map((p,i)=>`<li><div><b>${p}</b><small>${['Identifies the task or object.','Carries the main information.','Adds context or a next step.'][i]}</small></div></li>`).join('')}</ol></div>`),
    section('variants','Variants',`<div class="examples">${variants.map(v=>`<figure><figcaption>${v}</figcaption>${canvas(demo(v))}</figure>`).join('')}</div>`),
    section('sizes','Sizes',sized.includes(id)?`<div class="examples">${(id==='empty-state'?['compact','full']:['table','chip','tabs','button-group'].includes(id)?['sm','md']:['sm','md','lg']).map(z=>`<figure><figcaption>${title(z)}</figcaption>${canvas(demo(variants[0],'default',z))}</figure>`).join('')}</div>`:'<p>One intrinsic size. '+layout+'</p>',sized.includes(id)?'':'One size follows its container.'),
    section('states','States',matrix+'<h3>Both themes</h3>'+both(()=>demo())),
    section('responsive','Responsive behaviour',`<p>${layout}</p>`+table(['Width','Placement'],[['Under 768 px',layout],['768–1199 px','Use the available panel beside the rail. Keep the '+parts[0].toLowerCase()+' visible.'],['1200 px and above','Retain the same order beside the reading pane. At 1600 px give additional space to the message list.']])),
    section('theming','Theming',`<p>The ${parts[0].toLowerCase()} uses the surrounding surface. Use the foreground and border roles below to preserve its boundaries as the canvas changes. Test nested theme overrides in the two samples above.</p>`),
    section('accessibility','Accessibility',`<h3>Role and pattern</h3><p>${role[id]||'Native HTML for '+title(id).toLowerCase()+'. Retain the semantics of the example below.'}</p><h3>Keyboard</h3>${table(['Interaction','Behaviour'],[[small?'Read':title(id),keys]])}<h3>Focus</h3><p>${small?'Keep the reading order intact.':keys+' Leave a two-pixel gap for the shared focus outline.'}</p><h3>Labelling</h3><p>Use the visible ${parts[0].toLowerCase()} as context. Give each icon action its own name.</p><h3>Contrast</h3>${contrast.map(pair).join('')}<h3>Motion</h3><p>Keep the final state visible when reduced motion removes transitions.</p><h3>Touch</h3><p>Allow 44 px for primary controls and a minimum of 24 px for adjacent targets. ${layout}</p>`),
    section('content','Content',`<p>${purpose} Use sentence case. Keep the ${parts[1].toLowerCase()} specific to the current mailbox or account.</p>`),
    section('do-dont','Do and don’t',compare(purpose,avoid)+compare(layout,'Clip the '+parts.at(-1).toLowerCase()+' at the phone edge')),
    section('tokens','Tokens',tokenTable(tokenList)),
    section('code','Code',`<p>Load <a href="../tokens/tokens.css">tokens.css</a> before <a href="../assets/components.css">components.css</a>. The examples isolate presentation. Wire the behaviour described above in the consuming view.</p><pre tabindex="0"><code>${escape(sample.replaceAll(' data-state="default"','').replaceAll('><','>\n<'))}</code></pre>`),
    section('sources','Sources',`<p>${link(source)} · ${additions.includes(id)?'Companion control for this workflow. The reference shows its context.':'Source for the layout and copy.'} See the <a href="../README.md">drift log</a> for shared corrections.</p>`)
  ].join('\n'));
}
