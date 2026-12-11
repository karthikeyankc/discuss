import crypto from 'crypto';
import zlib from 'zlib';
import { HOOKS } from './registry.js';
import { pluginSanitizeOptions } from './sanitize.js';
import { encrypt, decrypt, canEncrypt } from '../encrypt.js';

// Runs plugins for each site: which ones a site turned on, their settings, the
// ctx every hook gets, and the time limit on each call.
//
// The server creates one host at start and registers it with setPluginHost().
// The save pipeline asks getPluginHost() for it, so code that never set one,
// like most unit tests, runs with no plugins at all.

let current = null;
export function setPluginHost(host) { current = host; }
export function getPluginHost() { return current; }

// Bumped when core's own rendering changes, so every comment is re-rendered.
export const CORE_RENDER_VERSION = 2;
const BASE_RENDER_KEY = `c${CORE_RENDER_VERSION}`;

export class PluginError extends Error {}

// Checks that go over the network run at most this many at once per plugin, and
// a plugin that fails this many times in a row is skipped for a while.
const MAX_CONCURRENT = 2;
const MAX_WAITING = 20;
const FAILURES_BEFORE_PAUSE = 3;
const PAUSE_MS = 60_000;

export function createPluginHost(db, plugins, { timeoutMs = 2000, log = console, pauseMs = PAUSE_MS } = {}) {
    const sanitizeOptions = new Map();
    const setups = new Map();
    const breakers = new Map();
    const slots = new Map();

    const usable = name => {
        const p = plugins.get(name);
        return p && p.module && !p.error ? p : null;
    };

    function storedRows(siteId) {
        return db.prepare('SELECT name, enabled, settings FROM site_plugins WHERE domain_id = ?').all(siteId);
    }

    // Settings as the plugin sees them, with secrets decrypted.
    function readSettings(plugin, json) {
        const stored = json ? JSON.parse(json) : {};
        const out = {};
        for (const s of plugin.manifest.settings || []) {
            const value = stored[s.key];
            if (value === undefined || value === null) out[s.key] = s.default ?? (s.type === 'boolean' ? false : '');
            else out[s.key] = s.type === 'secret' ? decrypt(value) : value;
        }
        return out;
    }

    // Everything about a site's plugins that saving or rendering a comment needs.
    function forSite(site) {
        const active = { renderMath: null, renderCode: null, beforeSave: [], afterModerate: [], missing: [] };
        const keyParts = [BASE_RENDER_KEY];
        for (const row of storedRows(site.id).filter(r => r.enabled)) {
            const plugin = usable(row.name);
            if (!plugin) {
                active.missing.push(row.name);
                continue;
            }
            const entry = { plugin, settings: readSettings(plugin, row.settings) };
            for (const hook of plugin.manifest.declares.hooks) {
                if (HOOKS[hook].exclusive) active[hook] ??= entry;
                else active[hook].push(entry);
            }
            if (plugin.manifest.declares.hooks.some(h => h.startsWith('render'))) {
                const visible = Object.fromEntries(Object.entries(entry.settings)
                    .filter(([k]) => (plugin.manifest.settings || []).find(s => s.key === k)?.type !== 'secret'));
                const hash = crypto.createHash('sha256').update(JSON.stringify(visible)).digest('hex').slice(0, 8);
                keyParts.push(`${plugin.name}@${plugin.manifest.version}:${hash}`);
            }
        }
        // A site with a render plugin that failed to load has no trustworthy key,
        // so nothing is re-rendered for it until the plugin loads again.
        active.renderKey = active.missing.length ? null : keyParts.sort().join('|');
        return active;
    }

    function ctxFor(entry, site, signal) {
        const name = entry.plugin.name;
        const hosts = new Set(entry.plugin.manifest.declares.hosts || []);
        return {
            site: { id: site.id, domain: site.domain, name: site.site_name },
            settings: entry.settings,
            signal,
            log: {
                info: (...a) => log.log(`[plugin ${name}]`, ...a),
                warn: (...a) => log.warn(`[plugin ${name}]`, ...a),
                error: (...a) => log.error(`[plugin ${name}]`, ...a),
            },
            // The only way a plugin reaches the network, and only the hosts its manifest declares.
            http: async (url, options = {}) => {
                const target = new URL(url);
                if (target.protocol !== 'https:' || !hosts.has(target.hostname)) {
                    throw new PluginError(`${name} may not call ${target.hostname}`);
                }
                return fetch(target, { ...options, signal, redirect: 'error' });
            },
        };
    }

    // Calls one hook on one plugin, within the time limit. Throws on failure or timeout.
    async function call(entry, hook, input, site) {
        const { plugin } = entry;
        const controller = new AbortController();
        let timer;
        try {
            const timeout = new Promise((_, reject) => {
                timer = setTimeout(() => {
                    controller.abort();
                    reject(new PluginError(`${plugin.name}.${hook} took longer than ${timeoutMs} ms`));
                }, timeoutMs);
            });
            // setup() runs once per plugin, before its first hook, within the same
            // time limit. It isn't tied to a site, so its ctx has no site or
            // settings. One that fails is tried again on the next call.
            if (!setups.has(plugin.name) && plugin.module.setup) {
                const { site: _site, settings: _settings, ...shared } = ctxFor(entry, site, controller.signal);
                const started = Promise.resolve().then(() => plugin.module.setup(shared));
                started.catch(() => setups.delete(plugin.name));
                setups.set(plugin.name, started);
            }
            return await Promise.race([
                Promise.resolve(setups.get(plugin.name))
                    .then(() => plugin.module[hook](input, ctxFor(entry, site, controller.signal))),
                timeout,
            ]);
        } finally {
            clearTimeout(timer);
        }
    }

    // Like call(), for hooks that may reach the network: no more than two at once
    // per plugin, and after three failures in a row the plugin is skipped for a
    // minute, failing at once instead of making every comment wait.
    //
    // Both limits are kept for each site and plugin, so one site's bad API key
    // doesn't pause the plugin for every other site.
    async function guardedCall(entry, hook, input, site) {
        const name = entry.plugin.name;
        const key = `${site.id}:${name}`;
        if (!breakers.has(key)) breakers.set(key, { failures: 0, until: 0 });
        const breaker = breakers.get(key);
        const paused = () => breaker.until > Date.now();
        if (paused()) throw new PluginError(`${name} is paused after ${FAILURES_BEFORE_PAUSE} failures in a row`);

        if (!slots.has(key)) slots.set(key, { active: 0, waiting: [] });
        const slot = slots.get(key);
        if (slot.active >= MAX_CONCURRENT) {
            if (slot.waiting.length >= MAX_WAITING) throw new PluginError(`${name} has too many checks waiting`);
            await new Promise(resolve => slot.waiting.push(resolve));
            if (paused()) {
                slot.waiting.shift()?.();
                throw new PluginError(`${name} is paused after ${FAILURES_BEFORE_PAUSE} failures in a row`);
            }
        }
        slot.active++;
        try {
            const out = await call(entry, hook, input, site);
            breaker.failures = 0;
            return out;
        } catch (err) {
            breaker.failures++;
            if (breaker.failures >= FAILURES_BEFORE_PAUSE && !paused()) {
                breaker.until = Date.now() + pauseMs;
                breaker.failures = 0;
                log.warn(`[plugin ${name}] paused for ${site.domain} for ${Math.round(pauseMs / 1000)} s after ${FAILURES_BEFORE_PAUSE} failures in a row`);
            }
            throw err;
        } finally {
            slot.active--;
            slot.waiting.shift()?.();
        }
    }

    function sanitizeOptionsFor(plugin) {
        if (!sanitizeOptions.has(plugin.name)) sanitizeOptions.set(plugin.name, pluginSanitizeOptions(plugin.manifest));
        return sanitizeOptions.get(plugin.name);
    }

    // What the dashboard shows for one site: every plugin, whether it's on, and
    // its settings. Secrets are never sent back, only whether one is set.
    function listForSite(siteId) {
        const rows = new Map(storedRows(siteId).map(r => [r.name, r]));
        return [...plugins.values()].map(p => {
            const row = rows.get(p.name);
            const stored = row?.settings ? JSON.parse(row.settings) : {};
            const settings = (p.manifest?.settings || []).map(s => ({
                ...s,
                value: s.type === 'secret' ? undefined : (stored[s.key] ?? s.default ?? (s.type === 'boolean' ? false : '')),
                isSet: s.type === 'secret' ? Boolean(stored[s.key]) : undefined,
            }));
            const author = p.manifest?.author;
            return {
                name: p.name,
                title: p.manifest?.title || p.name,
                version: p.manifest?.version ?? null,
                description: p.manifest?.description ?? '',
                author: typeof author === 'string' ? { name: author } : (author ?? null),
                homepage: p.manifest?.homepage ?? null,
                stage: p.manifest?.stage ?? null,
                license: p.manifest?.license ?? null,
                icon: p.images?.icon ? `/api/admin/plugins/${p.name}/icon?v=${encodeURIComponent(p.manifest.version)}` : null,
                banner: p.images?.banner ? `/api/admin/plugins/${p.name}/banner?v=${encodeURIComponent(p.manifest.version)}` : null,
                official: p.official,
                hooks: p.manifest?.declares?.hooks ?? [],
                installed: Boolean(row),
                enabled: Boolean(row?.enabled),
                needsSetup: Boolean(row) && settings.some(s => s.required && (s.type === 'secret' ? !s.isSet : s.value === '' || s.value === null)),
                error: p.error,
                settings,
            };
        });
    }

    // Turns a plugin on or off for a site and saves its settings. A secret left
    // blank keeps the one already stored. Throws PluginError with a message for the dashboard.
    function configure(siteId, name, { enabled, settings = {} }) {
        const plugin = plugins.get(name);
        if (!plugin) throw new PluginError(`There's no plugin called ${name}.`);
        const title = plugin.manifest?.title || name;
        if (enabled && !usable(name)) throw new PluginError(`${title} can't be turned on: ${plugin.error}`);

        if (enabled) {
            for (const hook of plugin.manifest.declares.hooks.filter(h => HOOKS[h].exclusive)) {
                const holder = storedRows(siteId).find(r => r.enabled && r.name !== name
                    && plugins.get(r.name)?.manifest?.declares?.hooks?.includes(hook));
                if (holder) throw new PluginError(`Turn off ${plugins.get(holder.name)?.manifest?.title || holder.name} first. Only one plugin per site can use ${hook}.`);
            }
        }

        const existing = db.prepare('SELECT settings FROM site_plugins WHERE domain_id = ? AND name = ?').get(siteId, name);
        const stored = existing?.settings ? JSON.parse(existing.settings) : {};
        const next = {};
        for (const s of plugin.manifest?.settings || []) {
            const value = settings[s.key];
            if (s.type === 'secret') {
                if (value === undefined || value === '') next[s.key] = stored[s.key] ?? null;
                else if (!canEncrypt()) throw new PluginError('Set ENCRYPTION_KEY before saving a secret setting, so it can be stored encrypted.');
                else next[s.key] = encrypt(String(value));
            } else if (s.type === 'boolean') {
                next[s.key] = value === undefined ? (stored[s.key] ?? s.default ?? false) : Boolean(value);
            } else if (s.type === 'select') {
                const v = value === undefined ? (stored[s.key] ?? s.default) : value;
                if (v !== undefined && !s.options.some(o => (o.value ?? o) === v)) throw new PluginError(`${s.label || s.key} must be one of the listed options.`);
                next[s.key] = v ?? null;
            } else {
                next[s.key] = value === undefined ? (stored[s.key] ?? s.default ?? '') : String(value).slice(0, 2000);
            }
        }
        if (enabled) {
            for (const s of (plugin.manifest?.settings || []).filter(s => s.required)) {
                if (next[s.key] === null || next[s.key] === undefined || next[s.key] === '') {
                    throw new PluginError(`Fill in ${s.label || s.key} before turning ${title} on.`);
                }
            }
        }
        db.prepare(`
            INSERT INTO site_plugins (domain_id, name, enabled, settings, updated_at) VALUES (?, ?, ?, ?, ?)
            ON CONFLICT (domain_id, name) DO UPDATE SET enabled = excluded.enabled, settings = excluded.settings, updated_at = excluded.updated_at
        `).run(siteId, name, enabled ? 1 : 0, JSON.stringify(next), Date.now());
    }

    // Adds a plugin to a site. It's turned on at once unless a required setting
    // still needs filling in, in which case it waits, off, for the site owner.
    function install(siteId, name) {
        const plugin = plugins.get(name);
        if (!plugin) throw new PluginError(`There's no plugin called ${name}.`);
        if (!usable(name)) throw new PluginError(`${plugin.manifest?.title || name} can't be installed: ${plugin.error}`);
        if (storedRows(siteId).some(r => r.name === name)) return;
        const needsSetup = (plugin.manifest.settings || []).some(s => s.required && (s.default === undefined || s.default === ''));
        db.prepare('INSERT INTO site_plugins (domain_id, name, enabled, settings, updated_at) VALUES (?, ?, 0, ?, ?)')
            .run(siteId, name, '{}', Date.now());
        if (needsSetup) return;
        try {
            configure(siteId, name, { enabled: true });
        } catch (err) {
            db.prepare('DELETE FROM site_plugins WHERE domain_id = ? AND name = ?').run(siteId, name);
            throw err;
        }
    }

    // Removes a plugin from a site, with its settings and any secrets.
    function uninstall(siteId, name) {
        return db.prepare('DELETE FROM site_plugins WHERE domain_id = ? AND name = ?').run(siteId, name).changes > 0;
    }

    // The stylesheets of the plugins a site has on, joined into one file named
    // after its content, so it can be cached for a year. Compressed once.
    const styleFiles = new Map();
    function stylesFor(site) {
        const styled = storedRows(site.id).filter(r => r.enabled)
            .map(r => usable(r.name)).filter(p => p?.style?.css)
            .sort((a, b) => a.name.localeCompare(b.name));
        if (!styled.length) return null;
        const css = styled.map(p => p.style.css).join('\n');
        const hash = crypto.createHash('sha256').update(css).digest('hex').slice(0, 16);
        if (!styleFiles.has(hash)) {
            const body = Buffer.from(css);
            styleFiles.set(hash, {
                body,
                br: zlib.brotliCompressSync(body, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }),
                gz: zlib.gzipSync(body, { level: 9 }),
            });
        }
        return { href: `/api/plugin-styles/${hash}.css`, prefixes: styled.map(p => `discuss-${p.name}-`) };
    }
    const styleFile = hash => styleFiles.get(hash) || null;
    const fontFile = (name, file) => usable(name)?.style?.fonts.get(file) || null;

    async function dispose() {
        for (const p of plugins.values()) {
            if (p.module?.dispose && setups.has(p.name)) {
                try { await p.module.dispose(); } catch (err) { log.error(`[plugin ${p.name}] dispose failed:`, err); }
            }
        }
    }

    return { plugins, forSite, call, guardedCall, sanitizeOptionsFor, listForSite, configure, install, uninstall, stylesFor, styleFile, fontFile, dispose };
}

export { BASE_RENDER_KEY };
