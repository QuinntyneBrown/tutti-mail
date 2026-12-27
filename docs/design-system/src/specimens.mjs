import { I, viaMark, kbd } from '../../mocks/templates/ui.mjs';
let serial = 0;
export const passive = new Set(['divider','container','description-list','avatar','badge','timeline','inline-message','progress-bar','spinner','skeleton','shortcut']);
export const sized = ['button','text-field','select','avatar','dialog','spinner','tabs','button-group','table','chip','empty-state'];
export function example(id, v, s='default', size='md') {
  const uid='demo-'+ ++serial;
  const is = (...args) => args.includes(s);
  const variant = v.toLowerCase().replaceAll(' ','-');
  const busy = is('busy','loading','saving','submitting','uploading');
  const disabled = is('disabled') || busy;
  const active = is('pressed','selected','checked','current','on');
  const invalid = is('invalid','failed','error');
  const open = is('expanded','open','visible','focused');
  const attr = `data-state="${s}"${disabled?' disabled':''}${busy?' aria-busy="true"':''}`;
  const validation = `${invalid?' aria-invalid="true"':''}${is('required')?' required':''}${is('readonly')?' readonly':''}`;
  const icon = name=>I(name);
  const btn = (text,style='secondary',attrs='') => `<button type="button" class="button button--${style} control--${size}" ${attr} ${attrs}>${text}</button>`;
  const a = (text,target='inbox') => `<a class="link" data-state="${s}" ${disabled?'role="link" aria-disabled="true"':`href="../../mocks/pages/${target}/default.html"`}>${text}</a>`;
  const portrait = `<span class="avatar avatar--blue avatar--${size}" aria-hidden="true">SO</span>`;
  const pick = (label,type='checkbox',checked=active,extra='') => `<label class="cluster"><input type="${type}" ${attr} ${checked?'checked':''} ${validation} ${extra}>${label}</label>`;
  const field = (label,value='',type='text',attrs='')=>`<label class="field">${label}${is('required')?' (required)':''}<input class="control control--${size}" type="${type}" value="${value}" ${attr} ${validation} ${attrs}></label>`;
  const state = invalid?'<span class="inline-error">Check the address and try again.</span>':busy?'<span role="status">Saving…</span>':'';
  const stack = (...items)=>`<div class="stack stack--sm">${items.join('')}</div>`;
  const flex = (...items)=>`<div class="cluster">${items.join('')}</div>`;
  const choices = ['Inbox','Starred','Sent'];
  const labels = ['Mail','Devices'];
  const message='Thermostat schedule';
  const sw = `<button class="switch" type="button" role="switch" aria-label="Desktop alerts" aria-checked="${active}" ${attr}><span></span></button>`;
  const search = `<div class="search">${icon('search')}<input class="search__input" ${attr} type="search" aria-label="Search mail" value="${v==='Filter'?'from:sam':'Sam'}"></div>`;
  const options = `<ul id="${uid}" role="listbox" aria-label="Suggestions"><li role="option" aria-selected="true">${id==='command-palette'?'Write a message':'Sam Okafor'}</li><li role="option" aria-selected="false">${id==='command-palette'?'Open Inbox':'Search for Sam'}</li></ul>`;
  const hint=busy?'Looking up…':is('no results')?'No matches. Try another name.':'';
  const file = (name)=>`<div class="file">${icon('paperclip')}<div class="file__text"><b>${name}</b><small>${invalid?'Upload failed':busy?'Uploading…':'124 KB'}</small></div>${btn(invalid?'Retry':'Open','ghost')}</div>`;
  const panel = (title, ...body) => `<div class="card" data-state="${s}"><strong>${title}</strong>${body.join('')}</div>`;
  const mark = `<span class="badge">3 unread</span>`;
  const menuItem = (text)=>`<button type="button" role="menuitem" class="suggest__item" ${attr}>${text}</button>`;
  const detail=(title,body)=>`<details ${open?'open':''}><summary data-state="${s}">${title}</summary>${body}</details>`;
  switch(id){
    case 'button': {
      const content = busy?'Sending…':({Danger:'Delete draft','Leading icon':icon('pencil')+' Write','Trailing icon':'Next '+icon('chevron-right'),'Icon only':icon('pencil'),Ghost:'Close',Link:'Learn more',Secondary:'Cancel'})[v] || 'Send';
      return btn(content,['Primary','Secondary','Ghost','Danger','Link'].includes(v)?variant:v==='Icon only'?'ghost':'primary',
        (v==='Icon only'?'aria-label="Write" ':'')+(v==='Block'?'data-block ':'')+(is('pressed')?'aria-pressed="true"':open?'aria-expanded="true"':''));
    }
    case 'button-group':return `<div class="cluster" role="group" aria-label="${v}">${(v==='Segmented'?['All','Unread']:['Archive','Label']).map((n,i)=>btn(n,'secondary',`aria-pressed="${i===+active}"`)).join('')}</div>`;
    case 'link':return v==='Inline'?'Read the '+a('settings guide','about')+'.':v==='External'?a('Help ↗ (opens in new tab)','about').replace('<a ','<a target="_blank" rel="noopener" '):a('Open Inbox →');
    case 'menu':return stack(btn('More','secondary',`aria-haspopup="menu" aria-expanded="${open}"`),`<div class="menu" role="menu" aria-label="Mail actions" ${!open&&s!=='default'&&!active?'hidden':''}>${menuItem(v==='Icons'?icon('archive')+'Archive':v==='Shortcuts'?'Archive '+kbd('E'):'Archive')}${v==='Sections'?'<hr>':''}${v==='Checkable'?menuItem('Starred').replace('role="menuitem"',`role="menuitemcheckbox" aria-checked="${active}"`):menuItem(v==='Danger'?'Delete forever':'Mark unread')}</div>`);
    case 'text-field': {
      const type=['Email','Password','Search','Number'].includes(v)?variant:'text';
      return stack(flex(v==='Prefix'?'@':v==='Icon'?icon('search'):'',field(({Text:'Name',Counter:'Display name',Prefix:'Username',Icon:'Find',Number:'Delay'})[v]||v,({Email:'sam@home.arpa',Text:'Sam',Number:'10'})[v]||'',type),v==='Password'?btn('Show','ghost','data-reveal'):'',v==='Counter'?'0 of 40':''),state);
    }
    case 'textarea':return stack(`<label class="field">Message<textarea class="control" rows="3" ${attr} ${validation} ${v==='Grow'?'data-grow':'maxlength="200"'}>Thank you.</textarea></label>`,v==='Counter'?'<output>10 of 200</output>':'',state);
    case 'select': return stack(`<label class="field">Time zone<select class="control control--${size}" ${attr} ${validation}>${v==='Placeholder'||invalid?'<option value="">Choose a zone</option>':''}<option>Toronto</option><option>London</option></select></label>`,invalid?'Choose a time zone.':'');
    case 'search':return stack(search,v==='Suggestions'||open?options:hint);
    case 'combobox':case 'command-palette': {
      const expanded=open||s==='default'||!!hint;
      const el=stack(v==='Multiple'?'<span class="chip">Avery</span>':'',field(id==='combobox'?'To':'Command','', 'text',`role="combobox" aria-autocomplete="list" aria-expanded="${expanded}" aria-controls="${uid}"`),hint,expanded&&!hint?options:options.replace('<ul ','<ul hidden '));
      return id==='combobox'?el:panel('Go to',el);
    }
    case 'checkbox':return `<fieldset class="stack stack--sm"><legend>Mail access</legend>${pick('Read mail','checkbox',active,is('indeterminate')?'data-mixed':'')}${v==='Group'?pick('Send mail'):v==='Description'?'Includes attachments.':''}${invalid?'Select a permission.':''}</fieldset>`;
    case 'radio-group':return `<fieldset><legend>Appearance</legend><div class="${v==='Vertical'?'stack':'cluster'}">${['Light','Dark'].map((n,i)=>pick(n,'radio',i===+active,`name="${uid}"`)).map(x=>v==='Cards'?`<div class="card">${x}</div>`:x).join('')}</div></fieldset>`;
    case 'switch':return v==='Label right'?flex(sw,'Desktop alerts'):flex(v==='Description'?stack('Desktop alerts','Only for new mail'):'Desktop alerts',sw);
    case 'file-upload':return stack(`<label class="upload upload--${variant}" data-state="${s}">${v==='Drop zone'?'Drop files or choose':'Attach files'}<input type="file" ${attr} aria-label="Attach files"></label>`,v==='File list'||busy||invalid?file('thermostat.pdf'):'');
    case 'form-field':case 'inline-message':return stack(field('Name','Sam','text',`aria-describedby="${uid}"`),`<small id="${uid}" class="${invalid||v==='Error'?'inline-error':''}">${invalid||v==='Error'?'Enter a display name.':v==='Success'?'Name saved.':v==='Counter'?'3 of 40':'Shown on outgoing mail.'}</small>`);
    case 'form-layout':return `<form novalidate class="stack">${v==='Error summary'||invalid?`<a class="inline-error" href="#${uid}">Enter your name.</a>`:''}<div class="${v==='Two columns'?'mail-grid':v==='Inline'?'cluster':'stack'}">${field('Name','','text',`id="${uid}"`)}${v==='Two columns'?field('Username'):''}</div>${flex(v==='Actions'?btn('Cancel','ghost'):'',btn(busy?'Saving…':'Save','primary').replace('type="button"','type="submit"'))}</form>`;
    case 'top-bar':return `<header class="topbar">${btn('☰','ghost',`aria-label="Mailboxes" aria-expanded="${open}"`)}${v==='Tabs'?example('tabs','Pill',s):v==='Actions'?btn('Write','primary'):search}${v==='Compact'?'':portrait}</header>`;
    case 'sidebar':return `<nav aria-label="Mailboxes" class="stack stack--sm">${v==='Grouped'?'<b>Mailboxes</b>':''}${choices.map((x,i)=>`<a class="nav__item ${i===+active?'nav__item--current':''}" href="../../mocks/pages/${x.toLowerCase()}/default.html" ${i===+active?'aria-current="page"':''} aria-label="${x}">${v==='Icons'?icon(['inbox','star','send'][i]):x}${v==='Badges'&&!i?mark:''}</a>`).join('')}${v==='Collapsible'?detail('Labels','Garden'):''}</nav>`;
    case 'tabs':return `<div class="tabs tabs--${variant}" role="tablist" aria-label="Preferences">${(v==='Scrollable'?[...labels,'People','Alerts']:labels).map((n,i)=>`<button type="button" class="tabs__tab control--${size}" role="tab" ${attr} aria-selected="${i===+active}" tabindex="${i===+active?0:-1}">${n}${v==='Counts'&&!i?' (3)':''}</button>`).join('')}</div>`;
    case 'breadcrumb':return `<nav class="cluster" aria-label="Breadcrumb">${a('Home')} / ${v==='Collapsed'?btn('…','ghost','aria-label="More levels"'):a('Settings','profile')} / <span aria-current="page">Mail</span></nav>`;
    case 'pagination':return `<nav class="cluster" aria-label="Pagination">${btn('Previous','ghost')}${v==='Numbers'?`<span aria-current="page">${active?2:1}</span>`:v==='Page size'?'<select aria-label="Page size"><option>25 rows</option><option>50 rows</option></select>':'1–25'}${btn('Next','ghost')}</nav>`;
    case 'stepper':return `<ol class="steps ${v==='Horizontal'?'cluster':''}"><li>Connect</li><li aria-current="step">${invalid?'Retry':is('complete')?'Done':'Verify'}${v==='Description'?'<small> Compare fingerprints.</small>':''}</li></ol>`;
    case 'skip-link':return `<a class="skip-link" data-state="${s}" href="#main">Skip to content</a>`;
    case 'card':return panel(v==='Media'?portrait:'Your account',v==='Interactive'?a('Open profile','profile'):'Sam Okafor',v==='Header and footer'?btn('Edit'):v==='Selected'||active?mark:'');
    case 'accordion':return stack(detail((v==='Icon'?icon('paperclip'):'')+message,'Weekends are perfect.'),v==='Multiple'?detail('Earlier message','Could we try 19°?'):'');
    case 'dialog':case 'drawer':case 'popover': {
      const danger=v==='Destructive';
      const box=`<div class="dialog dialog--${size} panel--${variant}" role="dialog" aria-label="Mail settings"><strong>${danger?'Revoke access?':id==='drawer'?'Mailboxes':'Mail settings'}</strong>${v==='Form'?field('Account','Sam'):v==='Scrollable'?choices.map(n=>a(n,n.toLowerCase())).join(''):danger?'This app will stop receiving mail.':'Sam Okafor'}${state}<div class="cluster">${btn('Cancel','ghost','data-close-panel')}${v==='Title'?'':btn(danger?'Revoke':'Save',danger?'danger':'primary')}</div></div>`;
      return id==='popover'?stack(btn('Account','secondary',`aria-haspopup="dialog" aria-expanded="${open||s==='default'}"`),open||s==='default'?box:''):box;
    }
    case 'tooltip':return flex(btn('Archive','secondary',`aria-describedby="${uid}"`),`<span role="tooltip" id="${uid}" class="hint">Archive${v==='Shortcut'?' '+kbd('E'):''}</span>`);
    case 'divider':return v==='Vertical'?flex('Inbox','<span class="separator" role="separator" aria-orientation="vertical"></span>','Archive'):stack(v==='Label'?'Earlier':'','<hr>');
    case 'container': return `<div class="${({Grid:'mail-grid',Cluster:'cluster',Container:'container',Stack:'stack'})[v]}">${choices.map(x=>`<span class="tag tag--blue">${x}</span>`).join('')}</div>`;
    case 'table':return `<div class="table-wrap" tabindex="0" role="region" aria-label="Accounts"><table class="mail-table mail-table--${variant} control--${size}"><caption>People</caption><thead><tr><th scope="col" ${v==='Sortable'?'aria-sort="ascending"':''}>${v==='Sortable'?btn('Name ↑','ghost'):'Name'}</th><th scope="col">Access</th></tr></thead><tbody><tr data-state="${s}">${busy||invalid||is('empty')?`<td colspan="2">${busy?example('skeleton','Text'):invalid?'Could not load people.':'No accounts.'}</td>`:`<td>${v==='Selectable'?pick('Sam'):v==='Expandable'?detail('Sam','sam@home.arpa'):'Sam'}</td><td>${v==='Actions'?btn('Edit','ghost'):'Member'}</td>`}</tr></tbody></table></div>`;
    case 'list':return `<ul class="stack stack--sm list--${variant}">${['Sam','Avery'].map((n,i)=>`<li data-state="${i?'default':s}">${v==='Avatar'?portrait+' ':''}${v==='Interactive'?a(n,'conversation'):n}${v==='Two lines'?'<br>'+message:''}</li>`).join('')}</ul>`;
    case 'description-list':return `<dl class="${v==='Horizontal'?'cluster':'stack'}"><dt>Server</dt><dd>M5</dd><dt>Host</dt><dd>home.arpa</dd></dl>`;
    case 'avatar':return v==='Image'?'<img class="avatar avatar--sm" src="../../design/brand/mark.svg" alt="Tutti">':v==='Icon'?icon('user'):flex(portrait,v==='Group'?portrait+' +2':v==='Status'?'● Online':'');
    case 'badge':return `<span class="badge badge--${variant}">${({Count:'3 unread',Solid:'New',Neutral:'Member',Success:'Active',Danger:'Revoked',Info:'Read only',Warning:'Expiring'})[v]}</span>`;
    case 'chip':return v==='Static'?'<span class="tag tag--green">Garden</span>':`<button type="button" class="chip control--${size} ${active?'chip--on':''}" ${attr} ${v==='Removable'?'aria-label="Remove Sam"':`aria-pressed="${active}"`}>${v==='Removable'?'Sam ×':'Unread'}</button>`;
    case 'code-block':return v==='Inline'?'<code>home.arpa</code>':stack('<pre><code>home.arpa</code></pre>',v==='Copy'?btn(s==='copied'?'Copied':'Copy','secondary','data-copy-host'):'');
    case 'timeline':return `<ol class="stack"><li><time datetime="07:20">07:20</time> Backup complete ${v==='Unread'&&!is('read')?'· New':''}</li><li><time datetime="07:10">07:10</time> Connected</li></ol>`;
    case 'toast':case 'alert': {
      const tone=['Success','Warning','Danger'].includes(v)?variant:'info';
      const toast=id==='toast';
      const card=`<div class="${id==='alert'?'banner banner':'toast toast'}--${tone}" data-state="${s}"><span role="${tone==='danger'?'alert':'status'}">${({info:'Mail archived.',success:'Draft saved.',warning:'Working offline.',danger:'Send failed.'})[tone]}</span>${v==='Action'?btn(toast?'Undo':'Retry','ghost'):''}${toast||v==='Dismissible'?btn('×','ghost','aria-label="Dismiss" data-dismiss'):''}</div>`;
      return v==='Stacked'?stack(card,card.replace('Mail archived.','Draft saved.')):card;
    }
    case 'progress-bar':return `<label class="stack stack--sm">${v==='Danger'?'Transfer failed':v==='Success'?'Attached':v==='Label'?'Uploading 42%':'Attachment'}<progress max="100" ${v==='Indeterminate'?'':`value="${v==='Success'?100:42}"`}></progress></label>`;
    case 'spinner':return `<span class="cluster" role="status"><span class="spinner spinner--${size}"></span><span class="${v==='Inline'?'':'sr-only'}">Loading mail</span></span>`;
    case 'skeleton':return `<div class="stack stack--sm" aria-busy="true"><span class="skeleton skeleton--${variant}" aria-hidden="true"></span>${v==='Row'?'<span class="skeleton skeleton--text" aria-hidden="true"></span>':''}</div>`;
    case 'empty-state':case 'error-page':return panel(({404:'Page not found',403:'Owner access needed',500:'Mail unavailable',Offline:'Offline',Maintenance:'Server maintenance','First run':'Your inbox is ready','No results':'No matches',Permission:'Access needed',Error:'Mail unavailable'})[v],({500:'Try again. Reference TM-DEMO.',404:'This address has changed.',403:'Ask the owner for help.',Offline:'Check your home connection.',Maintenance:'Try again in a few minutes.','First run':'Write to someone at home.','No results':'Try a different sender.',Permission:'Ask the owner for access.',Error:'Check your connection.'})[v],a(v==='No results'?'Clear filters':'Open Inbox'));
    case 'conversation-row':return `<div class="mail-summary" data-state="${s}">${portrait}<div>${v==='Unread'?'<b>Sam Okafor</b>':'Sam Okafor'}<br>${a(message,'conversation')}${v==='Compact'?'':'<br>Thank you for the filter.'}</div><time>07:20</time>${v==='Starred'?'★':''}</div>`;
    case 'message':return v==='Collapsed'&&!open?detail('Sam · 07:20','Weekends are perfect.'):stack(flex(portrait,'Sam · 07:20',v==='Automated'?viaMark('Tutti jobs'):''),'Weekends are perfect.');
    case 'composer':return `<div class="composer"><div class="composer__head">${v==='New'?'New message':v}</div>${v==='Minimised'?'':stack(field('To','sam@home.arpa'),field('Subject',(v==='Forward'?'Fwd. ':v==='Reply'?'Re. ':'')+message),'<textarea class="control" rows="2" aria-label="Message">Thank you.</textarea>',state,btn('Send','primary'))}</div>`;
    case 'attachment':return file(({Document:'thermostat.pdf',Image:'filter.jpg',Spreadsheet:'energy.csv'})[v]);
    case 'setting':return `<div class="setting"><div class="setting__text"><b>${v==='Switch'?'Desktop alerts':'Preferences'}</b><small>${is('changed')?'Saved':'On this device'}</small></div>${v==='Switch'?sw:v==='Select'?example('select','Native',s):btn('Edit')}</div>`;
    case 'shortcut':return flex(v==='Chord'?'Commands':v==='Single'?'Archive':'Inbox',...(v==='Chord'?['Ctrl','K']:v==='Single'?['E']:['G','I']).map(kbd));
    default:throw Error(id);
  }
}
