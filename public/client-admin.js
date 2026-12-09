(()=>{var g={reply:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 18v-2a4 4 0 0 0-4-4H4"/><path d="m9 17-5-5 5-5"/></svg>',share:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>',user:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',mail:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>',send:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>',edit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>'};function p(d){return String(d??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;")}var T="Thanks. Your comment will appear once a moderator approves it.",E=document.currentScript,I=E?new URL(E.src).origin:window.location.origin;function L(d){let e=parseInt(d.replace("#",""),16);return[e>>16&255,e>>8&255,e&255]}function x(d,e,t){return"#"+[d,e,t].map(n=>Math.round(Math.max(0,Math.min(255,n))).toString(16).padStart(2,"0")).join("")}function H(d,e,t){d/=255,e/=255,t/=255;let n=Math.max(d,e,t),s=Math.min(d,e,t),i,a,o=(n+s)/2;if(n===s)i=a=0;else{let r=n-s;switch(a=o>.5?r/(2-n-s):r/(n+s),n){case d:i=((e-t)/r+(e<t?6:0))/6;break;case e:i=((t-d)/r+2)/6;break;default:i=((d-e)/r+4)/6}}return[i*360,a,o]}function _(d,e,t){d/=360;let n=(a,o,r)=>(r<0&&(r+=1),r>1&&(r-=1),r<1/6?a+(o-a)*6*r:r<1/2?o:r<2/3?a+(o-a)*(2/3-r)*6:a);if(e===0){let a=Math.round(t*255);return[a,a,a]}let s=t<.5?t*(1+e):t+e-t*e,i=2*t-s;return[n(i,s,d+1/3),n(i,s,d),n(i,s,d-1/3)].map(a=>Math.round(a*255))}function A(d,e){if(!d)return null;if(d=d.trim(),d.startsWith("var(")||d.startsWith("--")){let i=d.startsWith("var(")?d.slice(4,-1).split(",")[0].trim():d,a=document.createElement("span");a.style.cssText="position:fixed;left:-9999px;top:-9999px;color:var("+i+")",e.appendChild(a);let o=getComputedStyle(a).color;return e.removeChild(a),o?A(o,e):null}if(/^#[0-9a-fA-F]{6}$/.test(d))return d;if(/^#[0-9a-fA-F]{3}$/.test(d)){let[,i,a,o]=d.match(/^#(.)(.)(.)$/);return`#${i}${i}${a}${a}${o}${o}`}let t=d.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);if(t)return x(+t[1],+t[2],+t[3]);let n=d.match(/^hsla?\(\s*([\d.]+)[,\s]+([\d.]+)%[,\s]+([\d.]+)%/i);if(n){let[i,a,o]=_(+n[1],+n[2]/100,+n[3]/100);return x(i,a,o)}let s=d.match(/^oklch\(\s*([\d.]+%?)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);if(s){let i=parseFloat(s[1]);s[1].includes("%")&&(i/=100);let a=parseFloat(s[2]),o=parseFloat(s[3])*Math.PI/180,r=a*Math.cos(o),c=a*Math.sin(o),l=i+.3963377774*r+.2158037573*c,m=i-.1055613458*r-.0638541728*c,u=i-.0894841775*r-1.291485548*c,y=l**3,h=m**3,f=u**3,$=4.0767416621*y-3.3077115913*h+.2309699292*f,k=-1.2684380046*y+2.6097574011*h-.3413193965*f,b=-.0041960863*y-.7034186147*h+1.707614701*f,w=C=>C<=.0031308?12.92*C:1.055*C**(1/2.4)-.055;return x(Math.round(Math.max(0,Math.min(1,w($)))*255),Math.round(Math.max(0,Math.min(1,w(k)))*255),Math.round(Math.max(0,Math.min(1,w(b)))*255))}return null}function j(d){let[e,t,n]=L(d),[s,i]=H(e,t,n),a={50:.96,100:.93,200:.86,300:.74,400:.6,500:.48,600:.38,700:.3,800:.22,900:.15},o={};for(let[r,c]of Object.entries(a)){let[l,m,u]=_(s,Math.min(i,.85),c);o[r]=x(l,m,u)}return o}var v=class{constructor(e={}){this.container=e.container||document.getElementById("discuss-comments"),this.container&&(this.container.__discussWidget=this,window.DiscussWidgetInstance=this,this.postUrl=e.postUrl||this.container.dataset.url||window.location.pathname,this.serverUrl=e.serverUrl||I,this.fetchUrl=e.fetchUrl||`${this.serverUrl}/api/comments?post_url=${encodeURIComponent(this.postUrl)}`,this.configUrl=e.configUrl||`${this.serverUrl}/api/comments/config`,this.config={},this.primaryColor=e.primaryColor||null,this.domainId=e.domainId||null,this.title=e.title??"Leave a comment",this.placeholder=e.placeholder??"Share your thoughts... (*markdown* supported)",this.darkSelector=e.darkSelector||null,this.icons={name:e.icons?.name!==void 0?e.icons.name:g.user,email:e.icons?.email!==void 0?e.icons.email:g.mail,submit:e.icons?.submit!==void 0?e.icons.submit:g.send},this.editTokens=new Map,this._rawContent=new Map,this.init=this.init.bind(this),this.render=this.render.bind(this),this.renderComment=this.renderComment.bind(this),this.renderForm=this.renderForm.bind(this),this.handleSubmit=this.handleSubmit.bind(this),this.primaryColor&&this.applyTheme(this.primaryColor),this.watchPrimaryColor(),this.ready=this.init())}applyTheme(e){let t=A(e,this.container);if(!t)return;let n=j(t),s=this.container;s.style.setProperty("--brand-50",n[50]),s.style.setProperty("--brand-100",n[100]),s.style.setProperty("--brand-200",n[200]),s.style.setProperty("--brand-300",n[300]),s.style.setProperty("--brand-400",n[400]),s.style.setProperty("--brand-500",n[500]),s.style.setProperty("--brand-600",n[600]),s.style.setProperty("--brand-700",n[700]),s.style.setProperty("--brand-800",n[800]),s.style.setProperty("--brand-900",n[900])}watchPrimaryColor(){if(!this.primaryColor||!this.darkSelector)return;let e=this.primaryColor.trim();if(!e.startsWith("var(")&&!e.startsWith("--"))return;let t=()=>this.applyTheme(this.primaryColor),n=s=>{s&&new MutationObserver(t).observe(s,{attributes:!0,attributeFilter:["class"]})};n(document.documentElement),n(document.body)}injectDarkStyles(){if(!this.darkSelector)return;let e="discuss-dark-style";if(document.getElementById(e))return;let t=document.createElement("style");t.id=e,t.textContent=`${this.darkSelector} #discuss-comments {
            color-scheme: dark;
            --text-primary: #f8fafc; --text-secondary: #e2e8f0; --text-tertiary: #cbd5e1; --text-muted: #94a3b8; --text-subtle: #64748b;
            --surface-base: #111827; --surface-inset: #0a1120; --surface-overlay: #1e293b;
            --border-default: #475569; --border-subtle: #334155; --border-control: #475569; --border-button: #334155; --border-strong: #94a3b8;
            --accent-fg: var(--brand-300);
            --accent-surface: color-mix(in srgb, var(--brand-800) 32%, #111827);
            --focus-ring: var(--brand-300);
        }
        ${this.darkSelector} #discuss-comments .discuss-comment-body pre {
            background: var(--surface-base);
            color: var(--text-secondary);
        }
        ${this.darkSelector} #discuss-comments .discuss-badge-info { background: #1e3a8a; color: #dbeafe; }
        ${this.darkSelector} #discuss-comments .discuss-badge-success { background: #14532d; color: #dcfce7; }`,document.head.appendChild(t)}ownsContainer(){return this.container.__discussWidget===this}async init(){this.injectDarkStyles(),this.container.innerHTML='<div style="padding:1rem;color:#64748b;font-family:inherit">Loading comments\u2026</div>';try{let[e,t]=await Promise.all([fetch(this.configUrl),fetch(this.fetchUrl)]);if(!this.ownsContainer())return;if(e.ok&&(this.config=await e.json(),this.config.primary_color&&!this.primaryColor&&this.applyTheme(this.config.primary_color)),!t.ok)throw new Error("Failed to load comments");let n=await t.json();if(!this.ownsContainer()||(await this.loadPluginStyles(n),!this.ownsContainer()))return;this.render(n),!this.jumped&&/^#comment-\d+$/.test(location.hash)&&(this.jumped=!0,location.replace(location.hash))}catch(e){if(!this.ownsContainer())return;this.container.innerHTML='<div style="padding:1rem;color:#dc2626;font-family:inherit">Error loading comments.</div>',console.error("[Discuss]",e)}}loadPluginStyles(e){let t=this.config?.plugin_css;if(!t||!e.some(i=>t.prefixes.some(a=>i.content.includes(a))))return;let n=this.serverUrl+t.href;if(document.querySelector(`link[href="${n}"]`))return;let s=Object.assign(document.createElement("link"),{rel:"stylesheet",href:n});return new Promise(i=>{s.onload=s.onerror=i,setTimeout(i,1500),document.head.appendChild(s)})}buildTree(e){let t={},n=[];return e.forEach(s=>{s.children=[],t[s.id]=s}),e.forEach(s=>{s.parent_id===0||!t[s.parent_id]?n.push(s):t[s.parent_id].children.push(s)}),n}render(e){e.forEach(i=>{i.content_raw&&this._rawContent.set(i.id,i.content_raw)});let t=this.buildTree(e),n=this.notice?`<p class="discuss-notice" role="status">${p(this.notice)}</p>`:"";this.notice=null,this.container.innerHTML=`
            <div class="discuss-font-sans" style="color:var(--text-primary)">
                <div class="discuss-mb-10">
                    <h3 class="discuss-text-lg discuss-font-semibold" style="margin:0 0 1.25rem;color:var(--text-primary)">${p(this.title)}</h3>
                    ${n}
                    ${this.renderForm(0)}
                </div>
                ${t.length>0?`
                <div>
                    <h4 class="discuss-text-sm discuss-font-semibold discuss-uppercase discuss-tracking-wide" style="margin:0 0 1.25rem;color:var(--text-tertiary)">${t.length} Comment${t.length!==1?"s":""}</h4>
                    <div class="discuss-flex discuss-flex-col discuss-gap-6">
                        ${t.map(i=>this.renderComment(i)).join("")}
                    </div>
                </div>`:""}
            </div>
        `,this.container.querySelectorAll("form[data-parent]").forEach(i=>{i.addEventListener("submit",this.handleSubmit)}),this.container.querySelectorAll(".discuss-reply-tag").forEach(i=>{i.addEventListener("click",a=>{a.preventDefault();let o=a.currentTarget.getAttribute("href"),r=o.startsWith("#")?o.substring(1):o,c=document.getElementById(r);if(c){c.scrollIntoView({behavior:"smooth",block:"center"});let l=c.style.backgroundColor,m=this.darkSelector?!!document.querySelector(this.darkSelector):!1;c.style.backgroundColor=m?"var(--accent-surface)":"var(--brand-50)",c.style.borderRadius="8px",setTimeout(()=>{c.style.transition="background-color 500ms ease",c.style.backgroundColor=l,setTimeout(()=>{c.style.transition="",c.style.borderRadius=""},500)},1500)}})}),this.container.querySelectorAll(".discuss-reply-btn").forEach(i=>{i.addEventListener("click",a=>{let o=a.currentTarget.dataset.id,r=document.getElementById(`discuss-reply-form-${o}`);r&&r.classList.toggle("discuss-hidden")})});let s=i=>{let a=i.currentTarget.dataset.id,o=!1,r=document.getElementById(`discuss-collapse-target-${a}`);r&&(o=r.classList.toggle("discuss-hidden"));let c=document.getElementById(`discuss-children-${a}`);c&&(r?c.classList.toggle("discuss-hidden",o):o=c.classList.toggle("discuss-hidden"));let l=document.querySelector(`.discuss-collapse-btn[data-id="${a}"]`);if(l){let m=l.querySelector("svg");m&&(m.style.transform=o?"rotate(-90deg)":"rotate(0deg)")}};this.container.querySelectorAll(".discuss-collapse-btn, .discuss-collapse-line").forEach(i=>{i.addEventListener("click",s)}),this.container.querySelectorAll(".discuss-edit-btn").forEach(i=>{i.addEventListener("click",a=>{let o=parseInt(a.currentTarget.dataset.id,10);this._startInlineEdit(o)})}),this.container.querySelectorAll(".discuss-share-btn").forEach(i=>{i.addEventListener("click",async a=>{let o=a.currentTarget,r=o.dataset.id,c=`${window.location.origin}${window.location.pathname}#comment-${r}`;if(navigator.share){try{await navigator.share({title:document.title,url:c})}catch(l){if(l.name==="AbortError")return;await this.copyToClipboard(o,c)}return}await this.copyToClipboard(o,c)})})}async copyToClipboard(e,t){try{if(navigator.clipboard)await navigator.clipboard.writeText(t);else{window.prompt("Copy link:",t);return}e.innerHTML=`${g.share} <span>Copied!</span>`,setTimeout(()=>{e.innerHTML=`${g.share} <span>Share</span>`},2e3)}catch{window.prompt("Copy link:",t)}}getInitialsColor(e){let t=["#0d4891","#16a34a","#b45309","#1e40af","#dc2626","#6b21a8","#be185d","#0369a1"],n=0;for(let s=0;s<e.length;s++)n=e.charCodeAt(s)+((n<<5)-n);return t[Math.abs(n)%t.length]}getAvatarHtml(e){let t=e.name||"",n=p(t?t.charAt(0).toUpperCase():"U");return`
            <div style="width:100%;height:100%;background-color:${this.getInitialsColor(t)};display:flex;align-items:center;justify-content:center;color:white;font-weight:600;font-size:0.875rem;position:relative;overflow:hidden;border-radius:inherit;">
                ${n}
                ${e.avatar?`<img src="${p(e.avatar)}" alt="${p(t)}"
                     onerror="this.style.opacity='0';this.style.visibility='hidden'"
                     onload="this.style.opacity='1';this.style.visibility='visible'"
                     style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;visibility:hidden;transition:opacity 0.2s;" />`:""}
            </div>
        `}getAdminBadges(e){return""}getAdminTooltip(e){return""}getAdminControls(e){return""}getEditButton(e){return this.editTokens.has(e.id)?`<button class="discuss-action-btn discuss-edit-btn" data-id="${e.id}">${g.edit} <span>Edit</span></button>`:""}_startInlineEdit(e){let t=document.getElementById(`discuss-collapse-target-${e}`);if(!t)return;let n=t.querySelector(".discuss-comment-body"),s=t.querySelector(".discuss-flex.discuss-gap-2");if(!n||!s)return;let i=n.innerHTML,a=this._rawContent.get(e)||"",o=document.createElement("div");o.className="discuss-form-container";let r=document.createElement("textarea");r.className="discuss-form-textarea",r.value=a;let c=document.createElement("div");c.className="discuss-form-bottom",c.style.justifyContent="flex-end";let l=document.createElement("div");l.className="discuss-form-actions discuss-gap-2";let m=document.createElement("button");m.type="button",m.className="discuss-action-btn",m.textContent="Cancel";let u=document.createElement("button");u.type="button",u.className="discuss-btn discuss-btn-primary",u.textContent="Save",l.appendChild(m),l.appendChild(u),c.appendChild(l),o.appendChild(r),o.appendChild(c),n.innerHTML="",n.appendChild(o),s.style.display="none",r.focus(),r.setSelectionRange(r.value.length,r.value.length),u.addEventListener("click",()=>{this._saveEdit(e,r.value,u,n,s,i)}),m.addEventListener("click",()=>{n.innerHTML=i,s.style.display=""})}async _saveEdit(e,t,n,s,i,a){let o=this.editTokens.get(e);if(!(!o||!t.trim())){n.disabled=!0,n.textContent="Saving\u2026";try{let r=await fetch(`${this.serverUrl}/api/comments/${e}`,{method:"PATCH",headers:{"Content-Type":"application/json","X-Edit-Token":o},credentials:"include",body:JSON.stringify({content:t.trim()})});if(r.ok){let c=await r.json();this._rawContent.set(e,t.trim()),c.status==="pending"&&(this.notice=T),this.init()}else{let c=await r.json();alert(c.error||"Failed to save edit."),n.disabled=!1,n.textContent="Save"}}catch(r){console.error("[Discuss]",r),alert("Network error. Please try again."),n.disabled=!1,n.textContent="Save"}}}renderComment(e,t,n,s){t=t||0;let i=e.is_pinned?'<span class="discuss-badge discuss-badge-info" style="margin-left:0.375rem">Pinned</span>':"",a=e.is_author?'<span class="discuss-badge discuss-badge-success" style="margin-left:0.375rem">Author</span>':"",o=e.edited_at?'<span style="font-size:0.8125rem;color:var(--text-muted)">(edited)</span>':"",r=new Date(e.created_at).toLocaleDateString(void 0,{year:"numeric",month:"short",day:"numeric"}),c=this.getAdminBadges(e),l=this.getAdminTooltip(e),m=this.getAdminControls(e),u=n?`<a href="#comment-${p(s)}" class="discuss-reply-tag"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m15 10 5 5-5 5"/><path d="M4 4v7a4 4 0 0 0 4 4h12"/></svg>${p(n)}</a>`:"",y=`
            <button class="discuss-collapse-btn" data-id="${e.id}" aria-label="Collapse" style="background:transparent;border:none;padding:0;cursor:pointer;color:var(--text-muted);display:inline-flex;align-items:center;margin-left:0.25rem;">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="transition:transform 150ms;"><path d="m6 9 6 6 6-6"/></svg>
            </button>
        `,h="";if(e.children.length>0)if(t>=3){let b=e.children.map(w=>this.renderComment(w,3,e.name,e.id)).join("");h=`
                    <div id="discuss-children-${e.id}" style="display:contents">
                        ${b}
                    </div>
                `}else h=`
                    <div class="discuss-nested discuss-flex discuss-flex-col discuss-gap-4" id="discuss-children-${e.id}">
                        ${e.children.map(b=>this.renderComment(b,t+1)).join("")}
                    </div>
                `;let f=e.content;u&&(f.startsWith("<p>")?f=f.replace("<p>",`<p>${u}`):f=u+f);let $=e.children.length>0&&t<3?`
            <div class="discuss-collapse-line" data-id="${e.id}" aria-label="Collapse thread">
                <div class="discuss-thread-line"></div>
            </div>
        `:"",k=`
            <div class="discuss-flex discuss-comment-row" id="comment-${e.id}">
                ${$}
                <span class="discuss-avatar discuss-avatar-md discuss-flex-shrink-0" style="position:relative;z-index:20;overflow:hidden">
                    ${this.getAvatarHtml(e)}
                </span>
                <div class="discuss-comment-content" style="min-width:0">
                    <div style="display:flex;align-items:center;gap:0.375rem;flex-wrap:wrap;margin-bottom:0.375rem">
                        <span style="font-weight:600;font-size:0.875rem;color:var(--text-primary)">${p(e.name)}</span>
                        ${a}${i}${o}${c}${l}
                        <span style="color:var(--text-subtle);font-size:0.75rem">\xB7</span>
                        <span style="font-size:0.8125rem;color:var(--text-muted)">${r}</span>
                        ${y}
                    </div>
                    
                    <div id="discuss-collapse-target-${e.id}">
                        <div class="discuss-comment-body">${f}</div>
                        <div class="discuss-flex discuss-gap-2 discuss-items-center" style="flex-wrap:wrap">
                            <button class="discuss-action-btn discuss-reply-btn" data-id="${e.id}">
                                ${g.reply} <span>Reply</span>
                            </button>
                            <button class="discuss-action-btn discuss-share-btn" data-id="${e.id}">
                                ${g.share} <span>Share</span>
                            </button>
                            ${this.getEditButton(e)}
                            ${m}
                        </div>

                        <div class="discuss-hidden" id="discuss-reply-form-${e.id}" style="margin-top:1rem">
                            ${this.renderForm(e.id)}
                        </div>

                        ${t<3?h:""}
                    </div>
                </div>
            </div>
        `;return t<3?k:k+h}renderForm(e){let t=this.config.honeypot_question?`<input type="text" name="honeypot_answer_given" placeholder="${p(this.config.honeypot_question)}" class="discuss-hidden" hidden tabindex="-1" autocomplete="off">`:"";return`
            <form data-parent="${e}" style="width:100%">
                <div class="discuss-form-container">
                    <textarea name="content" class="discuss-form-textarea" placeholder="${p(this.placeholder)}" required></textarea>
                    
                    <input type="text" name="honeypot_field" class="discuss-hidden" hidden tabindex="-1" autocomplete="off">
                    ${t}
                    
                    <div class="discuss-form-bottom">
                        <div class="discuss-form-inputs">
                            <div class="discuss-form-input-wrapper${this.icons.name===""?" discuss-input-no-icon":""}">
                                ${this.icons.name}
                                <input type="text" name="name" class="discuss-form-input" placeholder="Name" required>
                            </div>
                            <div class="discuss-form-input-wrapper${this.icons.email===""?" discuss-input-no-icon":""}">
                                ${this.icons.email}
                                <input type="email" name="email" class="discuss-form-input" placeholder="Email (optional)">
                            </div>
                        </div>

                        <div class="discuss-form-actions">
                            <button type="submit" class="discuss-btn discuss-btn-primary">
                                ${this.icons.submit} Post
                            </button>
                        </div>
                    </div>
                </div>
            </form>
        `}async handleSubmit(e){e.preventDefault();let t=e.target,n=t.dataset.parent,s=t.querySelector('[type="submit"]'),i=s.innerHTML;s.disabled=!0,s.innerHTML='<span class="discuss-spinner discuss-spinner-sm" style="margin-right:0.5rem"></span> Posting\u2026';let a={name:t.name.value.trim(),email:t.email.value.trim(),content:t.content.value.trim(),post_url:this.postUrl,parent_id:parseInt(n,10),honeypot_field:t.honeypot_field.value,honeypot_answer_given:t.honeypot_answer_given?t.honeypot_answer_given.value:void 0,...this.domainId?{domain_id:this.domainId}:{}};try{let o=await fetch(`${this.serverUrl}/api/comments`,{method:"POST",headers:{"Content-Type":"application/json"},credentials:"include",body:JSON.stringify(a)});if(o.ok){let r=await o.json();if(r.editToken&&this.editTokens.set(r.id,r.editToken),r.status==="pending"&&(this.notice=T),t.reset(),parseInt(n,10)!==0){let c=document.getElementById(`discuss-reply-form-${n}`);c&&c.classList.add("discuss-hidden")}this.init()}else{let r=await o.json();alert(r.error||"Failed to post comment.")}}catch(o){console.error("[Discuss]",o),alert("Network error. Please try again.")}finally{s.disabled=!1,s.innerHTML=i}}};window.DiscussWidget=v;function M(){let d=document.getElementById("discuss-comments");!d||d.dataset.isAdmin==="true"||d.__discussWidget||new v({container:d,darkSelector:d.dataset.darkSelector||null})}document.readyState==="loading"?document.addEventListener("DOMContentLoaded",M):M();var S=class extends v{constructor(e){super(e),this.isAdmin=!0}getAdminBadges(e){return e.is_approved?"":'<span class="discuss-badge discuss-badge-warning" style="margin-left:0.375rem">Pending</span>'}getAdminTooltip(e){return e.email?`
            <span style="position:relative;display:inline-flex;align-items:center;color:var(--text-subtle);cursor:help;padding:0.125rem;line-height:0;margin-left:0.25rem"
                  onmouseenter="this.querySelector('.em-tip').style.opacity='1';this.querySelector('.em-tip').style.visibility='visible'"
                  onmouseleave="this.querySelector('.em-tip').style.opacity='0';this.querySelector('.em-tip').style.visibility='hidden'">
                <span style="width:0.875rem;height:0.875rem;pointer-events:none;display:inline-flex">${g.mail}</span>
                <span class="em-tip" style="opacity:0;visibility:hidden;transition:opacity 120ms;position:absolute;bottom:calc(100% + 5px);left:50%;transform:translateX(-50%);background:#1e293b;color:#f8fafc;font-size:0.6875rem;padding:3px 7px;border-radius:4px;white-space:nowrap;z-index:100;pointer-events:none;line-height:normal">${p(e.email)}</span>
            </span>
        `:""}getAdminControls(e){let t=(e.content_raw||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"),n=new Date(e.created_at),s=new Date(n.getTime()-n.getTimezoneOffset()*6e4).toISOString().slice(0,16);return`
            <div style="width:1px;height:12px;background:var(--border-subtle);margin:0 0.25rem"></div>
            <button class="discuss-action-btn" ${e.is_approved?"":'style="color:#16a34a"'}
                    onclick="window.DiscussWidgetInstance.toggleApprove(${e.id}, ${e.is_approved})">
                ${e.is_approved?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg> <span>Unapprove</span>':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg> <span>Approve</span>'}
            </button>
            <button class="discuss-action-btn" onclick="window.DiscussWidgetInstance.togglePin(${e.id}, ${e.is_pinned})">
                ${e.is_pinned?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/><line x1="2" x2="22" y1="2" y2="22"/></svg> <span>Unpin</span>':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg> <span>Pin</span>'}
            </button>
            <button class="discuss-action-btn" onclick="window.DiscussWidgetInstance.toggleEditForm(${e.id})">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4Z"/></svg>
                <span>Edit</span>
            </button>
            <button class="discuss-action-btn" style="color:#ef4444"
                    onclick="window.DiscussWidgetInstance.deleteComment(${e.id})">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>
                <span>Delete</span>
            </button>

            <!-- Inline edit form -->
            <div id="discuss-edit-form-${e.id}"
                 style="display:none;width:100%;margin-top:0.75rem;padding:1rem;border:1px solid var(--border-subtle);border-radius:8px;background:var(--surface-inset)">
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;margin-bottom:0.75rem">
                    <div>
                        <label style="display:block;font-size:0.75rem;font-weight:600;color:var(--text-secondary);margin-bottom:0.25rem">Name</label>
                        <input type="text" id="discuss-edit-name-${e.id}"
                               style="width:100%;padding:0.5rem 0.625rem;border:1px solid var(--border-control);border-radius:6px;font-size:0.875rem;color:var(--text-primary);background:var(--surface-base)"
                               value="${p(e.name)}">
                    </div>
                    <div>
                        <label style="display:block;font-size:0.75rem;font-weight:600;color:var(--text-secondary);margin-bottom:0.25rem">Email</label>
                        <input type="email" id="discuss-edit-email-${e.id}"
                               style="width:100%;padding:0.5rem 0.625rem;border:1px solid var(--border-control);border-radius:6px;font-size:0.875rem;color:var(--text-primary);background:var(--surface-base)"
                               value="${p(e.email)}">
                    </div>
                </div>
                <div style="margin-bottom:0.75rem">
                    <label style="display:block;font-size:0.75rem;font-weight:600;color:var(--text-secondary);margin-bottom:0.25rem">Published date</label>
                    <input type="datetime-local" id="discuss-edit-date-${e.id}"
                           style="width:100%;padding:0.5rem 0.625rem;border:1px solid var(--border-control);border-radius:6px;font-size:0.875rem;color:var(--text-primary);background:var(--surface-base)"
                           value="${s}" data-original="${s}">
                </div>
                <div style="margin-bottom:0.75rem">
                    <label style="display:block;font-size:0.75rem;font-weight:600;color:var(--text-secondary);margin-bottom:0.25rem">Content (Markdown)</label>
                    <textarea id="discuss-edit-content-${e.id}" rows="5"
                              style="width:100%;padding:0.5rem 0.625rem;border:1px solid var(--border-control);border-radius:6px;font-size:0.875rem;font-family:monospace;color:var(--text-primary);background:var(--surface-base);resize:vertical">${t}</textarea>
                </div>
                <div style="display:flex;gap:0.5rem">
                    <button class="discuss-action-btn" style="background:var(--brand-600);color:#fff;padding:0.375rem 0.75rem;border-radius:6px"
                            onclick="window.DiscussWidgetInstance.saveEdit(${e.id})">Save</button>
                    <button class="discuss-action-btn"
                            onclick="window.DiscussWidgetInstance.toggleEditForm(${e.id})">Cancel</button>
                </div>
            </div>
        `}toggleEditForm(e){let t=document.getElementById(`discuss-edit-form-${e}`);t&&(t.style.display=t.style.display==="none"?"block":"none")}async saveEdit(e){let t=document.getElementById(`discuss-edit-name-${e}`)?.value.trim(),n=document.getElementById(`discuss-edit-email-${e}`)?.value.trim(),s=document.getElementById(`discuss-edit-content-${e}`)?.value,i=document.getElementById(`discuss-edit-date-${e}`),a=i?.value&&i.value!==i.dataset.original?new Date(i.value).getTime():null;if(!t||!s){window.app?.showToast("Name and content are required.","error");return}try{let o=await fetch(`/api/admin/comments/${e}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:t,email:n,content:s,created_at:a})});if(!o.ok){let h=await o.json();window.app?.showToast(h.error||"Failed to save.","error");return}let{content:r,avatar:c}=await o.json(),l=document.querySelector(`#comment-${e} .discuss-comment-body`);l&&(l.innerHTML=r);let m=document.querySelector(`#comment-${e} span[style*="font-weight:600"]`);m&&(m.textContent=t);let u=document.querySelector(`#comment-${e} .em-tip`);u&&(u.textContent=n);let y=document.querySelector(`#comment-${e} .discuss-avatar img`);if(y&&c&&(y.style.opacity="0",y.style.visibility="hidden",y.src=c),dateVal){let h=document.querySelector(`#comment-${e} span[style*="color:var(--text-muted)"]`);h&&(h.textContent=new Date(dateVal).toLocaleDateString(void 0,{year:"numeric",month:"short",day:"numeric"}))}this.toggleEditForm(e),window.app?.showToast("Comment updated.")}catch{window.app?.showToast("Network error.","error")}}async toggleApprove(e,t){try{if((await fetch(`/api/admin/comments/${e}/approve`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({is_approved:t?0:1})})).ok){let s=t?0:1,i=document.querySelector(`.discuss-action-btn[onclick*="toggleApprove(${e},"]`);i&&(i.setAttribute("onclick",`window.DiscussWidgetInstance.toggleApprove(${e}, ${s})`),s?(i.style.color="",i.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg> <span>Unapprove</span>',document.querySelector(`#comment-${e} .discuss-badge-warning`)?.remove()):(i.style.color="#16a34a",i.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg> <span>Approve</span>',document.querySelector(`#comment-${e} span[style*="font-weight:600"]`)?.insertAdjacentHTML("afterend",'<span class="discuss-badge discuss-badge-warning" style="margin-left:0.375rem">Pending</span>'))),window.app?.refreshPendingBadge()}else window.app?.showToast("Failed to update status.","error")}catch{window.app?.showToast("Network error.","error")}}async togglePin(e,t){try{if((await fetch(`/api/admin/comments/${e}/pin`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({is_pinned:t?0:1})})).ok){let s=t?0:1,i=document.querySelector(`.discuss-action-btn[onclick*="togglePin(${e},"]`);i&&(i.setAttribute("onclick",`window.DiscussWidgetInstance.togglePin(${e}, ${s})`),s?(i.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/><line x1="2" x2="22" y1="2" y2="22"/></svg> <span>Unpin</span>',document.querySelector(`#comment-${e} span[style*="font-weight:600"]`)?.insertAdjacentHTML("afterend",'<span class="discuss-badge discuss-badge-info" style="margin-left:0.375rem">Pinned</span>')):(i.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg> <span>Pin</span>',document.querySelector(`#comment-${e} .discuss-badge-info`)?.remove()))}else window.app?.showToast("Failed to update pin.","error")}catch{window.app?.showToast("Network error.","error")}}async deleteComment(e){if(await window.app?.showConfirm({title:"Delete comment?",message:"This will permanently remove the comment. This cannot be undone.",confirmLabel:"Delete",isDanger:!0}))try{if((await fetch(`/api/admin/comments/${e}`,{method:"DELETE"})).ok){let s=document.getElementById(`comment-${e}`);s&&(s.style.transition="opacity 300ms ease, transform 300ms ease",s.style.opacity="0",s.style.transform="translateY(-8px)",setTimeout(()=>s.remove(),300)),window.app?.refreshPendingBadge()}else window.app?.showToast("Failed to delete comment.","error")}catch{window.app?.showToast("Network error.","error")}}};window.DiscussWidget=S;})();
