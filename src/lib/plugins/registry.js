import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { loadPluginStyle } from './styles.js';

// Finds, checks, and loads plugins. See docs/design/plugins.md.
//
// A plugin is a folder with a discuss-plugin.json manifest and an index.js ES
// module. Official plugins live in plugins/ at the root of this repository.
// DISCUSS_PLUGIN_DEV can point at another folder of plugins while developing
// one. It's refused when NODE_ENV is production, because nobody has reviewed
// that code and it runs with the server's full access.

// The plugin API is experimental, so its version is 0. It only goes up when a hook changes.
export const PLUGIN_API = 0;

// Every hook Discuss knows. A filter hands the plugin something and takes back a
// changed version. An action only tells the plugin something happened.
// `exclusive` hooks can be held by one plugin per site.
export const HOOKS = {
    renderMath: { kind: 'filter', exclusive: true },
    renderCode: { kind: 'filter', exclusive: true },
    beforeSave: { kind: 'filter' },
    afterModerate: { kind: 'action' },
};

const LIFECYCLE = new Set(['setup', 'dispose']);
const NAME = /^[a-z][a-z0-9-]{0,39}$/;
const SETTING_TYPES = new Set(['text', 'secret', 'boolean', 'select']);
export const STAGES = ['alpha', 'beta', 'experimental'];
// Plugins run inside the AGPL server, so a plugin is either AGPL itself or MIT.
export const LICENSES = ['AGPL-3.0-only', 'MIT'];

// A plugin's icon and banner are image files in its own folder. The dashboard
// serves them with headers that stop an SVG from running script.
const IMAGE_FILE = /^[a-z0-9][a-z0-9._-]{0,60}\.(svg|png|webp)$/i;
export const IMAGE_TYPES = { svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp' };
const IMAGE_LIMITS = { icon: 64 * 1024, banner: 512 * 1024 };

function readImage(folder, file, kind) {
    const full = path.join(folder, file);
    if (path.dirname(full) !== folder) throw new Error(`${kind} must be in the plugin's own folder`);
    const data = fs.readFileSync(full);
    if (data.length > IMAGE_LIMITS[kind]) throw new Error(`${kind} is larger than ${IMAGE_LIMITS[kind] / 1024} KB`);
    return { data, type: IMAGE_TYPES[path.extname(file).slice(1).toLowerCase()] };
}

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const OFFICIAL_DIR = path.join(ROOT, 'plugins');

// The folders plugins are loaded from, official first.
export function pluginDirs(env = process.env) {
    const dirs = [{ dir: OFFICIAL_DIR, official: true }];
    if (env.DISCUSS_PLUGIN_DEV) {
        if (env.NODE_ENV === 'production') {
            console.warn('[plugins] DISCUSS_PLUGIN_DEV is ignored in production.');
        } else {
            dirs.push({ dir: path.resolve(env.DISCUSS_PLUGIN_DEV), official: false });
        }
    }
    return dirs;
}

// Checks a manifest and returns a list of problems, empty when it's fine.
export function checkManifest(manifest, folderName) {
    const problems = [];
    if (!manifest || typeof manifest !== 'object') return ['discuss-plugin.json is not a JSON object'];
    if (!NAME.test(manifest.name || '')) problems.push('name must be lowercase letters, digits, and hyphens');
    else if (manifest.name !== folderName) problems.push(`name "${manifest.name}" must match its folder "${folderName}"`);
    if (typeof manifest.version !== 'string' || !manifest.version) problems.push('version is missing');
    if (manifest.api !== PLUGIN_API) problems.push(`api must be ${PLUGIN_API}, the plugin API this Discuss supports`);
    if (typeof manifest.description !== 'string' || !manifest.description) problems.push('description is missing');

    if (manifest.title !== undefined && (typeof manifest.title !== 'string' || !manifest.title.trim() || manifest.title.length > 40)) problems.push('title must be a name of up to 40 characters');
    const author = manifest.author;
    if (author !== undefined && typeof author !== 'string' && (typeof author !== 'object' || typeof author.name !== 'string')) {
        problems.push('author must be a name, or an object with a name and an optional url');
    }
    for (const [key, url] of [['homepage', manifest.homepage], ['author.url', author?.url]]) {
        if (url !== undefined && !/^https:\/\/[^\s"'<>]+$/.test(String(url))) problems.push(`${key} must be an https:// address`);
    }
    for (const key of ['icon', 'banner']) {
        if (manifest[key] !== undefined && !IMAGE_FILE.test(String(manifest[key]))) problems.push(`${key} must be the name of an .svg, .png, or .webp file in the plugin's folder`);
    }
    if (manifest.stage !== undefined && !STAGES.includes(manifest.stage)) problems.push(`stage must be one of ${STAGES.join(', ')}`);
    if (manifest.style !== undefined && !/^[a-z0-9][a-z0-9._-]{0,60}\.css$/i.test(String(manifest.style))) problems.push("style must be the name of a .css file in the plugin's folder");
    if (!LICENSES.includes(manifest.license)) problems.push(`license must be ${LICENSES.join(' or ')}`);

    const declares = manifest.declares || {};
    const hooks = declares.hooks;
    if (!Array.isArray(hooks) || hooks.length === 0) problems.push('declares.hooks must list at least one hook');
    else for (const h of hooks) if (!HOOKS[h]) problems.push(`declares.hooks names an unknown hook "${h}"`);
    for (const key of ['tags', 'classes', 'hosts']) {
        if (declares[key] !== undefined && !Array.isArray(declares[key])) problems.push(`declares.${key} must be a list`);
    }
    if (declares.attributes !== undefined && (typeof declares.attributes !== 'object' || Array.isArray(declares.attributes))) {
        problems.push('declares.attributes must map tag names to lists of attributes');
    }

    const settings = manifest.settings ?? [];
    if (!Array.isArray(settings)) problems.push('settings must be a list');
    else for (const s of settings) {
        if (!s || !/^[a-z][a-zA-Z0-9_]*$/.test(s.key || '')) problems.push('each setting needs a key made of letters, digits, and underscores');
        else if (!SETTING_TYPES.has(s.type)) problems.push(`setting "${s.key}" has an unknown type "${s.type}"`);
        else if (s.type === 'select' && (!Array.isArray(s.options) || s.options.length === 0)) problems.push(`setting "${s.key}" is a select with no options`);
        else if (s.section !== undefined && (typeof s.section !== 'string' || !s.section.trim())) problems.push(`setting "${s.key}" has a section that isn't a name`);
    }
    return problems;
}

// Checks that a module exports exactly the hooks its manifest declares.
export function checkExports(mod, manifest) {
    const problems = [];
    const declared = new Set(manifest.declares.hooks);
    for (const key of Object.keys(mod)) {
        if (LIFECYCLE.has(key) || key === 'default') continue;
        if (!HOOKS[key]) problems.push(`exports "${key}", which is not a hook Discuss knows`);
        else if (!declared.has(key)) problems.push(`exports "${key}" without declaring it in discuss-plugin.json`);
        else if (typeof mod[key] !== 'function') problems.push(`"${key}" must be a function`);
    }
    for (const h of declared) if (typeof mod[h] !== 'function') problems.push(`declares "${h}" but doesn't export it`);
    return problems;
}

// Loads every plugin in the given folders. Returns a Map from name to
// { name, manifest, module, official, dir, error }. A plugin that fails a check
// is kept with its error, so the dashboard can say why it isn't running.
export async function loadPlugins(dirs = pluginDirs()) {
    const plugins = new Map();
    for (const { dir, official } of dirs) {
        if (!fs.existsSync(dir)) continue;
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
            const folder = path.join(dir, entry.name);
            const record = { name: entry.name, manifest: null, module: null, official, dir: folder, error: null, images: {}, style: null };
            if (plugins.has(entry.name)) {
                if (!official) console.warn(`[plugins] ${folder} skipped: an official plugin is called "${entry.name}"`);
                continue;
            }
            try {
                record.manifest = JSON.parse(fs.readFileSync(path.join(folder, 'discuss-plugin.json'), 'utf8'));
                const problems = checkManifest(record.manifest, entry.name);
                // MIT asks for its notice to travel with the code, so an official MIT
                // plugin carries its own LICENSE file naming its author.
                if (!problems.length && official && record.manifest.license === 'MIT' && !fs.existsSync(path.join(folder, 'LICENSE'))) {
                    problems.push('an MIT plugin needs a LICENSE file with its copyright line');
                }
                for (const kind of ['icon', 'banner']) {
                    if (problems.length || !record.manifest[kind]) continue;
                    try {
                        record.images[kind] = readImage(folder, record.manifest[kind], kind);
                    } catch (err) {
                        problems.push(err.code === 'ENOENT' ? `${kind} file "${record.manifest[kind]}" is missing` : err.message);
                    }
                }
                if (!problems.length && record.manifest.style) {
                    try {
                        record.style = loadPluginStyle({ folder, file: record.manifest.style, name: entry.name, version: record.manifest.version });
                    } catch (err) {
                        problems.push(err.code === 'ENOENT' ? `style file "${record.manifest.style}" is missing` : `style: ${err.message}`);
                    }
                }
                if (!problems.length) {
                    const mod = await import(pathToFileURL(path.join(folder, 'index.js')).href);
                    problems.push(...checkExports(mod, record.manifest));
                    if (!problems.length) record.module = mod;
                }
                if (problems.length) record.error = problems.join('; ');
            } catch (err) {
                record.error = err.code === 'ENOENT' ? 'discuss-plugin.json or index.js is missing' : err.message;
            }
            if (record.error) console.warn(`[plugins] ${entry.name} not loaded: ${record.error}`);
            plugins.set(entry.name, record);
        }
    }
    return plugins;
}
