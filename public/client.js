(()=>{var f={reply:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 18v-2a4 4 0 0 0-4-4H4"/><path d="m9 17-5-5 5-5"/></svg>',share:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>',user:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',mail:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>',send:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>',edit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>'};function p(d){return String(d??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;")}var S=document.currentScript,_=S?new URL(S.src).origin:window.location.origin;function L(d){let t=parseInt(d.replace("#",""),16);return[t>>16&255,t>>8&255,t&255]}function k(d,t,e){return"#"+[d,t,e].map(i=>Math.round(Math.max(0,Math.min(255,i))).toString(16).padStart(2,"0")).join("")}function I(d,t,e){d/=255,t/=255,e/=255;let i=Math.max(d,t,e),s=Math.min(d,t,e),a,r,o=(i+s)/2;if(i===s)a=r=0;else{let n=i-s;switch(r=o>.5?n/(2-i-s):n/(i+s),i){case d:a=((t-e)/n+(t<e?6:0))/6;break;case t:a=((e-d)/n+2)/6;break;default:a=((d-t)/n+4)/6}}return[a*360,r,o]}function T(d,t,e){d/=360;let i=(r,o,n)=>(n<0&&(n+=1),n>1&&(n-=1),n<1/6?r+(o-r)*6*n:n<1/2?o:n<2/3?r+(o-r)*(2/3-n)*6:r);if(t===0){let r=Math.round(e*255);return[r,r,r]}let s=e<.5?e*(1+t):e+t-e*t,a=2*e-s;return[i(a,s,d+1/3),i(a,s,d),i(a,s,d-1/3)].map(r=>Math.round(r*255))}function M(d,t){if(!d)return null;if(d=d.trim(),d.startsWith("var(")||d.startsWith("--")){let a=d.startsWith("var(")?d.slice(4,-1).split(",")[0].trim():d,r=document.createElement("span");r.style.cssText="position:fixed;left:-9999px;top:-9999px;color:var("+a+")",t.appendChild(r);let o=getComputedStyle(r).color;return t.removeChild(r),o?M(o,t):null}if(/^#[0-9a-fA-F]{6}$/.test(d))return d;if(/^#[0-9a-fA-F]{3}$/.test(d)){let[,a,r,o]=d.match(/^#(.)(.)(.)$/);return`#${a}${a}${r}${r}${o}${o}`}let e=d.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);if(e)return k(+e[1],+e[2],+e[3]);let i=d.match(/^hsla?\(\s*([\d.]+)[,\s]+([\d.]+)%[,\s]+([\d.]+)%/i);if(i){let[a,r,o]=T(+i[1],+i[2]/100,+i[3]/100);return k(a,r,o)}let s=d.match(/^oklch\(\s*([\d.]+%?)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);if(s){let a=parseFloat(s[1]);s[1].includes("%")&&(a/=100);let r=parseFloat(s[2]),o=parseFloat(s[3])*Math.PI/180,n=r*Math.cos(o),c=r*Math.sin(o),l=a+.3963377774*n+.2158037573*c,h=a-.1055613458*n-.0638541728*c,u=a-.0894841775*n-1.291485548*c,g=l**3,y=h**3,m=u**3,C=4.0767416621*g-3.3077115913*y+.2309699292*m,w=-1.2684380046*g+2.6097574011*y-.3413193965*m,b=-.0041960863*g-.7034186147*y+1.707614701*m,v=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;return k(Math.round(Math.max(0,Math.min(1,v(C)))*255),Math.round(Math.max(0,Math.min(1,v(w)))*255),Math.round(Math.max(0,Math.min(1,v(b)))*255))}return null}function A(d){let[t,e,i]=L(d),[s,a]=I(t,e,i),r={50:.96,100:.93,200:.86,300:.74,400:.6,500:.48,600:.38,700:.3,800:.22,900:.15},o={};for(let[n,c]of Object.entries(r)){let[l,h,u]=T(s,Math.min(a,.85),c);o[n]=k(l,h,u)}return o}var $=class{constructor(t={}){this.container=t.container||document.getElementById("discuss-comments"),this.container&&(this.container.__discussWidget=this,window.DiscussWidgetInstance=this,this.postUrl=t.postUrl||this.container.dataset.url||window.location.pathname,this.serverUrl=t.serverUrl||_,this.fetchUrl=t.fetchUrl||`${this.serverUrl}/api/comments?post_url=${encodeURIComponent(this.postUrl)}`,this.configUrl=t.configUrl||`${this.serverUrl}/api/comments/config`,this.config={},this.primaryColor=t.primaryColor||null,this.domainId=t.domainId||null,this.title=t.title??"Leave a comment",this.placeholder=t.placeholder??"Share your thoughts... (*markdown* supported)",this.darkSelector=t.darkSelector||null,this.icons={name:t.icons?.name!==void 0?t.icons.name:f.user,email:t.icons?.email!==void 0?t.icons.email:f.mail,submit:t.icons?.submit!==void 0?t.icons.submit:f.send},this.editTokens=new Map,this._rawContent=new Map,this.init=this.init.bind(this),this.render=this.render.bind(this),this.renderComment=this.renderComment.bind(this),this.renderForm=this.renderForm.bind(this),this.handleSubmit=this.handleSubmit.bind(this),this.primaryColor&&this.applyTheme(this.primaryColor),this.watchPrimaryColor(),this.ready=this.init())}applyTheme(t){let e=M(t,this.container);if(!e)return;let i=A(e),s=this.container;s.style.setProperty("--brand-50",i[50]),s.style.setProperty("--brand-100",i[100]),s.style.setProperty("--brand-200",i[200]),s.style.setProperty("--brand-300",i[300]),s.style.setProperty("--brand-400",i[400]),s.style.setProperty("--brand-500",i[500]),s.style.setProperty("--brand-600",i[600]),s.style.setProperty("--brand-700",i[700]),s.style.setProperty("--brand-800",i[800]),s.style.setProperty("--brand-900",i[900])}watchPrimaryColor(){if(!this.primaryColor||!this.darkSelector)return;let t=this.primaryColor.trim();if(!t.startsWith("var(")&&!t.startsWith("--"))return;let e=()=>this.applyTheme(this.primaryColor),i=s=>{s&&new MutationObserver(e).observe(s,{attributes:!0,attributeFilter:["class"]})};i(document.documentElement),i(document.body)}injectDarkStyles(){if(!this.darkSelector)return;let t="discuss-dark-style";if(document.getElementById(t))return;let e=document.createElement("style");e.id=t,e.textContent=`${this.darkSelector} #discuss-comments {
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
        ${this.darkSelector} #discuss-comments .discuss-badge-success { background: #14532d; color: #dcfce7; }`,document.head.appendChild(e)}ownsContainer(){return this.container.__discussWidget===this}async init(){this.injectDarkStyles(),this.container.innerHTML='<div style="padding:1rem;color:#64748b;font-family:inherit">Loading comments\u2026</div>';try{let t=await fetch(this.configUrl);if(!this.ownsContainer())return;t.ok&&(this.config=await t.json(),this.config.primary_color&&!this.primaryColor&&this.applyTheme(this.config.primary_color));let e=await fetch(this.fetchUrl);if(!e.ok)throw new Error("Failed to load comments");let i=await e.json();if(!this.ownsContainer())return;this.render(i)}catch(t){if(!this.ownsContainer())return;this.container.innerHTML='<div style="padding:1rem;color:#dc2626;font-family:inherit">Error loading comments.</div>',console.error("[Discuss]",t)}}buildTree(t){let e={},i=[];return t.forEach(s=>{s.children=[],e[s.id]=s}),t.forEach(s=>{s.parent_id===0||!e[s.parent_id]?i.push(s):e[s.parent_id].children.push(s)}),i}render(t){t.forEach(s=>{s.content_raw&&this._rawContent.set(s.id,s.content_raw)});let e=this.buildTree(t);this.container.innerHTML=`
            <div class="discuss-font-sans" style="color:var(--text-primary)">
                <div class="discuss-mb-10">
                    <h3 class="discuss-text-lg discuss-font-semibold" style="margin:0 0 1.25rem;color:var(--text-primary)">${p(this.title)}</h3>
                    ${this.renderForm(0)}
                </div>
                ${e.length>0?`
                <div>
                    <h4 class="discuss-text-sm discuss-font-semibold discuss-uppercase discuss-tracking-wide" style="margin:0 0 1.25rem;color:var(--text-tertiary)">${e.length} Comment${e.length!==1?"s":""}</h4>
                    <div class="discuss-flex discuss-flex-col discuss-gap-6">
                        ${e.map(s=>this.renderComment(s)).join("")}
                    </div>
                </div>`:""}
            </div>
        `,this.container.querySelectorAll("form[data-parent]").forEach(s=>{s.addEventListener("submit",this.handleSubmit)}),this.container.querySelectorAll(".discuss-reply-tag").forEach(s=>{s.addEventListener("click",a=>{a.preventDefault();let r=a.currentTarget.getAttribute("href"),o=r.startsWith("#")?r.substring(1):r,n=document.getElementById(o);if(n){n.scrollIntoView({behavior:"smooth",block:"center"});let c=n.style.backgroundColor,l=this.darkSelector?!!document.querySelector(this.darkSelector):!1;n.style.backgroundColor=l?"var(--accent-surface)":"var(--brand-50)",n.style.borderRadius="8px",setTimeout(()=>{n.style.transition="background-color 500ms ease",n.style.backgroundColor=c,setTimeout(()=>{n.style.transition="",n.style.borderRadius=""},500)},1500)}})}),this.container.querySelectorAll(".discuss-reply-btn").forEach(s=>{s.addEventListener("click",a=>{let r=a.currentTarget.dataset.id,o=document.getElementById(`discuss-reply-form-${r}`);o&&o.classList.toggle("discuss-hidden")})});let i=s=>{let a=s.currentTarget.dataset.id,r=!1,o=document.getElementById(`discuss-collapse-target-${a}`);o&&(r=o.classList.toggle("discuss-hidden"));let n=document.getElementById(`discuss-children-${a}`);n&&(o?n.classList.toggle("discuss-hidden",r):r=n.classList.toggle("discuss-hidden"));let c=document.querySelector(`.discuss-collapse-btn[data-id="${a}"]`);if(c){let l=c.querySelector("svg");l&&(l.style.transform=r?"rotate(-90deg)":"rotate(0deg)")}};this.container.querySelectorAll(".discuss-collapse-btn, .discuss-collapse-line").forEach(s=>{s.addEventListener("click",i)}),this.container.querySelectorAll(".discuss-edit-btn").forEach(s=>{s.addEventListener("click",a=>{let r=parseInt(a.currentTarget.dataset.id,10);this._startInlineEdit(r)})}),this.container.querySelectorAll(".discuss-share-btn").forEach(s=>{s.addEventListener("click",async a=>{let r=a.currentTarget,o=r.dataset.id,n=`${window.location.origin}${window.location.pathname}#comment-${o}`;if(navigator.share){try{await navigator.share({title:document.title,url:n})}catch(c){if(c.name==="AbortError")return;await this.copyToClipboard(r,n)}return}await this.copyToClipboard(r,n)})})}async copyToClipboard(t,e){try{if(navigator.clipboard)await navigator.clipboard.writeText(e);else{window.prompt("Copy link:",e);return}t.innerHTML=`${f.share} <span>Copied!</span>`,setTimeout(()=>{t.innerHTML=`${f.share} <span>Share</span>`},2e3)}catch{window.prompt("Copy link:",e)}}getInitialsColor(t){let e=["#0d4891","#16a34a","#b45309","#1e40af","#dc2626","#6b21a8","#be185d","#0369a1"],i=0;for(let s=0;s<t.length;s++)i=t.charCodeAt(s)+((i<<5)-i);return e[Math.abs(i)%e.length]}getAvatarHtml(t){let e=t.name||"",i=p(e?e.charAt(0).toUpperCase():"U");return`
            <div style="width:100%;height:100%;background-color:${this.getInitialsColor(e)};display:flex;align-items:center;justify-content:center;color:white;font-weight:600;font-size:0.875rem;position:relative;overflow:hidden;border-radius:inherit;">
                ${i}
                ${t.avatar?`<img src="${p(t.avatar)}" alt="${p(e)}"
                     onerror="this.style.opacity='0';this.style.visibility='hidden'"
                     onload="this.style.opacity='1';this.style.visibility='visible'"
                     style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;visibility:hidden;transition:opacity 0.2s;" />`:""}
            </div>
        `}getAdminBadges(t){return""}getAdminTooltip(t){return""}getAdminControls(t){return""}getEditButton(t){return this.editTokens.has(t.id)?`<button class="discuss-action-btn discuss-edit-btn" data-id="${t.id}">${f.edit} <span>Edit</span></button>`:""}_startInlineEdit(t){let e=document.getElementById(`discuss-collapse-target-${t}`);if(!e)return;let i=e.querySelector(".discuss-comment-body"),s=e.querySelector(".discuss-flex.discuss-gap-2");if(!i||!s)return;let a=i.innerHTML,r=this._rawContent.get(t)||"",o=document.createElement("div");o.className="discuss-form-container";let n=document.createElement("textarea");n.className="discuss-form-textarea",n.value=r;let c=document.createElement("div");c.className="discuss-form-bottom",c.style.justifyContent="flex-end";let l=document.createElement("div");l.className="discuss-form-actions discuss-gap-2";let h=document.createElement("button");h.type="button",h.className="discuss-action-btn",h.textContent="Cancel";let u=document.createElement("button");u.type="button",u.className="discuss-btn discuss-btn-primary",u.textContent="Save",l.appendChild(h),l.appendChild(u),c.appendChild(l),o.appendChild(n),o.appendChild(c),i.innerHTML="",i.appendChild(o),s.style.display="none",n.focus(),n.setSelectionRange(n.value.length,n.value.length),u.addEventListener("click",()=>{this._saveEdit(t,n.value,u,i,s,a)}),h.addEventListener("click",()=>{i.innerHTML=a,s.style.display=""})}async _saveEdit(t,e,i,s,a,r){let o=this.editTokens.get(t);if(!(!o||!e.trim())){i.disabled=!0,i.textContent="Saving\u2026";try{let n=await fetch(`${this.serverUrl}/api/comments/${t}`,{method:"PATCH",headers:{"Content-Type":"application/json","X-Edit-Token":o},credentials:"include",body:JSON.stringify({content:e.trim()})});if(n.ok)this._rawContent.set(t,e.trim()),this.init();else{let c=await n.json();alert(c.error||"Failed to save edit."),i.disabled=!1,i.textContent="Save"}}catch(n){console.error("[Discuss]",n),alert("Network error. Please try again."),i.disabled=!1,i.textContent="Save"}}}renderComment(t,e,i,s){e=e||0;let a=t.is_pinned?'<span class="discuss-badge discuss-badge-info" style="margin-left:0.375rem">Pinned</span>':"",r=t.is_author?'<span class="discuss-badge discuss-badge-success" style="margin-left:0.375rem">Author</span>':"",o=t.edited_at?'<span style="font-size:0.8125rem;color:var(--text-muted)">(edited)</span>':"",n=new Date(t.created_at).toLocaleDateString(void 0,{year:"numeric",month:"short",day:"numeric"}),c=this.getAdminBadges(t),l=this.getAdminTooltip(t),h=this.getAdminControls(t),u=i?`<a href="#comment-${p(s)}" class="discuss-reply-tag"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m15 10 5 5-5 5"/><path d="M4 4v7a4 4 0 0 0 4 4h12"/></svg>${p(i)}</a>`:"",g=`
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
                `;let m=t.content;u&&(m.startsWith("<p>")?m=m.replace("<p>",`<p>${u}`):m=u+m);let C=t.children.length>0&&e<3?`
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
                        <span style="font-weight:600;font-size:0.875rem;color:var(--text-primary)">${p(t.name)}</span>
                        ${r}${a}${o}${c}${l}
                        <span style="color:var(--text-subtle);font-size:0.75rem">\xB7</span>
                        <span style="font-size:0.8125rem;color:var(--text-muted)">${n}</span>
                        ${g}
                    </div>
                    
                    <div id="discuss-collapse-target-${t.id}">
                        <div class="discuss-comment-body">${m}</div>
                        <div class="discuss-flex discuss-gap-2 discuss-items-center" style="flex-wrap:wrap">
                            <button class="discuss-action-btn discuss-reply-btn" data-id="${t.id}">
                                ${f.reply} <span>Reply</span>
                            </button>
                            <button class="discuss-action-btn discuss-share-btn" data-id="${t.id}">
                                ${f.share} <span>Share</span>
                            </button>
                            ${this.getEditButton(t)}
                            ${h}
                        </div>

                        <div class="discuss-hidden" id="discuss-reply-form-${t.id}" style="margin-top:1rem">
                            ${this.renderForm(t.id)}
                        </div>

                        ${e<3?y:""}
                    </div>
                </div>
            </div>
        `;return e<3?w:w+y}renderForm(t){let e=this.config.honeypot_question?`<input type="text" name="honeypot_answer_given" placeholder="${p(this.config.honeypot_question)}" style="display:none" tabindex="-1" autocomplete="off">`:"";return`
            <form data-parent="${t}" style="width:100%">
                <div class="discuss-form-container">
                    <textarea name="content" class="discuss-form-textarea" placeholder="${p(this.placeholder)}" required></textarea>
                    
                    <input type="text" name="honeypot_field" style="display:none" tabindex="-1" autocomplete="off">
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
        `}async handleSubmit(t){t.preventDefault();let e=t.target,i=e.dataset.parent,s=e.querySelector('[type="submit"]'),a=s.innerHTML;s.disabled=!0,s.innerHTML='<span class="discuss-spinner discuss-spinner-sm" style="margin-right:0.5rem"></span> Posting\u2026';let r={name:e.name.value.trim(),email:e.email.value.trim(),content:e.content.value.trim(),post_url:this.postUrl,parent_id:parseInt(i,10),honeypot_field:e.honeypot_field.value,honeypot_answer_given:e.honeypot_answer_given?e.honeypot_answer_given.value:void 0,...this.domainId?{domain_id:this.domainId}:{}};try{let o=await fetch(`${this.serverUrl}/api/comments`,{method:"POST",headers:{"Content-Type":"application/json"},credentials:"include",body:JSON.stringify(r)});if(o.ok){let n=await o.json();if(n.editToken&&this.editTokens.set(n.id,n.editToken),e.reset(),parseInt(i,10)!==0){let c=document.getElementById(`discuss-reply-form-${i}`);c&&c.classList.add("discuss-hidden")}this.init()}else{let n=await o.json();alert(n.error||"Failed to post comment.")}}catch(o){console.error("[Discuss]",o),alert("Network error. Please try again.")}finally{s.disabled=!1,s.innerHTML=a}}};window.DiscussWidget=$;function E(){let d=document.getElementById("discuss-comments");!d||d.dataset.isAdmin==="true"||d.__discussWidget||new $({container:d,darkSelector:d.dataset.darkSelector||null})}document.readyState==="loading"?document.addEventListener("DOMContentLoaded",E):E();})();
