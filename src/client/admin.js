import { DiscussWidget } from './core.js';
import { ICONS } from './icons.js';
import { escapeHtml } from '../lib/escape-html.js';

export class DiscussAdminWidget extends DiscussWidget {
    constructor(options) {
        super(options);
        this.isAdmin = true;
    }

    getAdminBadges(c) {
        return !c.is_approved
            ? `<span class="discuss-badge discuss-badge-warning">Pending</span>`
            : '';
    }

    getAdminTooltip(c) {
        if (!c.email) return '';
        return `
            <span class="discuss-mod-email">
                ${ICONS.mail}
                <span class="discuss-mod-email-tip">${escapeHtml(c.email)}</span>
            </span>
        `;
    }

    getAdminControls(c) {
        // datetime-local shows local time, so fill it in local time.
        const when = new Date(c.created_at);
        const isoDate = new Date(when.getTime() - when.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

        return `
            <div class="discuss-mod-divider"></div>
            <button class="discuss-action-btn${c.is_approved ? '' : ' discuss-mod-approve'}"
                    onclick="window.DiscussWidgetInstance.toggleApprove(${c.id}, ${c.is_approved})">
                ${c.is_approved
                    ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg> <span>Unapprove</span>`
                    : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg> <span>Approve</span>`}
            </button>
            <button class="discuss-action-btn" onclick="window.DiscussWidgetInstance.togglePin(${c.id}, ${c.is_pinned})">
                ${c.is_pinned
                    ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/><line x1="2" x2="22" y1="2" y2="22"/></svg> <span>Unpin</span>`
                    : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg> <span>Pin</span>`}
            </button>
            <button class="discuss-action-btn" onclick="window.DiscussWidgetInstance.toggleEditForm(${c.id})">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4Z"/></svg>
                <span>Edit</span>
            </button>
            <button class="discuss-action-btn discuss-mod-delete"
                    onclick="window.DiscussWidgetInstance.deleteComment(${c.id})">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>
                <span>Delete</span>
            </button>

            <!-- Inline edit form -->
            <div id="discuss-edit-form-${c.id}" class="discuss-mod-form" hidden>
                <div class="discuss-mod-columns">
                    <div>
                        <label class="discuss-mod-label" for="discuss-edit-name-${c.id}">Name</label>
                        <input type="text" id="discuss-edit-name-${c.id}" class="discuss-mod-input"
                               value="${escapeHtml(c.name)}">
                    </div>
                    <div>
                        <label class="discuss-mod-label" for="discuss-edit-email-${c.id}">Email</label>
                        <input type="email" id="discuss-edit-email-${c.id}" class="discuss-mod-input"
                               value="${escapeHtml(c.email)}">
                    </div>
                </div>
                <div>
                    <label class="discuss-mod-label" for="discuss-edit-date-${c.id}">Published date</label>
                    <input type="datetime-local" id="discuss-edit-date-${c.id}" class="discuss-mod-input"
                           value="${isoDate}" data-original="${isoDate}">
                </div>
                <div>
                    <label class="discuss-mod-label" for="discuss-edit-content-${c.id}">Content (Markdown)</label>
                    <textarea id="discuss-edit-content-${c.id}" rows="5" class="discuss-mod-input">${escapeHtml(c.content_raw)}</textarea>
                </div>
                <div class="discuss-mod-actions">
                    <button class="discuss-action-btn discuss-mod-save"
                            onclick="window.DiscussWidgetInstance.saveEdit(${c.id})">Save</button>
                    <button class="discuss-action-btn"
                            onclick="window.DiscussWidgetInstance.toggleEditForm(${c.id})">Cancel</button>
                </div>
            </div>
        `;
    }

    toggleEditForm(id) {
        const form = document.getElementById(`discuss-edit-form-${id}`);
        if (!form) return;
        form.hidden = !form.hidden;
    }

    async saveEdit(id) {
        const name     = document.getElementById(`discuss-edit-name-${id}`)?.value.trim();
        const email    = document.getElementById(`discuss-edit-email-${id}`)?.value.trim();
        const content  = document.getElementById(`discuss-edit-content-${id}`)?.value;
        const dateInput = document.getElementById(`discuss-edit-date-${id}`);
        // The date is sent only when the moderator changed it, so a save never moves it.
        const created_at = dateInput?.value && dateInput.value !== dateInput.dataset.original
            ? new Date(dateInput.value).getTime() : null;

        if (!name || !content) {
            window.app?.showToast('Name and content are required.', 'error');
            return;
        }

        try {
            const res = await fetch(`/api/admin/comments/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email, content, created_at }),
            });
            if (!res.ok) {
                const d = await res.json();
                window.app?.showToast(d.error || 'Failed to save.', 'error');
                return;
            }
            const { content: rendered, avatar } = await res.json();

            // Update rendered body in-place
            const body = document.querySelector(`#comment-${id} .discuss-comment-body`);
            if (body) body.innerHTML = rendered;

            // Update displayed name
            const nameEl = document.querySelector(`#comment-${id} .discuss-comment-name`);
            if (nameEl) nameEl.textContent = name;

            // Update email tooltip
            const emailTip = document.querySelector(`#comment-${id} .discuss-mod-email-tip`);
            if (emailTip) emailTip.textContent = email;

            // Update avatar image so Gravatar reloads with the new email hash
            const avatarImg = document.querySelector(`#comment-${id} .discuss-avatar-img`);
            if (avatarImg && avatar) {
                avatarImg.classList.remove('discuss-avatar-loaded');
                avatarImg.src = avatar;
            }

            // Update displayed date
            if (created_at) {
                const dateEl = document.querySelector(`#comment-${id} .discuss-comment-date`);
                if (dateEl) dateEl.textContent = new Date(created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
            }

            this.toggleEditForm(id);
            window.app?.showToast('Comment updated.');
        } catch {
            window.app?.showToast('Network error.', 'error');
        }
    }

    async toggleApprove(id, currentStatus) {
        try {
            const res = await fetch(`/api/admin/comments/${id}/approve`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ is_approved: currentStatus ? 0 : 1 }),
            });
            if (res.ok) {
                const newStatus = currentStatus ? 0 : 1;
                const btn = document.querySelector(`.discuss-action-btn[onclick*="toggleApprove(${id},"]`);
                if (btn) {
                    btn.setAttribute('onclick', `window.DiscussWidgetInstance.toggleApprove(${id}, ${newStatus})`);
                    btn.classList.toggle('discuss-mod-approve', !newStatus);
                    if (newStatus) {
                        btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg> <span>Unapprove</span>`;
                        document.querySelector(`#comment-${id} .discuss-badge-warning`)?.remove();
                    } else {
                        btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg> <span>Approve</span>`;
                        const nameSpan = document.querySelector(`#comment-${id} .discuss-comment-name`);
                        nameSpan?.insertAdjacentHTML('afterend', `<span class="discuss-badge discuss-badge-warning">Pending</span>`);
                    }
                }
                window.app?.refreshPendingBadge();
            } else {
                window.app?.showToast('Failed to update status.', 'error');
            }
        } catch { window.app?.showToast('Network error.', 'error'); }
    }

    async togglePin(id, currentStatus) {
        try {
            const res = await fetch(`/api/admin/comments/${id}/pin`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ is_pinned: currentStatus ? 0 : 1 }),
            });
            if (res.ok) {
                const newStatus = currentStatus ? 0 : 1;
                const btn = document.querySelector(`.discuss-action-btn[onclick*="togglePin(${id},"]`);
                if (btn) {
                    btn.setAttribute('onclick', `window.DiscussWidgetInstance.togglePin(${id}, ${newStatus})`);
                    if (newStatus) {
                        btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/><line x1="2" x2="22" y1="2" y2="22"/></svg> <span>Unpin</span>`;
                        const nameSpan = document.querySelector(`#comment-${id} .discuss-comment-name`);
                        nameSpan?.insertAdjacentHTML('afterend', `<span class="discuss-badge discuss-badge-info">Pinned</span>`);
                    } else {
                        btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg> <span>Pin</span>`;
                        document.querySelector(`#comment-${id} .discuss-badge-info`)?.remove();
                    }
                }
            } else {
                window.app?.showToast('Failed to update pin.', 'error');
            }
        } catch { window.app?.showToast('Network error.', 'error'); }
    }

    async deleteComment(id) {
        const confirmed = await window.app?.showConfirm({
            title: 'Delete comment?',
            message: 'This will permanently remove the comment. This cannot be undone.',
            confirmLabel: 'Delete',
            isDanger: true,
        });
        if (!confirmed) return;
        try {
            const res = await fetch(`/api/admin/comments/${id}`, { method: 'DELETE' });
            if (res.ok) {
                const row = document.getElementById(`comment-${id}`);
                if (row) {
                    row.style.transition = 'opacity 300ms ease, transform 300ms ease';
                    row.style.opacity = '0';
                    row.style.transform = 'translateY(-8px)';
                    setTimeout(() => row.remove(), 300);
                }
                window.app?.refreshPendingBadge();
            } else {
                window.app?.showToast('Failed to delete comment.', 'error');
            }
        } catch { window.app?.showToast('Network error.', 'error'); }
    }
}

window.DiscussWidget = DiscussAdminWidget;
