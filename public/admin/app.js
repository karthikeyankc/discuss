const SPAM_DEFAULTS = [
    'casino','viagra','cialis','porn','xxx','adult','nude','naked',
    'free money','make money fast','click here','buy now','discount',
    'cheap','weight loss','diet pills','crypto','bitcoin','nft',
    'loan','payday','insurance','mortgage','refinance',
];

const app = {
    domains: [],
    currentDomainId: null,
    currentDomainName: null,
    currentPostUrl: null,
    currentInboxStatus: 'all',
    selectedComments: new Set(),
    blockedWords: [],
    currentUsername: null,

    // ── Init ───────────────────────────────────────────────────────────────

    async init() {
        // Avatars in the inbox and search fade in once they load, as they do in the widget.
        document.addEventListener('load', e => {
            if (e.target.matches?.('.discuss-avatar-img')) e.target.classList.add('discuss-avatar-loaded');
        }, true);
        document.getElementById('login-form').addEventListener('submit', this.handleLogin.bind(this));
        document.getElementById('add-domain-form').addEventListener('submit', this.handleAddDomain.bind(this));
        document.getElementById('settings-form').addEventListener('submit', this.handleSaveSettings.bind(this));

        document.addEventListener('click', e => {
            const menu = document.getElementById('user-menu');
            const dropdown = document.getElementById('user-dropdown');
            if (menu && !menu.contains(e.target) && dropdown?.style.visibility === 'visible') {
                dropdown.style.opacity = '0';
                dropdown.style.visibility = 'hidden';
                dropdown.style.transform = 'translateY(-4px)';
                dropdown.style.transition = 'opacity 150ms ease-in,transform 150ms ease-in,visibility 0ms 150ms';
                document.getElementById('user-menu-btn')?.setAttribute('aria-expanded', 'false');
            }
            const helpWrap = document.getElementById('help-menu-wrap');
            const helpPopover = document.getElementById('help-popover');
            if (helpWrap && !helpWrap.contains(e.target) && helpPopover?.style.display !== 'none') {
                helpPopover.style.display = 'none';
            }
        });

        const menuBtn = document.getElementById('menuBtn');
        const sidebarNav = document.getElementById('sidebarNav');
        const backdrop = document.getElementById('sidebarBackdrop');
        const toggleSidebar = () => {
            const open = sidebarNav.style.transform === 'translateX(0)';
            sidebarNav.style.transform = open ? '' : 'translateX(0)';
            backdrop.style.display = open ? 'none' : 'block';
        };
        if (menuBtn) menuBtn.addEventListener('click', toggleSidebar);
        if (backdrop) backdrop.addEventListener('click', toggleSidebar);

        window.addEventListener('popstate', () => {
            const section = this._pathSection();
            if (section) this.showSection(section, false);
        });

        fetch('/api/version').then(r => r.ok ? r.json() : null).then(v => {
            const el = document.getElementById('sidebar-version');
            if (!el || !v?.version) return;
            el.textContent = `v${v.version}`;

            const newerThan = (a, b) => {
                const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
                for (let i = 0; i < 3; i++) { if ((pa[i]||0) !== (pb[i]||0)) return (pa[i]||0) > (pb[i]||0); }
                return false;
            };
            const checkUpdate = (latest) => {
                if (!latest || !newerThan(latest, v.version)) return;
                const link = document.getElementById('update-link');
                const text = document.getElementById('update-text');
                if (link) link.style.display = 'flex';
                if (text) text.textContent = `v${latest} available`;
            };

            const cached = sessionStorage.getItem('discuss-latest-version');
            if (cached) {
                checkUpdate(cached);
            } else {
                fetch('https://api.github.com/repos/KarthikeyanKC/discuss/releases/latest')
                    .then(r => r.ok ? r.json() : null)
                    .then(data => {
                        const latest = data?.tag_name?.replace(/^v/, '');
                        if (latest) sessionStorage.setItem('discuss-latest-version', latest);
                        checkUpdate(latest);
                    })
                    .catch(() => {});
            }
        });

        try {
            const res = await fetch('/api/admin/domains');
            if (res.ok) {
                this.domains = await res.json();
                this.showSection(this._pathSection() || 'overview');
                fetch('/api/admin/me').then(r => r.ok ? r.json() : null).then(me => { if (me) this.setUser(me.username); });
                this.refreshPendingBadge();
            } else {
                this.showSection('login');
            }
        } catch {
            this.showSection('login');
        }
    },

    setUser(username) {
        this.currentUsername = username;
        const parts    = username.trim().split(/\s+/);
        const initials = parts.length >= 2
            ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
            : username.slice(0, 2).toUpperCase();
        const avatar   = document.getElementById('user-avatar');
        const header   = document.getElementById('user-dropdown-name');
        const divider  = document.getElementById('user-dropdown-divider');
        if (avatar)  { avatar.dataset.initials = initials; }
        if (header)  { header.textContent  = username; header.style.display  = 'block'; }
        if (divider) { divider.style.display = 'block'; }
    },

    toggleUserMenu() {
        const dropdown = document.getElementById('user-dropdown');
        const btn      = document.getElementById('user-menu-btn');
        const isOpen   = btn.getAttribute('aria-expanded') === 'true';
        if (isOpen) {
            dropdown.style.opacity = '0';
            dropdown.style.visibility = 'hidden';
            dropdown.style.transform = 'translateY(-4px)';
        } else {
            dropdown.style.opacity = '1';
            dropdown.style.visibility = 'visible';
            dropdown.style.transform = 'translateY(0)';
        }
        btn.setAttribute('aria-expanded', !isOpen);
    },

    _pathSection() {
        const parts = window.location.pathname.replace(/\/$/, '').split('/');
        if (parts.includes('settings')) {
            const dIdx = parts.indexOf('domains');
            if (dIdx !== -1) this.currentDomainId = parseInt(parts[dIdx + 1]);
            const sIdx = parts.indexOf('settings');
            this._pendingSettingsTab = parts[sIdx + 1] || null;
            this._pendingPlugin = parts[sIdx + 2] ? decodeURIComponent(parts[sIdx + 2]) : null;
            return 'settings';
        }
        if (parts.includes('comments')) {
            const dIdx = parts.indexOf('domains');
            const pIdx = parts.indexOf('posts');
            if (dIdx !== -1 && pIdx !== -1) {
                this.currentDomainId = parts[dIdx + 1];
                this.currentPostUrl = decodeURIComponent(parts[pIdx + 1]);
            }
            return 'comments';
        }
        if (parts.includes('posts')) {
            const dIdx = parts.indexOf('domains');
            if (dIdx !== -1) this.currentDomainId = parts[dIdx + 1];
            return 'posts';
        }
        if (parts.includes('domains')) return 'domains';
        if (parts.includes('inbox'))   return 'inbox';
        if (parts.includes('overview')) return 'overview';
        return null;
    },

    toggleHelpMenu(e) {
        e.stopPropagation();
        const popover = document.getElementById('help-popover');
        if (popover) popover.style.display = popover.style.display === 'none' ? 'block' : 'none';
    },

    showSection(sectionId, pushHistory = true) {
        document.getElementById('login-section').classList.add('hidden');
        document.getElementById('app-shell').classList.add('hidden');
        ['overview', 'inbox', 'domains', 'posts', 'comments', 'settings'].forEach(s => {
            document.getElementById(`${s}-section`)?.classList.add('hidden');
        });

        if (sectionId === 'login') {
            document.getElementById('login-section').classList.remove('hidden');
        } else {
            document.getElementById('app-shell').classList.remove('hidden');
            // settings-section is revealed by loadSettings() after the fetch resolves
            // to prevent stale data flashing while the request is in-flight
            if (sectionId !== 'settings') {
                document.getElementById(`${sectionId}-section`)?.classList.remove('hidden');
            }

            if (pushHistory) {
                let path = `/admin/${sectionId}`;
                if (sectionId === 'posts' && this.currentDomainId)
                    path = `/admin/domains/${this.currentDomainId}/posts`;
                else if (sectionId === 'comments' && this.currentDomainId && this.currentPostUrl)
                    path = `/admin/domains/${this.currentDomainId}/posts/${encodeURIComponent(this.currentPostUrl)}/comments`;
                else if (sectionId === 'settings' && this.currentDomainId)
                    path = `/admin/domains/${this.currentDomainId}/settings`;
                // A settings address can go deeper, to a tab or a plugin. Keep it.
                const deeper = sectionId === 'settings' && location.pathname.startsWith(`${path}/`);
                if (!deeper) history.pushState(null, '', path);
            }

            ['overview', 'inbox', 'domains'].forEach(id => {
                document.getElementById(`nav-${id}`)?.classList.remove('active');
            });
            const navMap = { overview: 'overview', inbox: 'inbox', domains: 'domains', posts: 'domains', comments: 'domains', settings: 'domains' };
            document.getElementById(`nav-${navMap[sectionId]}`)?.classList.add('active');

            if (window.innerWidth < 768) {
                document.getElementById('sidebarNav').style.transform = '';
                document.getElementById('sidebarBackdrop').style.display = 'none';
            }

            if (sectionId === 'overview')  this.loadStats();
            if (sectionId === 'inbox')     { this.loadInbox(); this._updateInboxTabIndicator(this.currentInboxStatus); }
            if (sectionId === 'domains')   this.loadDomains();
            if (sectionId === 'posts')     this.loadPosts();
            if (sectionId === 'comments')  this.loadComments();
            if (sectionId === 'settings')  this.loadSettings();
        }

        if (window.lucide) lucide.createIcons();
    },

    // ── Toast ──────────────────────────────────────────────────────────────

    showToast(message, type = 'success', duration = 3500) {
        const container = document.getElementById('toast-container');
        const el = document.createElement('div');
        el.className = `toast toast-${type}`;
        // Messages can carry text from elsewhere, such as an SMTP server's reply, so they're never parsed as HTML.
        const text = document.createElement('span');
        text.textContent = message;
        const close = Object.assign(document.createElement('button'), { className: 'toast-close', textContent: '×' });
        close.setAttribute('aria-label', 'Dismiss');
        el.append(text, close);
        el.querySelector('.toast-close').addEventListener('click', () => dismiss());
        container.appendChild(el);

        requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('toast-in')));

        const dismiss = () => {
            el.classList.remove('toast-in');
            el.addEventListener('transitionend', () => el.remove(), { once: true });
        };
        setTimeout(dismiss, duration);
    },

    // ── Confirm modal ──────────────────────────────────────────────────────

    showConfirm({ title = 'Are you sure?', message, confirmLabel = 'Confirm', isDanger = true }) {
        return new Promise(resolve => {
            const modal  = document.getElementById('confirm-modal');
            const okBtn  = document.getElementById('confirm-modal-ok');
            const canBtn = document.getElementById('confirm-modal-cancel');

            document.getElementById('confirm-modal-title').textContent = title;
            document.getElementById('confirm-modal-body').textContent  = message;
            okBtn.textContent  = confirmLabel;
            okBtn.className    = `btn ${isDanger ? 'btn-danger' : 'btn-primary'}`;
            modal.classList.add('open');

            const cleanup = result => {
                modal.classList.remove('open');
                okBtn.removeEventListener('click', onOk);
                canBtn.removeEventListener('click', onCancel);
                modal.removeEventListener('click', onBackdrop);
                resolve(result);
            };
            const onOk      = () => cleanup(true);
            const onCancel  = () => cleanup(false);
            const onBackdrop = e => { if (e.target === e.currentTarget) cleanup(false); };

            okBtn.addEventListener('click', onOk, { once: true });
            canBtn.addEventListener('click', onCancel, { once: true });
            modal.addEventListener('click', onBackdrop);
        });
    },

    // ── Stats ──────────────────────────────────────────────────────────────

    async loadStats() {
        try {
            const res = await fetch('/api/admin/stats');
            if (!res.ok) return;
            const s = await res.json();
            document.getElementById('stat-total').textContent    = s.total_comments;
            document.getElementById('stat-pending').textContent  = s.pending_comments;
            document.getElementById('stat-approved').textContent = s.approved_comments;
            document.getElementById('stat-domains').textContent  = s.domain_count;

            const cta = document.getElementById('overview-cta');
            if (s.pending_comments > 0) {
                document.getElementById('overview-cta-text').textContent =
                    `${s.pending_comments} comment${s.pending_comments !== 1 ? 's' : ''} pending review.`;
                cta.classList.remove('hidden');
                if (window.lucide) lucide.createIcons();
            } else {
                cta.classList.add('hidden');
            }
        } catch (err) { console.error(err); }
    },

    async refreshPendingBadge() {
        try {
            const res = await fetch('/api/admin/stats');
            if (!res.ok) return;
            const { pending_comments } = await res.json();
            const sidebar = document.getElementById('sidebar-pending-badge');
            const inbox   = document.getElementById('inbox-pending-badge');
            if (pending_comments > 0) {
                sidebar.textContent = pending_comments;
                inbox.textContent   = pending_comments;
                sidebar.classList.remove('hidden');
                inbox.classList.remove('hidden');
            } else {
                sidebar.classList.add('hidden');
                inbox.classList.add('hidden');
            }
        } catch (err) { console.error(err); }
    },

    _esc(s) {
        return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    },

    // ── Renderer (shared avatar/tooltip logic from DiscussAdminWidget) ────
    _initRenderer() {
        if (!this._renderer) {
            // Use the widget prototype so getAvatarHtml, getInitialsColor, getAdminTooltip
            // are available without constructing a full widget (which triggers init/fetch).
            this._renderer = Object.create(window.DiscussWidget.prototype);
        }
    },

    // ── Search (inline within Comments section) ────────────────────────────

    searchQuery: '',
    _searchTimer: null,

    onInboxSearch(value) {
        clearTimeout(this._searchTimer);
        const q = value.trim();
        if (q.length < 2) {
            if (this.searchQuery) {
                this.searchQuery = '';
                this._exitSearchMode();
                this.loadInbox();
            }
            return;
        }
        this._searchTimer = setTimeout(() => this.runSearch(q), 300);
    },

    _enterSearchMode() {
        document.getElementById('inbox-tabs').style.display = 'none';
        document.getElementById('inbox-select-row').style.display = 'none';
        document.getElementById('bulk-bar').style.display = 'none';
        this.selectedComments.clear();
    },

    _exitSearchMode() {
        document.getElementById('inbox-tabs').style.display = '';
        document.getElementById('inbox-select-row').style.display = '';
    },

    async runSearch(q) {
        this.searchQuery = q;
        this._initRenderer();
        this._enterSearchMode();
        const list = document.getElementById('inbox-list');
        list.innerHTML = '<div style="padding:2rem;text-align:center;color:var(--text-muted)"><span class="spinner spinner-md"></span></div>';
        try {
            const res = await fetch(`/api/admin/search?q=${encodeURIComponent(q)}`);
            if (!res.ok) throw new Error();
            const comments = await res.json();
            if (comments.length === 0) {
                list.innerHTML = `<div style="padding:3rem;text-align:center;color:var(--text-muted)">
                    <p style="font-size:0.9375rem">No results for "<strong>${this._esc(q)}</strong>"</p>
                </div>`;
                return;
            }
            list.innerHTML = `
                <p style="font-size:0.8125rem;color:var(--text-muted);margin-bottom:0.25rem">${comments.length} result${comments.length !== 1 ? 's' : ''}</p>
                <div>${comments.map(c => this._buildSearchCard(c)).join('')}</div>`;
            if (window.lucide) lucide.createIcons();
        } catch {
            list.innerHTML = '<p style="color:var(--danger-fg);padding:1rem">Search failed. Please try again.</p>';
        }
    },

    _buildSearchCard(c) {
        return this._buildCommentCard(c, { showCheckbox: false, onApprove: `app.searchSetApproval(${c.id},`, onDelete: `app.searchDeleteOne(${c.id})` });
    },

    async searchSetApproval(id, approve) {
        try {
            const res = await fetch(`/api/admin/comments/${id}/approve`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ is_approved: approve }),
            });
            if (res.ok) {
                this.showToast(approve ? 'Comment approved.' : 'Comment unapproved.');
                this.refreshPendingBadge();
                this.runSearch(this.searchQuery);
            } else { this.showToast('Failed to update comment.', 'error'); }
        } catch { this.showToast('Network error.', 'error'); }
    },

    async searchDeleteOne(id) {
        const confirmed = await this.showConfirm({ title: 'Delete comment?', message: 'This comment will be permanently removed. This cannot be undone.', confirmLabel: 'Delete', isDanger: true });
        if (!confirmed) return;
        try {
            const res = await fetch(`/api/admin/comments/${id}`, { method: 'DELETE' });
            if (res.ok) {
                this.showToast('Comment deleted.');
                this.refreshPendingBadge();
                this.runSearch(this.searchQuery);
            } else { this.showToast('Failed to delete comment.', 'error'); }
        } catch { this.showToast('Network error.', 'error'); }
    },

    // ── Inbox ──────────────────────────────────────────────────────────────

    async loadInbox(status) {
        if (status !== undefined) this.currentInboxStatus = status;
        this.selectedComments.clear();
        document.getElementById('bulk-bar').style.display = 'none';
        document.getElementById('inbox-select-all').checked = false;
        if (this.searchQuery) {
            this.searchQuery = '';
            const inp = document.getElementById('inbox-search');
            if (inp) inp.value = '';
            this._exitSearchMode();
        }

        this._initRenderer();

        const list = document.getElementById('inbox-list');
        list.innerHTML = '<div style="padding:3rem;text-align:center;color:var(--text-muted)"><span class="spinner spinner-md"></span></div>';

        try {
            const res = await fetch(`/api/admin/comments?status=${this.currentInboxStatus}`);
            if (!res.ok) return;
            const comments = await res.json();

            if (comments.length === 0) {
                const msgs = {
                    all:     { icon: 'message-circle', title: 'No comments yet', desc: 'Comments will appear here once visitors start engaging with your content.' },
                    pending: { icon: 'check-circle',   title: 'All caught up!',  desc: 'There are no comments pending review.' },
                    spam:    { icon: 'shield-check',   title: 'No spam',         desc: 'Comments a spam plugin flags, or that you mark as spam, land here.' },
                };
                const m = msgs[this.currentInboxStatus] || msgs.all;
                list.innerHTML = `
                    <div class="empty-state">
                        <div style="margin-bottom:1rem;color:var(--text-muted)"><i data-lucide="${m.icon}" style="width:2.5rem;height:2.5rem"></i></div>
                        <div class="empty-title">${m.title}</div>
                        <p class="empty-desc">${m.desc}</p>
                    </div>`;
                if (window.lucide) lucide.createIcons();
                return;
            }

            list.innerHTML = comments.map(c => this.renderInboxItem(c)).join('');
            if (window.lucide) lucide.createIcons();
        } catch (err) {
            console.error(err);
            list.innerHTML = '<div style="padding:2rem;text-align:center;color:var(--danger-fg)">Failed to load comments.</div>';
        }
    },

    switchInboxTab(status) {
        this.currentInboxStatus = status;
        document.querySelectorAll('#inbox-tabs .tab').forEach(tab => {
            tab.classList.toggle('active', tab.dataset.status === status);
        });
        this._updateInboxTabIndicator(status);
        this.loadInbox(status);
    },

    _updateInboxTabIndicator(status) {
        requestAnimationFrame(() => {
            const indicator = document.getElementById('inbox-tab-indicator');
            const activeTab = document.querySelector(`#inbox-tabs .tab[data-status="${status}"]`);
            if (!indicator || !activeTab) return;
            indicator.style.left  = activeTab.offsetLeft + 'px';
            indicator.style.width = activeTab.offsetWidth + 'px';
        });
    },

    renderInboxItem(c) {
        return this._buildCommentCard(c, { showCheckbox: true, onApprove: `app.inboxSetApproval(${c.id},`, onDelete: `app.inboxDeleteOne(${c.id})` });
    },

    // Single card template shared by inbox and search results.
    // Avatar and email tooltip are delegated to DiscussAdminWidget prototype via this._renderer.
    _buildCommentCard(c, { showCheckbox, onApprove, onDelete }) {
        const avatarHtml = this._renderer.getAvatarHtml(c);
        const emailTip   = this._renderer.getAdminTooltip(c);
        const date = new Date(c.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
        const statusBadge = c.is_spam
            ? `<span class="badge badge-danger">Spam</span>`
            : c.is_approved ? '' : `<span class="badge badge-warning">Pending</span>`;
        const heldReason = !c.is_approved && c.moderation_reason
            ? `<div style="font-size:0.75rem;color:var(--text-muted);margin-bottom:0.5rem">${this._esc(c.moderation_reason)}</div>`
            : '';
        const fullUrl = this.postFullUrl(c.domain, c.post_url);
        const checkbox = showCheckbox
            ? `<input type="checkbox" class="comment-checkbox" value="${c.id}"
                      style="width:1rem;height:1rem;margin-top:0.375rem;flex-shrink:0;cursor:pointer;accent-color:var(--brand-600)"
                      onchange="app.onCheckboxChange(this)">`
            : '';

        return `
            <div class="inbox-item" id="inbox-item-${c.id}">
                ${checkbox}
                <div class="inbox-avatar" style="overflow:hidden">${avatarHtml}</div>
                <div style="flex:1;min-width:0">
                    <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.25rem">
                        <span style="font-weight:600;font-size:0.875rem;color:var(--text-primary)">${this._esc(c.name)}</span>
                        ${emailTip}
                        ${statusBadge}
                        <span class="badge badge-neutral">${this._esc(c.domain)}</span>
                        <span style="font-size:0.8125rem;color:var(--text-muted);margin-left:auto;white-space:nowrap">${date}</span>
                    </div>
                    <div class="inbox-excerpt">${c.content}</div>
                    ${heldReason}
                    <div style="font-size:0.75rem;color:var(--text-subtle);margin-bottom:0.625rem;display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap">
                        <a href="${this._esc(fullUrl)}" target="_blank" rel="noopener noreferrer" style="color:var(--text-subtle);text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0" onmouseover="this.style.textDecoration='underline'" onmouseout="this.style.textDecoration='none'">${this._esc(fullUrl)}</a>
                        <a href="#" style="color:var(--accent-fg);font-weight:500;white-space:nowrap;text-decoration:none;flex-shrink:0" onmouseover="this.style.textDecoration='underline'" onmouseout="this.style.textDecoration='none'" onclick="event.preventDefault();app.inboxViewThread(${Number(c.domain_id)}, ${this._esc(JSON.stringify(c.post_url))})">View thread →</a>
                    </div>
                    <div style="display:flex;gap:0.25rem;flex-wrap:wrap;align-items:center">
                        ${c.is_approved
                            ? `<button class="discuss-action-btn" onclick="${onApprove} 0)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg><span>Unapprove</span></button>`
                            : `<button class="discuss-action-btn" style="color:#16a34a" onclick="${onApprove} 1)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg><span>${c.is_spam ? 'Not spam' : 'Approve'}</span></button>`
                        }
                        ${c.is_spam ? '' : `<button class="discuss-action-btn" onclick="app.inboxMarkSpam(${c.id})"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m4.243 5.21 14.39 12.472"/></svg><span>Spam</span></button>`}
                        <div style="width:1px;height:12px;background:var(--border-subtle);margin:0 0.25rem"></div>
${c.is_spam ? '' : `                        <button class="discuss-action-btn" onclick="app.inboxTogglePin(${c.id}, ${c.is_pinned})">
                            ${c.is_pinned
                                ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/><line x1="2" x2="22" y1="2" y2="22"/></svg><span>Unpin</span>`
                                : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg><span>Pin</span>`
                            }
                        </button>`}
                        <button class="discuss-action-btn" onclick="app.inboxToggleEdit(${c.id})">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4Z"/></svg>
                            <span>Edit</span>
                        </button>
                        <button class="discuss-action-btn" style="color:#ef4444" onclick="${onDelete}">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>
                            <span>Delete</span>
                        </button>
                    </div>
                    <div id="inbox-edit-form-${c.id}" style="display:none;margin-top:0.75rem;padding:1rem;border:1px solid var(--border-subtle);border-radius:var(--radius-md);background:var(--surface-inset)">
                        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;margin-bottom:0.75rem">
                            <div><label class="label">Name</label><input type="text" id="inbox-edit-name-${c.id}" class="input" value="${this._esc(c.name)}"></div>
                            <div><label class="label">Email</label><input type="email" id="inbox-edit-email-${c.id}" class="input" value="${this._esc(c.email)}"></div>
                        </div>
                        <div style="margin-bottom:0.75rem">
                            <label class="label">Content (Markdown)</label>
                            <textarea id="inbox-edit-content-${c.id}" rows="4" class="input textarea">${this._esc(c.content_raw)}</textarea>
                        </div>
                        <div style="display:flex;gap:0.5rem">
                            <button class="btn btn-primary btn-sm" onclick="app.inboxSaveEdit(${c.id})">Save</button>
                            <button class="btn btn-ghost btn-sm" onclick="app.inboxToggleEdit(${c.id})">Cancel</button>
                        </div>
                    </div>
                </div>
            </div>`;
    },

    onCheckboxChange(checkbox) {
        const id = parseInt(checkbox.value);
        if (checkbox.checked) {
            this.selectedComments.add(id);
            document.getElementById(`inbox-item-${id}`)?.classList.add('selected');
        } else {
            this.selectedComments.delete(id);
            document.getElementById(`inbox-item-${id}`)?.classList.remove('selected');
        }
        this.updateBulkBar();
        const all = document.querySelectorAll('.comment-checkbox');
        document.getElementById('inbox-select-all').checked =
            all.length > 0 && all.length === this.selectedComments.size;
    },

    toggleSelectAll(checked) {
        this.selectedComments.clear();
        document.querySelectorAll('.comment-checkbox').forEach(cb => {
            cb.checked = checked;
            const id = parseInt(cb.value);
            if (checked) this.selectedComments.add(id);
            document.getElementById(`inbox-item-${id}`)?.classList.toggle('selected', checked);
        });
        this.updateBulkBar();
    },

    updateBulkBar() {
        const bar = document.getElementById('bulk-bar');
        const n = this.selectedComments.size;
        bar.style.display = n > 0 ? 'flex' : 'none';
        if (n > 0) document.getElementById('bulk-count').textContent = `${n} selected`;
    },

    async handleBulkAction(action) {
        const ids = [...this.selectedComments];
        if (!ids.length) return;
        const n = ids.length;
        const confirmed = await this.showConfirm({
            title: `${action === 'delete' ? 'Delete' : 'Approve'} ${n} comment${n !== 1 ? 's' : ''}?`,
            message: action === 'delete'
                ? `This will permanently remove ${n} comment${n !== 1 ? 's' : ''}. This cannot be undone.`
                : `Mark ${n} comment${n !== 1 ? 's' : ''} as approved.`,
            confirmLabel: action === 'delete' ? 'Delete' : 'Approve',
            isDanger: action === 'delete',
        });
        if (!confirmed) return;

        try {
            await Promise.all(ids.map(id =>
                action === 'delete'
                    ? fetch(`/api/admin/comments/${id}`, { method: 'DELETE' })
                    : fetch(`/api/admin/comments/${id}/approve`, {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ is_approved: 1 }),
                    })
            ));
            this.showToast(`${n} comment${n !== 1 ? 's' : ''} ${action === 'delete' ? 'deleted' : 'approved'}.`);
            this.loadInbox();
            this.refreshPendingBadge();
        } catch (err) {
            console.error(err);
            this.showToast('Something went wrong. Please try again.', 'error');
        }
    },

    async inboxSetApproval(id, approve) {
        try {
            const res = await fetch(`/api/admin/comments/${id}/approve`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ is_approved: approve }),
            });
            if (res.ok) {
                this.showToast(approve ? 'Comment approved.' : 'Comment unapproved.');
                this.loadInbox();
                this.refreshPendingBadge();
            } else {
                this.showToast('Failed to update comment.', 'error');
            }
        } catch { this.showToast('Network error.', 'error'); }
    },

    async inboxMarkSpam(id) {
        try {
            const res = await fetch(`/api/admin/comments/${id}/spam`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ is_spam: 1 }),
            });
            if (res.ok) {
                this.showToast('Marked as spam.');
                this.loadInbox();
                this.refreshPendingBadge();
            } else {
                this.showToast('Failed to update comment.', 'error');
            }
        } catch { this.showToast('Network error.', 'error'); }
    },

    async inboxDeleteOne(id) {
        const confirmed = await this.showConfirm({
            title: 'Delete comment?',
            message: 'This comment will be permanently removed. This cannot be undone.',
            confirmLabel: 'Delete',
            isDanger: true,
        });
        if (!confirmed) return;
        try {
            const res = await fetch(`/api/admin/comments/${id}`, { method: 'DELETE' });
            if (res.ok) {
                this.showToast('Comment deleted.');
                this.loadInbox();
                this.refreshPendingBadge();
            } else {
                this.showToast('Failed to delete comment.', 'error');
            }
        } catch { this.showToast('Network error.', 'error'); }
    },

    inboxViewThread(domainId, postUrl) {
        this.currentDomainId = domainId;
        this.currentPostUrl  = postUrl;
        this.showSection('comments');
    },

    async inboxTogglePin(id, isPinned) {
        try {
            const res = await fetch(`/api/admin/comments/${id}/pin`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ is_pinned: isPinned ? 0 : 1 }),
            });
            if (res.ok) {
                this.showToast(isPinned ? 'Comment unpinned.' : 'Comment pinned.');
                this.loadInbox();
            } else {
                this.showToast('Failed to update pin.', 'error');
            }
        } catch { this.showToast('Network error.', 'error'); }
    },

    inboxToggleEdit(id) {
        const form = document.getElementById(`inbox-edit-form-${id}`);
        if (!form) return;
        form.style.display = form.style.display === 'none' ? 'block' : 'none';
    },

    async inboxSaveEdit(id) {
        const name    = document.getElementById(`inbox-edit-name-${id}`)?.value.trim();
        const email   = document.getElementById(`inbox-edit-email-${id}`)?.value.trim();
        const content = document.getElementById(`inbox-edit-content-${id}`)?.value.trim();
        if (!name || !content) return this.showToast('Name and content are required.', 'error');
        try {
            const res = await fetch(`/api/admin/comments/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email, content }),
            });
            if (res.ok) {
                this.showToast('Comment updated.');
                this.loadInbox();
            } else {
                this.showToast('Failed to save edit.', 'error');
            }
        } catch { this.showToast('Network error.', 'error'); }
    },

    // ── Auth ───────────────────────────────────────────────────────────────

    async handleLogin(e) {
        e.preventDefault();
        const btn = e.target.querySelector('[type="submit"]');
        btn.disabled = true;
        btn.textContent = 'Logging in…';
        try {
            const res = await fetch('/api/admin/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    username: document.getElementById('login-username').value,
                    password: document.getElementById('login-password').value,
                }),
            });
            if (res.ok) {
                const data = await res.json();
                this.showSection('overview');
                this.setUser(data.username);
                this.refreshPendingBadge();
            } else {
                this.showToast('Invalid username or password.', 'error');
            }
        } catch { this.showToast('Network error. Please try again.', 'error'); }
        finally { btn.disabled = false; btn.textContent = 'Login'; }
    },

    async logout() {
        await fetch('/api/admin/logout', { method: 'POST' });
        this.currentUsername = null;
        history.replaceState(null, '', '/admin');
        this.showSection('login');
    },

    // ── Domains ────────────────────────────────────────────────────────────

    getDomainName(id) {
        return this.domains.find(d => d.id == id)?.domain || id;
    },

    async loadDomains() {
        try {
            const res = await fetch('/api/admin/domains');
            if (!res.ok) return this.logout();
            this.domains = await res.json();
            const tbody = document.getElementById('domains-tbody');
            tbody.innerHTML = '';

            if (this.domains.length === 0) {
                tbody.innerHTML = `<tr><td colspan="4">
                    <div class="empty-state">
                        <div style="margin-bottom:1rem;color:var(--text-muted)"><i data-lucide="globe" style="width:2rem;height:2rem"></i></div>
                        <div class="empty-title">No domains yet</div>
                        <p class="empty-desc">Click <strong>+ Add Domain</strong> to register your first site and start collecting comments.</p>
                    </div>
                </td></tr>`;
                if (window.lucide) lucide.createIcons();
                return;
            }

            this.domains.forEach(d => {
                const tr = document.createElement('tr');
                tr.style.cursor = 'pointer';
                tr.onclick = e => { if (!e.target.closest('button')) this.selectDomain(d.id, d.domain); };
                const pending = d.pending_count > 0
                    ? `<span class="badge badge-warning" style="margin-left:0.5rem">${d.pending_count} pending</span>` : '';
                tr.innerHTML = `
                    <td class="font-medium">${this._esc(d.domain)}${pending}</td>
                    <td style="color:var(--text-secondary)">${this._esc(d.site_name)}</td>
                    <td style="color:var(--text-tertiary)">${d.total_count || 0}</td>
                    <td class="text-right" style="white-space:nowrap">
                        <button onclick="app.openSettings(${d.id})" class="btn btn-ghost btn-sm">
                            <i data-lucide="settings"></i> Settings
                        </button>
                    </td>`;
                tbody.appendChild(tr);
            });
            if (window.lucide) lucide.createIcons();
        } catch (err) { console.error(err); }
    },

    // A link to a thread. Like the server's threadLink(), a key that would point
    // at another site links to the site's home page instead.
    postFullUrl(domain, pathname) {
        if (!domain) return pathname;
        const scheme = (domain === 'localhost' || domain.startsWith('localhost:')) ? 'http' : 'https';
        const root = `${scheme}://${domain}/`;
        try {
            if (typeof pathname === 'string' && pathname.startsWith('/')) {
                const url = new URL(pathname, root);
                if (url.origin === new URL(root).origin) return url.href;
            }
        } catch {}
        return root;
    },

    selectDomain(id, name) {
        this.currentDomainId = id;
        this.currentDomainName = name;
        this.showSection('posts');
    },

    showAddDomainForm() {
        const panel = document.getElementById('add-domain-panel');
        panel.classList.remove('hidden');
        document.getElementById('domain-name').focus();
        if (window.lucide) lucide.createIcons();
    },

    hideAddDomainForm() {
        document.getElementById('add-domain-panel').classList.add('hidden');
        document.getElementById('add-domain-form').reset();
    },

    async handleAddDomain(e) {
        e.preventDefault();
        const btn = e.target.querySelector('[type="submit"]');
        btn.disabled = true;
        try {
            const res = await fetch('/api/admin/domains', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    domain: document.getElementById('domain-name').value.trim(),
                    site_name: document.getElementById('domain-site-name').value.trim(),
                    honeypot_question: document.getElementById('domain-hq').value.trim(),
                }),
            });
            if (res.ok) {
                this.hideAddDomainForm();
                this.loadDomains();
                this.showToast('Domain added successfully.');
            } else {
                const data = await res.json();
                this.showToast(data.error || 'Failed to add domain.', 'error');
            }
        } catch { this.showToast('Network error. Please try again.', 'error'); }
        finally { btn.disabled = false; }
    },

    // ── Plugins ─────────────────────────────────────────────────────────────
    // The Plugins tab lists every plugin this server has, and each installed
    // plugin gets a page of its own at /admin/domains/:id/settings/plugins/:name.

    _pluginEl(tag, props = {}, children = []) {
        const node = Object.assign(document.createElement(tag), props);
        node.append(...children);
        return node;
    },

    _pluginBase() {
        return `/admin/domains/${document.getElementById('settings-domain-id').value}/settings/plugins`;
    },

    async loadPlugins() {
        const list = document.getElementById('plugins-list');
        const open = this._pendingPlugin;
        this._pendingPlugin = null;
        list.textContent = 'Loading plugins…';
        document.getElementById('plugin-page').classList.add('hidden');
        list.classList.remove('hidden');
        try {
            const res = await fetch(`/api/admin/domains/${document.getElementById('settings-domain-id').value}/plugins`);
            if (!res.ok) throw new Error();
            this.plugins = (await res.json()).plugins;
        } catch {
            list.textContent = "Couldn't load the plugins.";
            return;
        }
        const plugin = open && this.plugins.find(p => p.name === open && p.installed);
        if (plugin) this.renderPluginPage(plugin);
        else this.renderPluginDirectory();
    },

    _pluginIcon(p, size = 'md') {
        const tile = this._pluginEl('div', { className: `plugin-icon plugin-icon-${size}` });
        tile.setAttribute('aria-hidden', 'true');
        if (p.icon) {
            tile.classList.add('plugin-icon-image');
            tile.append(this._pluginEl('img', { src: p.icon, alt: '', width: 96, height: 96 }));
        } else {
            // No icon of its own: initials on a gradient picked from the plugin's name.
            const { h1, h2 } = this._pluginHues(p.name);
            const words = p.title.split(/[\s_-]+/).filter(Boolean);
            tile.textContent = (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 1)).toUpperCase();
            tile.classList.add('plugin-icon-initials');
            tile.style.background = `linear-gradient(135deg, hsl(${h1} 62% 46%), hsl(${h2} 68% 34%))`;
        }
        return tile;
    },

    // Two hues from a plugin's name, so the same plugin always gets the same colours.
    _pluginHues(name) {
        let hash = 2166136261;
        for (const ch of name) hash = Math.imul(hash ^ ch.codePointAt(0), 16777619) >>> 0;
        const h1 = hash % 360;
        return { hash, h1, h2: (h1 + 40 + (hash >>> 9) % 80) % 360 };
    },

    // A header for a plugin without a banner of its own: one of four patterns, in its colours.
    _pluginPattern(name) {
        const { hash, h1, h2 } = this._pluginHues(name);
        const bg = `hsl(${h1} 60% 42%)`, ink = `hsl(${h2} 75% 70%)`, soft = `hsl(${h2} 70% 58%)`;
        const patterns = [
            `<pattern id="p" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="12" cy="12" r="2.5" fill="${ink}" opacity=".55"/></pattern>`,
            `<pattern id="p" width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="10" height="28" fill="${soft}" opacity=".45"/></pattern>`,
            `<pattern id="p" width="60" height="60" patternUnits="userSpaceOnUse"><circle cx="30" cy="30" r="26" fill="none" stroke="${ink}" stroke-width="2" opacity=".4"/><circle cx="30" cy="30" r="14" fill="none" stroke="${ink}" stroke-width="2" opacity=".4"/></pattern>`,
            `<pattern id="p" width="80" height="24" patternUnits="userSpaceOnUse"><path d="M0 12 Q20 0 40 12 T80 12" fill="none" stroke="${ink}" stroke-width="2.5" opacity=".5"/></pattern>`,
        ];
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg}"/><stop offset="1" stop-color="hsl(${h2} 65% 30%)"/></linearGradient>${patterns[(hash >>> 3) % patterns.length]}</defs><rect width="1200" height="400" fill="url(#g)"/><rect width="1200" height="400" fill="url(#p)"/></svg>`;
        return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    },

    _pluginBadges(p) {
        const el = this._pluginEl.bind(this);
        const badges = [p.official
            ? el('span', { className: 'badge badge-info', textContent: 'Official' })
            : el('span', { className: 'badge badge-neutral', textContent: 'Community' })];
        if (p.stage) badges.push(el('span', { className: 'badge badge-warning', textContent: p.stage[0].toUpperCase() + p.stage.slice(1) }));
        if (p.error) badges.push(el('span', { className: 'badge badge-danger', textContent: 'Not running' }));
        else if (p.needsSetup) badges.push(el('span', { className: 'badge badge-warning', textContent: 'Needs setup' }));
        else if (p.enabled) badges.push(el('span', { className: 'badge badge-success', textContent: 'On' }));
        else if (p.installed) badges.push(el('span', { className: 'badge badge-neutral', textContent: 'Off' }));
        return badges;
    },

    _pluginByline(p) {
        if (!p.author?.name && !p.license) return null;
        const line = this._pluginEl('p', { className: 'plugin-byline' });
        if (p.author?.name) {
            line.append('by ', p.author.url
                ? this._pluginEl('a', { href: p.author.url, target: '_blank', rel: 'noopener noreferrer', textContent: p.author.name })
                : p.author.name);
        }
        if (p.license) line.append(p.author?.name ? ` · ${p.license}` : p.license);
        return line;
    },

    _pluginHelp(p) {
        if (!p.homepage) return null;
        return this._pluginEl('a', { className: 'btn btn-ghost btn-sm', href: p.homepage, target: '_blank', rel: 'noopener noreferrer', textContent: 'Help ↗' });
    },

    renderPluginDirectory() {
        const el = this._pluginEl.bind(this);
        const list = document.getElementById('plugins-list');
        document.getElementById('plugin-page').classList.add('hidden');
        document.getElementById('plugins-intro').classList.remove('hidden');
        list.classList.remove('hidden');
        list.replaceChildren();
        if (!this.plugins.length) {
            list.append(el('p', { className: 'field-help-text', style: 'display:block', textContent: 'This server has no plugins yet. Plugin developers can load their own with DISCUSS_PLUGIN_DEV.' }));
            return;
        }
        for (const p of this.plugins) {
            const card = el('article', { className: 'plugin-card' });
            card.setAttribute('aria-label', p.title);
            const title = el('div', { className: 'plugin-title' }, [
                el('h3', { textContent: p.title }),
                p.version ? el('span', { className: 'plugin-version', textContent: p.version }) : '',
            ]);
            card.append(el('div', { className: 'plugin-head' }, [this._pluginIcon(p), el('div', {}, [title, el('div', { className: 'plugin-badges' }, this._pluginBadges(p))])]));
            card.append(el('p', { className: 'plugin-desc', textContent: p.description }));
            const byline = this._pluginByline(p);
            if (byline) card.append(byline);
            if (p.error) card.append(el('div', { className: 'alert alert-danger', textContent: p.error }));

            const actions = el('div', { className: 'plugin-actions' });
            const help = this._pluginHelp(p);
            if (help) actions.append(help);
            if (p.installed) {
                const settings = el('button', { type: 'button', className: 'btn btn-secondary btn-sm', textContent: 'Settings' });
                settings.addEventListener('click', () => this.openPlugin(p.name));
                const remove = el('button', { type: 'button', className: 'btn btn-ghost btn-sm plugin-uninstall', textContent: 'Uninstall' });
                remove.addEventListener('click', () => this.uninstallPlugin(p.name));
                actions.append(remove, settings);
            } else {
                const install = el('button', { type: 'button', className: 'btn btn-primary btn-sm', textContent: 'Install', disabled: Boolean(p.error) });
                install.addEventListener('click', () => this.installPlugin(p.name, install));
                actions.append(install);
            }
            card.append(actions);
            list.append(card);
        }
        if (window.lucide) lucide.createIcons();
    },

    openPlugin(name) {
        const p = this.plugins.find(x => x.name === name);
        if (!p) return;
        history.pushState(null, '', `${this._pluginBase()}/${encodeURIComponent(name)}`);
        this.renderPluginPage(p);
    },

    closePlugin() {
        history.pushState(null, '', this._pluginBase());
        this.renderPluginDirectory();
    },

    renderPluginPage(p) {
        const el = this._pluginEl.bind(this);
        const page = document.getElementById('plugin-page');
        document.getElementById('plugins-list').classList.add('hidden');
        document.getElementById('plugins-intro').classList.add('hidden');
        page.classList.remove('hidden');
        page.replaceChildren();

        const back = el('button', { type: 'button', className: 'btn btn-ghost btn-sm plugin-back', textContent: '← All plugins' });
        back.addEventListener('click', () => this.closePlugin());
        page.append(back);
        if (p.banner) {
            page.append(el('img', { className: 'plugin-banner', src: p.banner, alt: '', width: 1200, height: 400 }));
        } else {
            const banner = el('div', { className: 'plugin-banner plugin-banner-pattern' });
            banner.setAttribute('aria-hidden', 'true');
            banner.style.backgroundImage = this._pluginPattern(p.name);
            page.append(banner);
        }

        const heading = el('div', { className: 'plugin-title' }, [
            el('h2', { textContent: p.title }),
            p.version ? el('span', { className: 'plugin-version', textContent: p.version }) : '',
        ]);
        const help = this._pluginHelp(p);
        page.append(el('div', { className: 'plugin-head plugin-page-head' }, [
            this._pluginIcon(p, 'lg'),
            el('div', { style: 'flex:1;min-width:0' }, [heading, el('div', { className: 'plugin-badges' }, this._pluginBadges(p)), this._pluginByline(p) || '']),
            help || '',
        ]));
        page.append(el('p', { className: 'section-desc', style: 'margin-top:0.75rem', textContent: p.description }));
        if (p.error) page.append(el('div', { className: 'alert alert-danger', style: 'margin-bottom:1.5rem', textContent: p.error }));

        const checkbox = (id, label, checked) => {
            const input = el('input', { type: 'checkbox', className: 'checkbox-input', id, checked });
            const box = el('span', { className: 'checkbox-box' });
            box.setAttribute('aria-hidden', 'true');
            box.innerHTML = '<svg class="checkbox-icon" viewBox="0 0 12 12"><path d="M2.5 6.5 5 9l4.5-6"/></svg>';
            return { input, node: el('label', { className: 'checkbox-label', htmlFor: id }, [input, box, label]) };
        };
        const section = (title, children, danger = false) => el('section', { className: 'settings-section' }, [
            el('h3', { className: danger ? 'plugin-section-title plugin-section-danger' : 'plugin-section-title', textContent: title }),
            ...children,
        ]);

        const toggle = checkbox(`plugin-${p.name}-enabled`, 'On for this site', p.enabled);
        const statusHelp = p.needsSetup ? 'Fill in the required settings below, then turn it on.' : 'Turning it off keeps its settings.';
        page.append(section('Status', [el('div', { className: 'field-group' }, [toggle.node, el('p', { className: 'field-help-text', textContent: statusHelp })])]));

        // Settings are grouped under their section's heading, in the order the manifest lists them.
        const fields = [];
        const groups = new Map();
        for (const s of p.settings) {
            const name = s.section || 'Settings';
            if (!groups.has(name)) groups.set(name, []);
            const fid = `plugin-${p.name}-${s.key}`;
            let input, node;
            if (s.type === 'boolean') {
                ({ input, node } = checkbox(fid, s.label || s.key, Boolean(s.value)));
                node = el('div', { className: 'field-group' }, [node]);
            } else {
                if (s.type === 'select') {
                    input = el('select', { className: 'input', id: fid });
                    for (const o of s.options) {
                        const value = o.value ?? o;
                        input.append(el('option', { value, textContent: o.label ?? o, selected: value === s.value }));
                    }
                } else {
                    input = el('input', { className: 'input', id: fid, type: s.type === 'secret' ? 'password' : 'text', autocomplete: 'off' });
                    if (s.type !== 'secret') input.value = s.value ?? '';
                }
                const label = el('label', { className: 'label', htmlFor: fid }, [s.label || s.key]);
                if (s.required) label.append(el('span', { className: 'plugin-required', textContent: ' (required)' }));
                let control = input;
                // A saved secret is never sent back. Show that one is saved, and let it be replaced.
                if (s.type === 'secret' && s.isSet) {
                    const saved = '••••••••••••';
                    input.value = saved;
                    input.disabled = true;
                    input.dataset.saved = 'true';
                    const replace = el('button', { type: 'button', className: 'btn btn-secondary', textContent: 'Replace' });
                    replace.addEventListener('click', () => {
                        const editing = input.disabled;
                        input.disabled = !editing;
                        input.value = editing ? '' : saved;
                        input.dataset.saved = String(!editing);
                        replace.textContent = editing ? 'Cancel' : 'Replace';
                        if (editing) input.focus();
                    });
                    control = el('div', { className: 'plugin-secret' }, [input, replace]);
                }
                node = el('div', { className: 'field-group' }, [label, control]);
            }
            if (s.help) node.append(el('p', { className: 'field-help-text', textContent: s.help }));
            groups.get(name).push(node);
            fields.push({ s, input });
        }
        for (const [name, nodes] of groups) page.append(section(name, nodes));

        const save = el('button', { type: 'button', className: 'btn btn-primary', textContent: 'Save', disabled: Boolean(p.error) });
        save.addEventListener('click', () => this.savePlugin(p.name, toggle.input.checked, fields, save));
        page.append(el('div', { className: 'settings-section' }, [save]));

        const remove = el('button', { type: 'button', className: 'btn btn-danger btn-sm', textContent: 'Uninstall' });
        remove.addEventListener('click', () => this.uninstallPlugin(p.name));
        page.append(section('Uninstall', [el('div', { className: 'plugin-danger' }, [
            el('p', { textContent: `Removes ${p.title} from this site and deletes its settings, including saved keys.` }),
            remove,
        ])], true));

        if (window.lucide) lucide.createIcons();
    },

    async _pluginRequest(name, method, body) {
        const res = await fetch(`/api/admin/domains/${document.getElementById('settings-domain-id').value}/plugins/${encodeURIComponent(name)}`, {
            method,
            headers: body ? { 'Content-Type': 'application/json' } : {},
            body: body ? JSON.stringify(body) : undefined,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
        this.plugins = data.plugins;
        return data;
    },

    _pluginTitle(name) {
        return this.plugins?.find(x => x.name === name)?.title || name;
    },

    _rerenderNote(data, name, enabled = true) {
        if (!data.rerendering) return '';
        return ` This site's comments are being re-rendered ${enabled ? 'with' : 'without'} ${name}.`;
    },

    async installPlugin(name, btn) {
        if (btn) btn.disabled = true;
        try {
            const data = await this._pluginRequest(name, 'POST');
            const p = this.plugins.find(x => x.name === name);
            this.showToast(`${p?.title || name} installed.${p?.needsSetup ? ' Finish setting it up to turn it on.' : this._rerenderNote(data, p?.title || name)}`);
            this.openPlugin(name);
        } catch (err) {
            this.showToast(err.message, 'error');
            if (btn) btn.disabled = false;
        }
    },

    async uninstallPlugin(name) {
        const title = this._pluginTitle(name);
        const confirmed = await this.showConfirm({
            title: `Uninstall ${title}?`,
            message: `${title} stops working on this site, and its settings, including saved keys, are deleted.`,
            confirmLabel: 'Uninstall',
            isDanger: true,
        });
        if (!confirmed) return;
        try {
            const data = await this._pluginRequest(name, 'DELETE');
            this.showToast(`${title} uninstalled.${this._rerenderNote(data, 'the remaining plugins')}`);
            if (location.pathname !== this._pluginBase()) history.pushState(null, '', this._pluginBase());
            this.renderPluginDirectory();
        } catch (err) {
            this.showToast(err.message, 'error');
        }
    },

    async savePlugin(name, enabled, fields, btn) {
        const settings = {};
        for (const { s, input } of fields) {
            if (input.dataset.saved === 'true') continue; // a saved secret that wasn't replaced is kept
            settings[s.key] = s.type === 'boolean' ? input.checked : input.value;
        }
        btn.disabled = true;
        try {
            const data = await this._pluginRequest(name, 'PUT', { enabled, settings });
            this.renderPluginPage(this.plugins.find(x => x.name === name));
            this.showToast(`Saved.${this._rerenderNote(data, this._pluginTitle(name), enabled)}`);
        } catch (err) {
            this.showToast(err.message, 'error');
            btn.disabled = false;
        }
    },

    // ── Import ──────────────────────────────────────────────────────────────

    resetImport() {
        document.getElementById('import-result').classList.add('hidden');
        document.getElementById('import-run-btn').classList.add('hidden');
    },

    async sendImport(write) {
        const file = document.getElementById('import-file').files[0];
        if (!file) {
            this.showToast('Choose an export file first.', 'error');
            return null;
        }
        const id = document.getElementById('settings-domain-id').value;
        const params = new URLSearchParams({
            author_email: document.getElementById('import-author-email').value.trim(),
            keep_emails: document.getElementById('import-keep-emails').checked ? '1' : '0',
            write: write ? '1' : '0',
        });
        const res = await fetch(`/api/admin/domains/${id}/import?${params}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/xml' },
            body: file,
        });
        if (res.status === 413) {
            throw new Error("The file is too big for your server to accept. Discuss takes exports up to 50 MB. If you're behind Nginx, raise client_max_body_size for the import address (see Importing comments in the README).");
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'The import stopped. Import the same file again to finish it, and the comments already imported will be skipped.');
        return data;
    },

    importSummary(s, write) {
        const count = (n, one, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
        const skipped = { spam: ['spam comment'], deleted: ['deleted comment'], pingbacks: ['pingback or trackback', 'pingbacks and trackbacks'],
            'without a thread': ['comment without a page', 'comments without a page'], 'without a page address': ['comment without a page address', 'comments without a page address'],
            empty: ['empty comment'], 'without a date': ['comment without a date', 'comments without a date'] };
        const lines = [`This ${s.format === 'disqus' ? 'Disqus' : 'WordPress'} export has ${count(s.found, 'comment')}.`];
        if (s.imported) {
            lines.push(`${write ? 'Imported' : 'Ready to import'} ${count(s.imported, 'comment')} on ${count(s.threads, 'page')}, ${s.replies.toLocaleString()} of them ${s.replies === 1 ? 'a reply' : 'replies'}.`);
            if (s.pending) lines.push(`${s.pending.toLocaleString()} of them ${s.pending === 1 ? 'waits' : 'wait'} for your approval in Comments, as before.`);
        } else {
            lines.push('There is nothing new to import.');
        }
        if (s.alreadyImported) lines.push(`${count(s.alreadyImported, 'comment was', 'comments were')} imported before and stay as they are.`);
        for (const [why, n] of Object.entries(s.skipped)) {
            const [one, many] = skipped[why] || [why];
            lines.push(`${write ? 'Left out' : 'Leaving out'} ${count(n, one, many)}.`);
        }
        if (s.movedUp) lines.push(`${count(s.movedUp, 'reply', 'replies')} to a comment that's left out ${write ? 'moved' : (s.movedUp === 1 ? 'moves' : 'move')} up to the nearest comment above.`);
        return lines;
    },

    showImportResult(lines) {
        const box = document.getElementById('import-result');
        box.replaceChildren(...lines.map(line => {
            const p = document.createElement('p');
            p.style.margin = '0';
            p.textContent = line;
            return p;
        }));
        box.classList.remove('hidden');
    },

    async checkImport() {
        const btn = document.getElementById('import-check-btn');
        btn.disabled = true;
        this.resetImport();
        try {
            const summary = await this.sendImport(false);
            if (!summary) return;
            this.showImportResult(this.importSummary(summary, false));
            if (summary.imported) {
                const run = document.getElementById('import-run-btn');
                run.textContent = `Import ${summary.imported.toLocaleString()} comment${summary.imported === 1 ? '' : 's'}`;
                run.classList.remove('hidden');
            }
        } catch (err) {
            this.showImportResult([err.message]);
        } finally {
            btn.disabled = false;
        }
    },

    async runImport() {
        const btn = document.getElementById('import-run-btn');
        btn.disabled = true;
        try {
            const summary = await this.sendImport(true);
            if (!summary) return;
            btn.classList.add('hidden');
            this.showImportResult(this.importSummary(summary, true));
            this.showToast(`Imported ${summary.imported.toLocaleString()} comment${summary.imported === 1 ? '' : 's'}.`);
        } catch (err) {
            this.showImportResult([err.message]);
        } finally {
            btn.disabled = false;
        }
    },

    async exportDomain() {
        const id = this.currentDomainId;
        const d = this.domains.find(d => d.id == id);
        try {
            const res = await fetch(`/api/admin/comments?domain_id=${id}`);
            if (!res.ok) return this.showToast('Export failed.', 'error');
            const comments = await res.json();
            const blob = new Blob([JSON.stringify(comments, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${d?.domain || 'comments'}-export.json`;
            a.click();
            URL.revokeObjectURL(url);
        } catch { this.showToast('Export failed.', 'error'); }
    },

    async deleteDomain(id) {
        const d = this.domains.find(d => d.id === id);
        const confirmed = await this.showConfirm({
            title: 'Delete domain?',
            message: `This will permanently remove "${d?.domain || 'this domain'}" and all its comments. This cannot be undone.`,
            confirmLabel: 'Delete',
            isDanger: true,
        });
        if (!confirmed) return;
        try {
            const res = await fetch(`/api/admin/domains/${id}`, { method: 'DELETE' });
            if (res.ok) {
                this.loadDomains();
                this.showToast('Domain deleted.');
            } else {
                this.showToast('Failed to delete domain.', 'error');
            }
        } catch { this.showToast('Network error. Please try again.', 'error'); }
    },

    // ── Settings Page ──────────────────────────────────────────────────────

    // ── Blocked-words tag input ────────────────────────────────────────────

    initBlockedWordsInput() {
        const field = document.getElementById('blocked-words-field');
        if (!field || field._bwBound) return;
        field._bwBound = true;

        field.addEventListener('keydown', e => {
            if (e.key === 'Enter' || e.key === ',') {
                e.preventDefault();
                this._commitBlockedWord(field);
            } else if (e.key === 'Backspace' && field.value === '' && this.blockedWords.length) {
                this.blockedWords.pop();
                this._renderBlockedTags();
            }
        });

        field.addEventListener('blur', () => this._commitBlockedWord(field));

        field.addEventListener('paste', e => {
            e.preventDefault();
            const text = (e.clipboardData || window.clipboardData).getData('text');
            text.split(/[\s,]+/).forEach(w => {
                const clean = w.trim().toLowerCase();
                if (clean) { this.blockedWords.push(clean); }
            });
            this.blockedWords = [...new Set(this.blockedWords)];
            this._renderBlockedTags();
        });
    },

    _commitBlockedWord(field) {
        const raw = field.value.trim().toLowerCase().replace(/,+$/, '');
        if (raw && !this.blockedWords.includes(raw)) {
            this.blockedWords.push(raw);
            this._renderBlockedTags();
        }
        field.value = '';
    },

    _removeBlockedWord(word) {
        this.blockedWords = this.blockedWords.filter(w => w !== word);
        this._renderBlockedTags();
        document.getElementById('blocked-words-field')?.focus();
    },

    _renderBlockedTags() {
        const container = document.getElementById('blocked-words-input');
        const field = document.getElementById('blocked-words-field');
        if (!container || !field) return;

        container.querySelectorAll('.bw-tag').forEach(el => el.remove());

        this.blockedWords.forEach(word => {
            const tag = document.createElement('span');
            tag.className = 'bw-tag';
            const remove = Object.assign(document.createElement('button'), { type: 'button', textContent: '×' });
            remove.setAttribute('aria-label', `Remove ${word}`);
            remove.addEventListener('click', () => this._removeBlockedWord(word));
            tag.append(word, remove);
            container.insertBefore(tag, field);
        });

        field.placeholder = this.blockedWords.length ? '' : 'Type a word and press Enter…';
    },

    openSettings(id) {
        this.currentDomainId = id;
        this.showSection('settings');
    },

    async loadSettings() {
        const id = this.currentDomainId;
        if (!id) return this.showSection('domains');

        try {
            const res = await fetch(`/api/admin/domains/${id}`);
            if (!res.ok) return this.showSection('domains');
            const d = await res.json();

            document.getElementById('settings-domain-id').value       = d.id;
            document.getElementById('import-file').value = '';
            this.resetImport();
            document.getElementById('settings-domain').value           = d.domain;
            document.getElementById('settings-site-name').value        = d.site_name;
            document.getElementById('settings-allowed-origins').value  = d.allowed_origins || '';
            document.getElementById('settings-hq').value               = d.honeypot_question || '';
            document.getElementById('settings-breadcrumb-domain').textContent = d.domain;

            const domainMeta = this.domains.find(x => x.id == id);
            const count = domainMeta?.total_count ?? 0;
            document.getElementById('export-count-note').textContent = `This domain has ${count.toLocaleString()} comment${count !== 1 ? 's' : ''}.`;

            const color = d.primary_color || '#2563eb';
            document.getElementById('settings-color-picker').value = color;
            document.getElementById('settings-color-hex').value    = color;
            this._applyColorPreview(color);
            this._updateA11y(color);
            this._updateEmbedSnippet(d.domain, color);

            // Blocked words — seed with saved words, or defaults if none set
            try {
                this.blockedWords = d.blocked_words ? JSON.parse(d.blocked_words) : [...SPAM_DEFAULTS];
            } catch { this.blockedWords = [...SPAM_DEFAULTS]; }
            this.initBlockedWordsInput();
            this._renderBlockedTags();

            // SMTP / Notifications
            document.getElementById('settings-smtp-host').value         = d.smtp_host || '';
            document.getElementById('settings-smtp-port').value         = d.smtp_port || 587;
            document.getElementById('settings-smtp-secure').checked     = !!d.smtp_secure;
            document.getElementById('settings-smtp-user').value         = d.smtp_user || '';
            document.getElementById('settings-smtp-from').value         = d.smtp_from || '';
            document.getElementById('settings-smtp-from-address').value = d.smtp_from_address || '';
            document.getElementById('settings-notify-email').value      = d.notify_email || '';
            document.getElementById('settings-notify-on-comment').checked = !!d.notify_on_comment;
            document.getElementById('settings-notify-on-reply').checked   = !!d.notify_on_reply;
            document.getElementById('settings-hold-for-review').checked   = !!d.hold_for_review;
            document.getElementById('settings-notify-commenters').checked = d.notify_commenters !== 0;
            document.getElementById('settings-smtp-allow-insecure').checked = !!d.smtp_allow_insecure;
            this._smtpPassSetSavedState(!!d.smtp_pass_set);

            // Reset to General tab and reveal
            const tab = this._pendingSettingsTab;
            this._pendingSettingsTab = null;
            this.switchSettingsTab(document.querySelector(`#settings-tabs .tab[data-stab="${tab}"]`) ? tab : 'general', { remember: false });
            document.getElementById('settings-section').classList.remove('hidden');
        } catch (err) {
            console.error(err);
            this.showToast('Failed to load settings.', 'error');
            this.showSection('domains');
        }
    },

    onColorPickerInput(hex) {
        document.getElementById('settings-color-hex').value = hex;
        this._applyColorPreview(hex);
        this._updateA11y(hex);
        const domain = document.getElementById('settings-domain').value.trim();
        this._updateEmbedSnippet(domain, hex);
    },

    onColorHexInput(raw) {
        const hex = raw.startsWith('#') ? raw : '#' + raw;
        if (/^#[0-9a-fA-F]{6}$/.test(hex)) {
            document.getElementById('settings-color-hex').value = hex;
            document.getElementById('settings-color-picker').value = hex;
            this._applyColorPreview(hex);
            this._updateA11y(hex);
            const domain = document.getElementById('settings-domain').value.trim();
            this._updateEmbedSnippet(domain, hex);
        }
    },

    _applyColorPreview(hex) {
        const el = document.getElementById('settings-color-preview');
        if (el) el.style.background = hex;
    },

    // WCAG 2.1 relative luminance → contrast ratio of white text on hex bg
    _wcagContrast(hex) {
        const [r, g, b] = hex.replace('#','').match(/.{2}/g).map(h => parseInt(h, 16) / 255);
        const lin = v => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
        return (1.05) / (L + 0.05); // contrast of white (#fff) against hex
    },

    // Simplified APCA Lc (positive = dark bg, light text)
    _apcaLc(hex) {
        const [r, g, b] = hex.replace('#','').match(/.{2}/g).map(h => parseInt(h, 16) / 255);
        const sRGB = v => Math.pow(v, 2.2);
        const Ybg = 0.2126 * sRGB(r) + 0.7152 * sRGB(g) + 0.0722 * sRGB(b);
        const Ytxt = 1.0; // white
        const Lc = (Math.pow(Ytxt, 0.56) - Math.pow(Ybg, 0.57)) * 1.14 * 100;
        return Math.abs(Lc);
    },

    _updateA11y(hex) {
        if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return;
        const wcag = this._wcagContrast(hex);
        const apca = this._apcaLc(hex);
        const container = document.getElementById('settings-a11y');
        const inner     = document.getElementById('settings-a11y-inner');

        const wcagAA  = wcag >= 4.5;
        const wcagAAA = wcag >= 7.0;
        const apcaOk  = apca >= 60;

        const pill = (label, ok, title) =>
            `<span title="${title}" style="display:inline-flex;align-items:center;gap:0.25rem;padding:0.2rem 0.5rem;border-radius:var(--radius-sm);font-size:0.6875rem;font-weight:600;letter-spacing:0.01em;background:${ok ? '#dcfce7' : '#fee2e2'};color:${ok ? '#15803d' : '#b91c1c'}">
                <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${ok ? '<polyline points="20 6 9 17 4 12"/>' : '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'}</svg>
                ${label}
            </span>`;

        inner.innerHTML =
            pill(`WCAG AA (${wcag.toFixed(1)}:1)`,  wcagAA,  'White text on this background — requires ≥4.5:1 for normal text') +
            pill(`WCAG AAA (${wcag.toFixed(1)}:1)`, wcagAAA, 'Enhanced contrast — requires ≥7:1') +
            pill(`APCA Lc ${apca.toFixed(0)}`,      apcaOk,  'APCA perceptual contrast — Lc ≥60 recommended for UI components');

        container.style.display = 'block';
    },

    _updateEmbedSnippet(domain, hex) {
        const origin = window.location.origin;
        // The widget finds its server from its own src and its colour from the
        // site's settings, so the snippet needs no options. A colour changed in
        // the dashboard then reaches every page without pasting the snippet again.
        const snippet = `<!-- Discuss comment widget -->
<link rel="stylesheet" href="${origin}/client.css">
<div id="discuss-comments"></div>
<script async src="${origin}/client.js"><\/script>`;
        const pre = document.getElementById('settings-embed-snippet');
        if (pre) pre.textContent = snippet;
    },

    async copyEmbedSnippet() {
        const pre = document.getElementById('settings-embed-snippet');
        const btn = document.getElementById('settings-copy-btn');
        if (!pre || !btn) return;
        try {
            await navigator.clipboard.writeText(pre.textContent);
            btn.innerHTML = '<i data-lucide="check"></i> Copied!';
            if (window.lucide) lucide.createIcons();
            setTimeout(() => {
                btn.innerHTML = '<i data-lucide="copy"></i> Copy';
                if (window.lucide) lucide.createIcons();
            }, 2000);
        } catch {
            this.showToast('Could not copy to clipboard.', 'error');
        }
    },

    async handleSaveSettings(e) {
        e.preventDefault();
        const id  = document.getElementById('settings-domain-id').value;
        const btn = e.target.querySelector('[type="submit"]');
        btn.disabled = true;
        const rawHex = document.getElementById('settings-color-hex').value.trim();
        const hex = rawHex.startsWith('#') ? rawHex : '#' + rawHex;
        try {
            // Commit any partially-typed word still in the input field
            this._commitBlockedWord(document.getElementById('blocked-words-field'));

            const res = await fetch(`/api/admin/domains/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    domain:              document.getElementById('settings-domain').value.trim(),
                    site_name:           document.getElementById('settings-site-name').value.trim(),
                    allowed_origins:     document.getElementById('settings-allowed-origins').value,
                    honeypot_question:   document.getElementById('settings-hq').value.trim(),
                    primary_color:       /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : null,
                    blocked_words:       this.blockedWords,
                    smtp_host:           document.getElementById('settings-smtp-host').value.trim(),
                    smtp_port:           parseInt(document.getElementById('settings-smtp-port').value, 10) || 587,
                    smtp_secure:         document.getElementById('settings-smtp-secure').checked,
                    smtp_user:           document.getElementById('settings-smtp-user').value.trim(),
                    smtp_pass:           document.getElementById('settings-smtp-pass').value,
                    smtp_from:           document.getElementById('settings-smtp-from').value.trim(),
                    smtp_from_address:   document.getElementById('settings-smtp-from-address').value.trim(),
                    notify_email:        document.getElementById('settings-notify-email').value.trim(),
                    notify_on_comment:   document.getElementById('settings-notify-on-comment').checked,
                    notify_on_reply:     document.getElementById('settings-notify-on-reply').checked,
                    hold_for_review:     document.getElementById('settings-hold-for-review').checked,
                    notify_commenters:   document.getElementById('settings-notify-commenters').checked,
                    smtp_allow_insecure: document.getElementById('settings-smtp-allow-insecure').checked,
                }),
            });
            if (res.ok) {
                // Refresh local cache and re-populate SMTP fields
                const updated = await fetch(`/api/admin/domains/${id}`);
                if (updated.ok) {
                    const d = await updated.json();
                    const idx = this.domains.findIndex(x => x.id == id);
                    if (idx !== -1) this.domains[idx] = { ...this.domains[idx], ...d };
                    // Refresh SMTP UI state without re-running the full loadSettings
                    document.getElementById('settings-smtp-host').value         = d.smtp_host || '';
                    document.getElementById('settings-smtp-port').value         = d.smtp_port || 587;
                    document.getElementById('settings-smtp-secure').checked     = !!d.smtp_secure;
                    document.getElementById('settings-smtp-user').value         = d.smtp_user || '';
                    document.getElementById('settings-smtp-from').value         = d.smtp_from || '';
                    document.getElementById('settings-smtp-from-address').value = d.smtp_from_address || '';
                    document.getElementById('settings-notify-email').value      = d.notify_email || '';
                    document.getElementById('settings-notify-on-comment').checked = !!d.notify_on_comment;
                    document.getElementById('settings-notify-on-reply').checked   = !!d.notify_on_reply;
                    this._smtpPassSetSavedState(!!d.smtp_pass_set);
                }
                this.showToast('Settings saved.');
            } else {
                const data = await res.json();
                this.showToast(data.error || 'Failed to save settings.', 'error');
            }
        } catch { this.showToast('Network error. Please try again.', 'error'); }
        finally { btn.disabled = false; }
    },

    toggleSmtpPassVisibility() {
        const input = document.getElementById('settings-smtp-pass');
        const icon  = document.getElementById('smtp-pass-eye');
        const show  = input.type === 'password';
        input.type  = show ? 'text' : 'password';
        if (icon) { icon.setAttribute('data-lucide', show ? 'eye-off' : 'eye'); lucide.createIcons(); }
    },

    _smtpPassSetSavedState(isSet) {
        const saved  = document.getElementById('smtp-pass-saved');
        const edit   = document.getElementById('smtp-pass-edit');
        const cancel = document.getElementById('smtp-pass-cancel');
        const input  = document.getElementById('settings-smtp-pass');
        if (isSet) {
            saved.style.display = 'flex';
            saved.style.flexDirection = 'column';
            saved.classList.remove('hidden');
            edit.style.display  = 'none';
            cancel.classList.add('hidden');
            input.value = '';
        } else {
            saved.style.display = 'none';
            saved.classList.add('hidden');
            edit.style.display  = 'block';
            cancel.classList.add('hidden');
            input.value = '';
        }
    },

    smtpPassStartChange() {
        const saved  = document.getElementById('smtp-pass-saved');
        const edit   = document.getElementById('smtp-pass-edit');
        const cancel = document.getElementById('smtp-pass-cancel');
        saved.style.display = 'none';
        edit.style.display  = 'block';
        cancel.classList.remove('hidden');
        document.getElementById('settings-smtp-pass').focus();
    },

    smtpPassCancelChange() {
        this._smtpPassSetSavedState(true);
    },

    switchSettingsTab(tab, { remember = true } = {}) {
        // Each tab has its own address, so a reload or a shared link opens the same tab.
        if (remember && this.currentDomainId) {
            const base = `/admin/domains/${this.currentDomainId}/settings`;
            const path = tab === 'general' ? base : `${base}/${tab}`;
            if (location.pathname !== path) history.replaceState(null, '', path);
        }
        document.querySelectorAll('#settings-tabs .tab').forEach(t => {
            t.classList.toggle('active', t.dataset.stab === tab);
        });
        // Plugins and importing have their own buttons, so Save Changes would only confuse there.
        document.getElementById('settings-footer').style.display = tab === 'import' || tab === 'plugins' ? 'none' : 'flex';
        if (tab === 'plugins') this.loadPlugins();
        document.querySelectorAll('.settings-tab-panel').forEach(p => {
            p.classList.toggle('hidden', p.id !== `stab-${tab}`);
        });
        requestAnimationFrame(() => {
            const row = document.getElementById('settings-tabs');
            const activeTab  = document.querySelector(`#settings-tabs .tab[data-stab="${tab}"]`);
            activeTab?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            this._fadeSettingsTabs();
            if (!row.dataset.fadeBound) {
                row.dataset.fadeBound = 'true';
                row.addEventListener('scroll', () => this._fadeSettingsTabs(), { passive: true });
                window.addEventListener('resize', () => this._fadeSettingsTabs());
            }
            const indicator  = document.getElementById('settings-tab-indicator');
            if (!indicator || !activeTab) return;
            indicator.style.left  = activeTab.offsetLeft + 'px';
            indicator.style.width = activeTab.offsetWidth + 'px';
        });
    },

    // Fades the end of the tab row that has more tabs past it.
    _fadeSettingsTabs() {
        const row = document.getElementById('settings-tabs');
        if (!row) return;
        row.classList.toggle('fade-start', row.scrollLeft > 2);
        row.classList.toggle('fade-end', row.scrollLeft + row.clientWidth < row.scrollWidth - 2);
    },

    async previewEmail(type) {
        const id = document.getElementById('settings-domain-id').value;
        if (!id) return;
        const modal = document.getElementById('email-preview-modal');
        const frame = document.getElementById('email-preview-frame');
        frame.srcdoc = '<div style="font-family:sans-serif;padding:2rem;color:#94a3b8;text-align:center">Loading…</div>';
        frame.style.width = '600px';
        document.getElementById('preview-btn-desktop').style.color = 'var(--accent-fg)';
        document.getElementById('preview-btn-mobile').style.color  = '';
        modal.classList.add('open');
        if (window.lucide) lucide.createIcons();
        try {
            const res = await fetch(`/api/admin/domains/${id}/email-preview?type=${type}`, { credentials: 'same-origin' });
            const html = await res.text();
            frame.srcdoc = html;
        } catch {
            frame.srcdoc = '<div style="font-family:sans-serif;padding:2rem;color:#ef4444;text-align:center">Failed to load preview.</div>';
        }
    },

    closeEmailPreview() {
        document.getElementById('email-preview-modal').classList.remove('open');
        document.getElementById('email-preview-frame').srcdoc = '';
    },

    setEmailPreviewWidth(mode) {
        const frame  = document.getElementById('email-preview-frame');
        const mobile = mode === 'mobile';
        frame.style.width = mobile ? '375px' : '600px';
        document.getElementById('preview-btn-desktop').style.color = mobile ? '' : 'var(--accent-fg)';
        document.getElementById('preview-btn-mobile').style.color  = mobile ? 'var(--accent-fg)' : '';
    },

    async sendTestEmail() {
        const id = document.getElementById('settings-domain-id').value;
        if (!id) return;
        try {
            const res = await fetch(`/api/admin/domains/${id}/test-email`, { method: 'POST' });
            const data = await res.json();
            if (res.ok) this.showToast('Test email sent — check your inbox.');
            else this.showToast(data.error || 'Failed to send test email.', 'error');
        } catch {
            this.showToast('Network error. Please try again.', 'error');
        }
    },

    // ── Posts ──────────────────────────────────────────────────────────────

    async loadPosts() {
        if (!this.currentDomainId) return this.showSection('domains');
        const name = this.getDomainName(this.currentDomainId);
        this.currentDomainName = name;
        document.getElementById('posts-breadcrumb-domain').textContent  = name;
        document.getElementById('comments-breadcrumb-domain').textContent = name;

        const tbody = document.getElementById('posts-tbody');
        tbody.innerHTML = `<tr><td colspan="3" style="padding:3rem;text-align:center;color:var(--text-muted)"><span class="spinner spinner-md"></span></td></tr>`;

        try {
            const res = await fetch(`/api/admin/domains/${this.currentDomainId}/posts`);
            if (!res.ok) return this.showSection('domains');
            const { posts } = await res.json();
            tbody.innerHTML = '';

            if (posts.length === 0) {
                tbody.innerHTML = `<tr><td colspan="3">
                    <div class="empty-state">
                        <div style="margin-bottom:1rem;color:var(--text-muted)"><i data-lucide="file-text" style="width:2rem;height:2rem"></i></div>
                        <div class="empty-title">No posts yet</div>
                        <p class="empty-desc">Posts will appear here once visitors start leaving comments on <strong>${this._esc(name)}</strong>.</p>
                    </div>
                </td></tr>`;
                if (window.lucide) lucide.createIcons();
                return;
            }

            posts.forEach(p => {
                const tr = document.createElement('tr');
                tr.style.cursor = 'pointer';
                tr.onclick = () => this.selectPost(p.post_url);
                const postHref = this._esc(this.postFullUrl(this.currentDomainName, p.post_url));
                tr.innerHTML = `
                    <td class="font-medium truncate max-w-xs" title="${postHref}">
                        <a href="${postHref}" target="_blank" rel="noopener noreferrer" style="color:var(--accent-fg);text-decoration:none" onmouseover="this.style.textDecoration='underline'" onmouseout="this.style.textDecoration='none'" onclick="event.stopPropagation()">${postHref}</a>
                    </td>
                    <td style="color:var(--text-secondary)">${p.comment_count}</td>
                    <td class="text-sm" style="color:var(--text-tertiary)">${new Date(p.last_comment_at).toLocaleString()}</td>`;
                tbody.appendChild(tr);
            });
        } catch (err) { console.error(err); }
    },

    selectPost(postUrl) {
        this.currentPostUrl = postUrl;
        this.showSection('comments');
    },

    // ── Comments (post-specific moderation — threaded) ────────────────────

    async loadComments() {
        if (!this.currentDomainId || !this.currentPostUrl) return this.showSection('domains');
        const domainName = this.getDomainName(this.currentDomainId);
        this.currentDomainName = domainName;
        document.getElementById('comments-breadcrumb-domain').textContent = domainName;
        document.getElementById('comments-subtitle').textContent = `Post: ${this.currentPostUrl}`;
        const list = document.getElementById('comments-list');
        list.innerHTML = '<div id="discuss-comments"></div>';
        new window.DiscussWidget({
            container: document.getElementById('discuss-comments'),
            fetchUrl: `/api/admin/comments?domain_id=${this.currentDomainId}&post_url=${encodeURIComponent(this.currentPostUrl)}`,
            configUrl: `/api/admin/domains/${this.currentDomainId}/config`,
            serverUrl: window.location.origin,
            postUrl: this.currentPostUrl,
            domainId: this.currentDomainId,
        });
    },
};

window.app = app;
document.addEventListener('DOMContentLoaded', () => app.init());
