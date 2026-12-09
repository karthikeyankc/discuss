(()=>{var f={reply:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 18v-2a4 4 0 0 0-4-4H4"/><path d="m9 17-5-5 5-5"/></svg>',share:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>',user:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',mail:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>',send:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>',edit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>'};function m(d){return String(d??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;")}var S="Thanks. Your comment will appear once a moderator approves it.",E=document.currentScript,L=E?new URL(E.src).origin:window.location.origin;function I(d){let t=parseInt(d.replace("#",""),16);return[t>>16&255,t>>8&255,t&255]}function k(d,t,e){return"#"+[d,t,e].map(s=>Math.round(Math.max(0,Math.min(255,s))).toString(16).padStart(2,"0")).join("")}function H(d,t,e){d/=255,t/=255,e/=255;let s=Math.max(d,t,e),i=Math.min(d,t,e),n,a,o=(s+i)/2;if(s===i)n=a=0;else{let r=s-i;switch(a=o>.5?r/(2-s-i):r/(s+i),s){case d:n=((t-e)/r+(t<e?6:0))/6;break;case t:n=((e-d)/r+2)/6;break;default:n=((d-t)/r+4)/6}}return[n*360,a,o]}function _(d,t,e){d/=360;let s=(a,o,r)=>(r<0&&(r+=1),r>1&&(r-=1),r<1/6?a+(o-a)*6*r:r<1/2?o:r<2/3?a+(o-a)*(2/3-r)*6:a);if(t===0){let a=Math.round(e*255);return[a,a,a]}let i=e<.5?e*(1+t):e+t-e*t,n=2*e-i;return[s(n,i,d+1/3),s(n,i,d),s(n,i,d-1/3)].map(a=>Math.round(a*255))}function M(d,t){if(!d)return null;if(d=d.trim(),d.startsWith("var(")||d.startsWith("--")){let n=d.startsWith("var(")?d.slice(4,-1).split(",")[0].trim():d,a=document.createElement("span");a.style.cssText="position:fixed;left:-9999px;top:-9999px;color:var("+n+")",t.appendChild(a);let o=getComputedStyle(a).color;return t.removeChild(a),o?M(o,t):null}if(/^#[0-9a-fA-F]{6}$/.test(d))return d;if(/^#[0-9a-fA-F]{3}$/.test(d)){let[,n,a,o]=d.match(/^#(.)(.)(.)$/);return`#${n}${n}${a}${a}${o}${o}`}let e=d.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);if(e)return k(+e[1],+e[2],+e[3]);let s=d.match(/^hsla?\(\s*([\d.]+)[,\s]+([\d.]+)%[,\s]+([\d.]+)%/i);if(s){let[n,a,o]=_(+s[1],+s[2]/100,+s[3]/100);return k(n,a,o)}let i=d.match(/^oklch\(\s*([\d.]+%?)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);if(i){let n=parseFloat(i[1]);i[1].includes("%")&&(n/=100);let a=parseFloat(i[2]),o=parseFloat(i[3])*Math.PI/180,r=a*Math.cos(o),c=a*Math.sin(o),l=n+.3963377774*r+.2158037573*c,u=n-.1055613458*r-.0638541728*c,h=n-.0894841775*r-1.291485548*c,g=l**3,y=u**3,p=h**3,C=4.0767416621*g-3.3077115913*y+.2309699292*p,w=-1.2684380046*g+2.6097574011*y-.3413193965*p,b=-.0041960863*g-.7034186147*y+1.707614701*p,v=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;return k(Math.round(Math.max(0,Math.min(1,v(C)))*255),Math.round(Math.max(0,Math.min(1,v(w)))*255),Math.round(Math.max(0,Math.min(1,v(b)))*255))}return null}function j(d){let[t,e,s]=I(d),[i,n]=H(t,e,s),a={50:.96,100:.93,200:.86,300:.74,400:.6,500:.48,600:.38,700:.3,800:.22,900:.15},o={};for(let[r,c]of Object.entries(a)){let[l,u,h]=_(i,Math.min(n,.85),c);o[r]=k(l,u,h)}return o}var $=class{constructor(t={}){this.container=t.container||document.getElementById("discuss-comments"),this.container&&(this.container.__discussWidget=this,window.DiscussWidgetInstance=this,this.postUrl=t.postUrl||this.container.dataset.url||window.location.pathname,this.serverUrl=t.serverUrl||L,this.fetchUrl=t.fetchUrl||`${this.serverUrl}/api/comments?post_url=${encodeURIComponent(this.postUrl)}`,this.configUrl=t.configUrl||`${this.serverUrl}/api/comments/config`,this.config={},this.primaryColor=t.primaryColor||null,this.domainId=t.domainId||null,this.title=t.title??"Leave a comment",this.placeholder=t.placeholder??"Share your thoughts... (*markdown* supported)",this.darkSelector=t.darkSelector||null,this.icons={name:t.icons?.name!==void 0?t.icons.name:f.user,email:t.icons?.email!==void 0?t.icons.email:f.mail,submit:t.icons?.submit!==void 0?t.icons.submit:f.send},this.editTokens=new Map,this._rawContent=new Map,this.init=this.init.bind(this),this.render=this.render.bind(this),this.renderComment=this.renderComment.bind(this),this.renderForm=this.renderForm.bind(this),this.handleSubmit=this.handleSubmit.bind(this),this.primaryColor&&this.applyTheme(this.primaryColor),this.watchPrimaryColor(),this.ready=this.init())}applyTheme(t){let e=M(t,this.container);if(!e)return;let s=j(e),i=this.container;i.style.setProperty("--brand-50",s[50]),i.style.setProperty("--brand-100",s[100]),i.style.setProperty("--brand-200",s[200]),i.style.setProperty("--brand-300",s[300]),i.style.setProperty("--brand-400",s[400]),i.style.setProperty("--brand-500",s[500]),i.style.setProperty("--brand-600",s[600]),i.style.setProperty("--brand-700",s[700]),i.style.setProperty("--brand-800",s[800]),i.style.setProperty("--brand-900",s[900])}watchPrimaryColor(){if(!this.primaryColor||!this.darkSelector)return;let t=this.primaryColor.trim();if(!t.startsWith("var(")&&!t.startsWith("--"))return;let e=()=>this.applyTheme(this.primaryColor),s=i=>{i&&new MutationObserver(e).observe(i,{attributes:!0,attributeFilter:["class"]})};s(document.documentElement),s(document.body)}injectDarkStyles(){if(!this.darkSelector)return;let t="discuss-dark-style";if(document.getElementById(t))return;let e=document.createElement("style");e.id=t,e.textContent=`${this.darkSelector} #discuss-comments {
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
        ${this.darkSelector} #discuss-comments .discuss-badge-success { background: #14532d; color: #dcfce7; }`,document.head.appendChild(e)}ownsContainer(){return this.container.__discussWidget===this}async init(){this.injectDarkStyles(),this.container.innerHTML='<div style="padding:1rem;color:#64748b;font-family:inherit">Loading comments\u2026</div>';try{let[t,e]=await Promise.all([fetch(this.configUrl),fetch(this.fetchUrl)]);if(!this.ownsContainer())return;if(t.ok&&(this.config=await t.json(),this.config.primary_color&&!this.primaryColor&&this.applyTheme(this.config.primary_color)),!e.ok)throw new Error("Failed to load comments");let s=await e.json();if(!this.ownsContainer()||(await this.loadPluginStyles(s),!this.ownsContainer()))return;this.render(s),!this.jumped&&/^#comment-\d+$/.test(location.hash)&&(this.jumped=!0,location.replace(location.hash))}catch(t){if(!this.ownsContainer())return;this.container.innerHTML='<div style="padding:1rem;color:#dc2626;font-family:inherit">Error loading comments.</div>',console.error("[Discuss]",t)}}loadPluginStyles(t){let e=this.config?.plugin_css;if(!e||!t.some(n=>e.prefixes.some(a=>n.content.includes(a))))return;let s=this.serverUrl+e.href;if(document.querySelector(`link[href="${s}"]`))return;let i=Object.assign(document.createElement("link"),{rel:"stylesheet",href:s});return new Promise(n=>{i.onload=i.onerror=n,setTimeout(n,1500),document.head.appendChild(i)})}buildTree(t){let e={},s=[];return t.forEach(i=>{i.children=[],e[i.id]=i}),t.forEach(i=>{i.parent_id===0||!e[i.parent_id]?s.push(i):e[i.parent_id].children.push(i)}),s}render(t){t.forEach(n=>{n.content_raw&&this._rawContent.set(n.id,n.content_raw)});let e=this.buildTree(t),s=this.notice?`<p class="discuss-notice" role="status">${m(this.notice)}</p>`:"";this.notice=null,this.container.innerHTML=`
            <div class="discuss-font-sans" style="color:var(--text-primary)">
                <div class="discuss-mb-10">
                    <h3 class="discuss-text-lg discuss-font-semibold" style="margin:0 0 1.25rem;color:var(--text-primary)">${m(this.title)}</h3>
                    ${s}
                    ${this.renderForm(0)}
                </div>
                ${e.length>0?`
                <div>
                    <h4 class="discuss-text-sm discuss-font-semibold discuss-uppercase discuss-tracking-wide" style="margin:0 0 1.25rem;color:var(--text-tertiary)">${e.length} Comment${e.length!==1?"s":""}</h4>
                    <div class="discuss-flex discuss-flex-col discuss-gap-6">
                        ${e.map(n=>this.renderComment(n)).join("")}
                    </div>
                </div>`:""}
            </div>
        `,this.container.querySelectorAll("form[data-parent]").forEach(n=>{n.addEventListener("submit",this.handleSubmit)}),this.container.querySelectorAll(".discuss-reply-tag").forEach(n=>{n.addEventListener("click",a=>{a.preventDefault();let o=a.currentTarget.getAttribute("href"),r=o.startsWith("#")?o.substring(1):o,c=document.getElementById(r);if(c){c.scrollIntoView({behavior:"smooth",block:"center"});let l=c.style.backgroundColor,u=this.darkSelector?!!document.querySelector(this.darkSelector):!1;c.style.backgroundColor=u?"var(--accent-surface)":"var(--brand-50)",c.style.borderRadius="8px",setTimeout(()=>{c.style.transition="background-color 500ms ease",c.style.backgroundColor=l,setTimeout(()=>{c.style.transition="",c.style.borderRadius=""},500)},1500)}})}),this.container.querySelectorAll(".discuss-reply-btn").forEach(n=>{n.addEventListener("click",a=>{let o=a.currentTarget.dataset.id,r=document.getElementById(`discuss-reply-form-${o}`);r&&r.classList.toggle("discuss-hidden")})});let i=n=>{let a=n.currentTarget.dataset.id,o=!1,r=document.getElementById(`discuss-collapse-target-${a}`);r&&(o=r.classList.toggle("discuss-hidden"));let c=document.getElementById(`discuss-children-${a}`);c&&(r?c.classList.toggle("discuss-hidden",o):o=c.classList.toggle("discuss-hidden"));let l=document.querySelector(`.discuss-collapse-btn[data-id="${a}"]`);if(l){let u=l.querySelector("svg");u&&(u.style.transform=o?"rotate(-90deg)":"rotate(0deg)")}};this.container.querySelectorAll(".discuss-collapse-btn, .discuss-collapse-line").forEach(n=>{n.addEventListener("click",i)}),this.container.querySelectorAll(".discuss-edit-btn").forEach(n=>{n.addEventListener("click",a=>{let o=parseInt(a.currentTarget.dataset.id,10);this._startInlineEdit(o)})}),this.container.querySelectorAll(".discuss-share-btn").forEach(n=>{n.addEventListener("click",async a=>{let o=a.currentTarget,r=o.dataset.id,c=`${window.location.origin}${window.location.pathname}#comment-${r}`;if(navigator.share){try{await navigator.share({title:document.title,url:c})}catch(l){if(l.name==="AbortError")return;await this.copyToClipboard(o,c)}return}await this.copyToClipboard(o,c)})})}async copyToClipboard(t,e){try{if(navigator.clipboard)await navigator.clipboard.writeText(e);else{window.prompt("Copy link:",e);return}t.innerHTML=`${f.share} <span>Copied!</span>`,setTimeout(()=>{t.innerHTML=`${f.share} <span>Share</span>`},2e3)}catch{window.prompt("Copy link:",e)}}getInitialsColor(t){let e=["#0d4891","#16a34a","#b45309","#1e40af","#dc2626","#6b21a8","#be185d","#0369a1"],s=0;for(let i=0;i<t.length;i++)s=t.charCodeAt(i)+((s<<5)-s);return e[Math.abs(s)%e.length]}getAvatarHtml(t){let e=t.name||"",s=m(e?e.charAt(0).toUpperCase():"U");return`
            <div style="width:100%;height:100%;background-color:${this.getInitialsColor(e)};display:flex;align-items:center;justify-content:center;color:white;font-weight:600;font-size:0.875rem;position:relative;overflow:hidden;border-radius:inherit;">
                ${s}
                ${t.avatar?`<img src="${m(t.avatar)}" alt="${m(e)}"
                     onerror="this.style.opacity='0';this.style.visibility='hidden'"
                     onload="this.style.opacity='1';this.style.visibility='visible'"
                     style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;visibility:hidden;transition:opacity 0.2s;" />`:""}
            </div>
        `}getAdminBadges(t){return""}getAdminTooltip(t){return""}getAdminControls(t){return""}getEditButton(t){return this.editTokens.has(t.id)?`<button class="discuss-action-btn discuss-edit-btn" data-id="${t.id}">${f.edit} <span>Edit</span></button>`:""}_startInlineEdit(t){let e=document.getElementById(`discuss-collapse-target-${t}`);if(!e)return;let s=e.querySelector(".discuss-comment-body"),i=e.querySelector(".discuss-flex.discuss-gap-2");if(!s||!i)return;let n=s.innerHTML,a=this._rawContent.get(t)||"",o=document.createElement("div");o.className="discuss-form-container";let r=document.createElement("textarea");r.className="discuss-form-textarea",r.value=a;let c=document.createElement("div");c.className="discuss-form-bottom",c.style.justifyContent="flex-end";let l=document.createElement("div");l.className="discuss-form-actions discuss-gap-2";let u=document.createElement("button");u.type="button",u.className="discuss-action-btn",u.textContent="Cancel";let h=document.createElement("button");h.type="button",h.className="discuss-btn discuss-btn-primary",h.textContent="Save",l.appendChild(u),l.appendChild(h),c.appendChild(l),o.appendChild(r),o.appendChild(c),s.innerHTML="",s.appendChild(o),i.style.display="none",r.focus(),r.setSelectionRange(r.value.length,r.value.length),h.addEventListener("click",()=>{this._saveEdit(t,r.value,h,s,i,n)}),u.addEventListener("click",()=>{s.innerHTML=n,i.style.display=""})}async _saveEdit(t,e,s,i,n,a){let o=this.editTokens.get(t);if(!(!o||!e.trim())){s.disabled=!0,s.textContent="Saving\u2026";try{let r=await fetch(`${this.serverUrl}/api/comments/${t}`,{method:"PATCH",headers:{"Content-Type":"application/json","X-Edit-Token":o},credentials:"include",body:JSON.stringify({content:e.trim()})});if(r.ok){let c=await r.json();this._rawContent.set(t,e.trim()),c.status==="pending"&&(this.notice=S),this.init()}else{let c=await r.json();alert(c.error||"Failed to save edit."),s.disabled=!1,s.textContent="Save"}}catch(r){console.error("[Discuss]",r),alert("Network error. Please try again."),s.disabled=!1,s.textContent="Save"}}}renderComment(t,e,s,i){e=e||0;let n=t.is_pinned?'<span class="discuss-badge discuss-badge-info" style="margin-left:0.375rem">Pinned</span>':"",a=t.is_author?'<span class="discuss-badge discuss-badge-success" style="margin-left:0.375rem">Author</span>':"",o=t.edited_at?'<span style="font-size:0.8125rem;color:var(--text-muted)">(edited)</span>':"",r=new Date(t.created_at).toLocaleDateString(void 0,{year:"numeric",month:"short",day:"numeric"}),c=this.getAdminBadges(t),l=this.getAdminTooltip(t),u=this.getAdminControls(t),h=s?`<a href="#comment-${m(i)}" class="discuss-reply-tag"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m15 10 5 5-5 5"/><path d="M4 4v7a4 4 0 0 0 4 4h12"/></svg>${m(s)}</a>`:"",g=`
            <button class="discuss-collapse-btn" data-id="${t.id}" aria-label="Collapse" style="background:transparent;border:none;padding:0;cursor:pointer;color:var(--text-muted);display:inline-flex;align-items:center;margin-left:0.25rem;">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="transition:transform 150ms;"><path d="m6 9 6 6 6-6"/></svg>
            </button>
        `,y="";if(t.children.length>0)if(e>=3){let b=t.children.map(v=>this.renderComment(v,3,t.name,t.id)).join("");y=`
                    <div id="discuss-children-${t.id}" style="display:contents">
                        ${b}
                    </div>
                `}else y=`
                    <div class="discuss-nested discuss-flex discuss-flex-col discuss-gap-4" id="discuss-children-${t.id}">
                        ${t.children.map(b=>this.renderComment(b,e+1)).join("")}
                    </div>
                `;let p=t.content;h&&(p.startsWith("<p>")?p=p.replace("<p>",`<p>${h}`):p=h+p);let C=t.children.length>0&&e<3?`
            <div class="discuss-collapse-line" data-id="${t.id}" aria-label="Collapse thread">
                <div class="discuss-thread-line"></div>
            </div>
        `:"",w=`
            <div class="discuss-flex discuss-comment-row" id="comment-${t.id}">
                ${C}
                <span class="discuss-avatar discuss-avatar-md discuss-flex-shrink-0" style="position:relative;z-index:20;overflow:hidden">
                    ${this.getAvatarHtml(t)}
                </span>
                <div class="discuss-comment-content" style="min-width:0">
                    <div style="display:flex;align-items:center;gap:0.375rem;flex-wrap:wrap;margin-bottom:0.375rem">
                        <span style="font-weight:600;font-size:0.875rem;color:var(--text-primary)">${m(t.name)}</span>
                        ${a}${n}${o}${c}${l}
                        <span style="color:var(--text-subtle);font-size:0.75rem">\xB7</span>
                        <span style="font-size:0.8125rem;color:var(--text-muted)">${r}</span>
                        ${g}
                    </div>
                    
                    <div id="discuss-collapse-target-${t.id}">
                        <div class="discuss-comment-body">${p}</div>
                        <div class="discuss-flex discuss-gap-2 discuss-items-center" style="flex-wrap:wrap">
                            <button class="discuss-action-btn discuss-reply-btn" data-id="${t.id}">
                                ${f.reply} <span>Reply</span>
                            </button>
                            <button class="discuss-action-btn discuss-share-btn" data-id="${t.id}">
                                ${f.share} <span>Share</span>
                            </button>
                            ${this.getEditButton(t)}
                            ${u}
                        </div>

                        <div class="discuss-hidden" id="discuss-reply-form-${t.id}" style="margin-top:1rem">
                            ${this.renderForm(t.id)}
                        </div>

                        ${e<3?y:""}
                    </div>
                </div>
            </div>
        `;return e<3?w:w+y}renderForm(t){let e=this.config.honeypot_question?`<input type="text" name="honeypot_answer_given" placeholder="${m(this.config.honeypot_question)}" class="discuss-hidden" hidden tabindex="-1" autocomplete="off">`:"";return`
            <form data-parent="${t}" style="width:100%">
                <div class="discuss-form-container">
                    <textarea name="content" class="discuss-form-textarea" placeholder="${m(this.placeholder)}" required></textarea>
                    
                    <input type="text" name="honeypot_field" class="discuss-hidden" hidden tabindex="-1" autocomplete="off">
                    ${e}
                    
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
        `}async handleSubmit(t){t.preventDefault();let e=t.target,s=e.dataset.parent,i=e.querySelector('[type="submit"]'),n=i.innerHTML;i.disabled=!0,i.innerHTML='<span class="discuss-spinner discuss-spinner-sm" style="margin-right:0.5rem"></span> Posting\u2026';let a={name:e.name.value.trim(),email:e.email.value.trim(),content:e.content.value.trim(),post_url:this.postUrl,parent_id:parseInt(s,10),honeypot_field:e.honeypot_field.value,honeypot_answer_given:e.honeypot_answer_given?e.honeypot_answer_given.value:void 0,...this.domainId?{domain_id:this.domainId}:{}};try{let o=await fetch(`${this.serverUrl}/api/comments`,{method:"POST",headers:{"Content-Type":"application/json"},credentials:"include",body:JSON.stringify(a)});if(o.ok){let r=await o.json();if(r.editToken&&this.editTokens.set(r.id,r.editToken),r.status==="pending"&&(this.notice=S),e.reset(),parseInt(s,10)!==0){let c=document.getElementById(`discuss-reply-form-${s}`);c&&c.classList.add("discuss-hidden")}this.init()}else{let r=await o.json();alert(r.error||"Failed to post comment.")}}catch(o){console.error("[Discuss]",o),alert("Network error. Please try again.")}finally{i.disabled=!1,i.innerHTML=n}}};window.DiscussWidget=$;function T(){let d=document.getElementById("discuss-comments");!d||d.dataset.isAdmin==="true"||d.__discussWidget||new $({container:d,darkSelector:d.dataset.darkSelector||null})}document.readyState==="loading"?document.addEventListener("DOMContentLoaded",T):T();})();
