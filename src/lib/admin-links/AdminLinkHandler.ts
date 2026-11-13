import {isBlockedLink, listAccessibleMenuItems} from '../../helpers/navigationAccessHelper';
import {matchesPathPattern} from '../../helpers/pathPattern';
import {isModelHiddenInNavbar, type MenuItem} from '../../helpers/menuHelper';
import type {MenuBadge} from '../../interfaces/adminpanelConfig';
import type {User} from '../../models/User';
import type {Adminizer} from '../Adminizer';

export interface AdminLink {
    id: string;
    type: string;
    name: string;
    link: string;
    title?: string;
    section?: string;
    accessRightsToken?: string;
    /** Count shown next to the item in the sidebar: a value or a per-user resolver, see `MenuBadge`. */
    badge?: MenuBadge;
}

export interface ResolvedAdminLink extends AdminLink {
    owner: string;
    title: string;
}

/** A placeholder of an admin link template, e.g. `id` in `/model/Test/edit/:id`. */
export interface AdminLinkTemplateParam {
    name: string;
    description?: string;
}

/**
 * A parametrized admin page, e.g. `/admin/model/Test/edit/:id`. Templates are
 * what makes a record page reachable: the concrete URL only exists once the
 * caller knows the record id.
 */
export interface AdminLinkTemplate {
    id: string;
    title: string;
    /** Absolute admin path with `:param` placeholders. */
    template: string;
    description?: string;
    section?: string;
    accessRightsToken?: string;
    /** Placeholder descriptions; placeholders absent here are still required. */
    params?: AdminLinkTemplateParam[];
}

export interface ResolvedAdminLinkTemplate extends AdminLinkTemplate {
    owner: string;
    params: AdminLinkTemplateParam[];
}

/** A hit of `AdminLinkHandler.search`: a concrete page or a template plus its placeholders. */
export interface AdminLinkSearchResult {
    id: string;
    title: string;
    /** Concrete page, ready to open. Absent for templates. */
    link?: string;
    /** Parametrized page: fill `params` and resolve through `resolveTemplate`. */
    template?: string;
    /** Placeholders that must be filled to open a template. */
    params?: AdminLinkTemplateParam[];
    description?: string;
    section?: string;
}

/** One crumb of `AdminLinkHandler.locate`; the page itself carries no `href`. */
export interface AdminBreadcrumb {
    title: string;
    href?: string;
}

/** Segments no template may point at: opening one mutates data. */
const DESTRUCTIVE_PATH = /\/model\/[^/]+\/remove(\/|$)/i;
type Translate = (key: string) => string;
const untranslated: Translate = key => key;

/** Server-side registry of standalone admin pages contributed by applications. */
export class AdminLinkHandler {
    private readonly links = new Map<string, ResolvedAdminLink>();
    private readonly templates = new Map<string, ResolvedAdminLinkTemplate>();

    constructor(private readonly adminizer: Adminizer) {}

    add(link: AdminLink, owner = 'host'): string {
        const type = link.type.trim();
        const name = link.name.trim();
        const href = link.link.trim();
        if (!type || !name || !href) throw new Error('Admin link requires type, name and link');
        if (!href.startsWith('/')) throw new Error(`Admin link "${name}" must use an absolute admin path`);
        const id = `${this.slug(type)}:${this.slug(name)}`;
        if (this.links.has(id)) throw new Error(`Admin link "${id}" is already registered`);
        this.links.set(id, {
            ...link, id, type, name, link: href, owner,
            title: link.title?.trim() || name,
            section: link.section?.trim() || undefined,
        });
        return id;
    }

    remove(id: string, owner?: string): boolean {
        const link = this.links.get(id);
        if (!link || (owner && link.owner !== owner)) return false;
        return this.links.delete(id);
    }

    async list(user: User, type?: string): Promise<ResolvedAdminLink[]> {
        const wanted = type ? this.slug(type) : null;
        const accessible: ResolvedAdminLink[] = [];
        for (const link of this.links.values()) {
            if (wanted && this.slug(link.type) !== wanted) continue;
            if (link.accessRightsToken && !await this.adminizer.accessRightsHelper.checkPermission(link.accessRightsToken, user)) continue;
            if (await isBlockedLink(this.adminizer, user, link.link)) continue;
            accessible.push(link);
        }
        return accessible;
    }

    async resolve(user: User, type: string, name: string): Promise<ResolvedAdminLink | undefined> {
        const wanted = this.slug(name);
        return (await this.list(user, type))
            .find((link) => this.slug(link.name) === wanted || this.slug(link.title) === wanted);
    }

    addTemplate(template: AdminLinkTemplate, owner = 'host'): string {
        const id = template.id.trim();
        const title = template.title.trim();
        const path = template.template.trim();
        if (!id || !title || !path) throw new Error('Admin link template requires id, title and template');
        if (!path.startsWith('/')) throw new Error(`Admin link template "${id}" must use an absolute admin path`);
        if (this.templates.has(id)) throw new Error(`Admin link template "${id}" is already registered`);
        this.templates.set(id, {
            ...template, id, title, template: path, owner,
            description: template.description?.trim() || undefined,
            section: template.section?.trim() || undefined,
            params: this.describeParams(path, template.params),
        });
        return id;
    }

    removeTemplate(id: string, owner?: string): boolean {
        const template = this.templates.get(id);
        if (!template || (owner && template.owner !== owner)) return false;
        return this.templates.delete(id);
    }

    /**
     * Every parametrized page this user may open: model record pages, catalog
     * items, templates registered by apps and any navigation link that carries
     * placeholders of its own.
     */
    async listTemplates(user: User, translate: Translate = untranslated): Promise<ResolvedAdminLinkTemplate[]> {
        const templates: ResolvedAdminLinkTemplate[] = [];
        const push = async (template: ResolvedAdminLinkTemplate): Promise<void> => {
            if (DESTRUCTIVE_PATH.test(template.template)) return;
            if (template.accessRightsToken && !await this.adminizer.accessRightsHelper.checkPermission(template.accessRightsToken, user)) return;
            if (await isBlockedLink(this.adminizer, user, template.template)) return;
            if (templates.some((existing) => existing.template === template.template || existing.id === template.id)) return;
            templates.push({
                ...template,
                title: translate(template.title),
                section: template.section ? translate(template.section) : undefined,
                description: template.description ? translate(template.description) : undefined,
                params: template.params.map(param => ({...param, description: param.description ? translate(param.description) : undefined})),
            });
        };

        for (const template of this.builtinTemplates(user, translate)) await push(template);
        for (const template of this.templates.values()) await push(template);
        return templates;
    }

    /**
     * Turns a template id (or its title) plus placeholder values into a real
     * admin URL, rejecting templates this user may not open.
     */
    async resolveTemplate(user: User, id: string, params: Record<string, unknown> = {}): Promise<string> {
        const wanted = this.slug(id);
        const available = await this.listTemplates(user);
        const template = available.find((candidate) => this.slug(candidate.id) === wanted)
            ?? available.find((candidate) => this.slug(candidate.title) === wanted || this.slug(candidate.template) === wanted);
        if (!template) throw new Error(`Admin link template "${id}" is not available`);
        return this.buildHref(template, params);
    }

    /**
     * Search exactly the navigation a user can open: the menu the sidebar
     * renders (sub-items included) plus every link template. Permission-safe by
     * construction, so the result may be handed to an agent or to the browser.
     * Parametrized pages are returned as templates, so a record page is
     * reachable even though its URL only exists once the id is known.
     */
    async search(user: User, query = '', translate: Translate = untranslated): Promise<AdminLinkSearchResult[]> {
        const needle = this.slug(query);
        const result: AdminLinkSearchResult[] = [];
        const matches = (...values: Array<string | undefined>): boolean =>
            !needle || this.slug(values.filter(Boolean).join(' ')).includes(needle);

        const add = (item: any, section?: string): void => {
            if (!item?.link || !item?.title) return;
            const link: AdminLinkSearchResult = {
                id: String(item.id || item.title), title: translate(String(item.title)), link: String(item.link),
                section: item.section || section ? translate(item.section || section) : undefined,
            };
            // A link with placeholders is surfaced as a template instead.
            if (!/:[A-Za-z0-9_]+/.test(link.link!) && matches(link.title, link.id, link.section)) result.push(link);
            for (const child of item.actions ?? item.subItems ?? []) add(child, link.section);
        };

        for (const item of await listAccessibleMenuItems(this.adminizer, user)) add(item, item.section);

        for (const template of await this.listTemplates(user, translate)) {
            if (!matches(template.title, template.id, template.section, template.description, template.template)) continue;
            result.push({
                id: template.id,
                title: template.title,
                template: template.template,
                params: template.params,
                description: template.description,
                section: template.section,
                // A template without placeholders is already a usable link.
                link: template.params.length ? undefined : template.template,
            });
        }
        return result;
    }

    /**
     * Breadcrumb chain of an admin url: every page of the registry — menu items
     * and their actions, app links, link templates — whose path is a prefix of
     * it, shortest first. The last crumb has no `href` when it is the page
     * itself. Pages this user may not open never appear.
     *
     * `menu` lets a caller that already holds the user's menu (bindInertia
     * computes a translated one per request) skip a second computation.
     */
    async locate(user: User, url: string, menu?: MenuItem[]): Promise<AdminBreadcrumb[]> {
        const prefix = (this.adminizer.config.routePrefix || '').replace(/\/+$/, '');
        const path = this.normalizePath(url);
        if (path !== prefix && !path.startsWith(`${prefix}/`)) return [];

        // Concrete pages: exact path -> title.
        const pages = new Map<string, string>();
        const collect = (item: any): void => {
            const link = typeof item?.link === 'string' ? item.link : '';
            if (link.startsWith('/') && item?.title && !/:[A-Za-z0-9_]+/.test(link)) {
                pages.set(this.normalizePath(link), String(item.title));
            }
            for (const child of item?.actions ?? item?.subItems ?? []) collect(child);
        };
        for (const item of menu ?? await listAccessibleMenuItems(this.adminizer, user)) collect(item);
        const templates = await this.listTemplates(user);

        const crumbs: AdminBreadcrumb[] = [];
        const segments = path.slice(prefix.length).split('/').filter(Boolean);
        for (let depth = 1; depth <= segments.length; depth++) {
            const candidate = `${prefix}/${segments.slice(0, depth).join('/')}`;
            const title = pages.get(candidate)
                ?? templates.find((template) => matchesPathPattern(template.template, candidate))?.title;
            if (title) crumbs.push({title, href: candidate});
        }
        const last = crumbs[crumbs.length - 1];
        if (last?.href === path) delete last.href;
        return crumbs;
    }

    private normalizePath(url: string): string {
        return url.replace(/[?#].*$/, '').replace(/\/+$/, '') || '/';
    }

    /** Fills the placeholders of a template with url-encoded values. */
    buildHref(template: ResolvedAdminLinkTemplate, params: Record<string, unknown> = {}): string {
        return template.template.replace(/:([A-Za-z0-9_]+)/g, (_match, name: string) => {
            const value = params[name];
            if (value === undefined || value === null || value === '') {
                throw new Error(`Admin link template "${template.id}" requires the "${name}" parameter`);
            }
            return encodeURIComponent(String(value));
        });
    }

    /** True for paths that change data and therefore must never be navigated to. */
    isDestructivePath(path: string): boolean {
        return DESTRUCTIVE_PATH.test(path);
    }

    /** Templates derived from the current configuration, catalogs and navigation. */
    private builtinTemplates(user: User, translate: Translate = untranslated): ResolvedAdminLinkTemplate[] {
        const prefix = (this.adminizer.config.routePrefix || '').replace(/\/+$/, '');
        const templates: ResolvedAdminLinkTemplate[] = [];
        const builtin = (
            id: string,
            title: string,
            path: string,
            accessRightsToken: string,
            description: string,
            section?: string,
            params: AdminLinkTemplateParam[] = [],
        ): void => {
            templates.push({
                id, title, template: path, accessRightsToken, description, section, owner: 'host',
                params: this.describeParams(path, params),
            });
        };
        const recordId: AdminLinkTemplateParam[] = [
            {name: 'id', description: 'Identifier of the record, as returned when reading its data.'},
        ];

        for (const [model, config] of Object.entries(this.adminizer.config.models ?? {})) {
            // A model kept out of this user's navbar (`navbar.visible: false`,
            // `navbar.groupsAccessRights`) is kept out of the registry as well.
            if (typeof config === 'object' && config && isModelHiddenInNavbar(user, config)) continue;
            const title = translate(typeof config === 'object' && config?.title ? config.title : model);
            const section = typeof config === 'object' ? config?.navbar?.section : undefined;
            builtin(
                `model-${model}-edit`, `${title}: ${translate('open record')}`,
                `${prefix}/model/${model}/edit/:id`, `update-${model}-model`,
                translate('Open the edit page of a single {model} record by its id.').replace('{model}', title), section, recordId,
            );
            builtin(
                `model-${model}-add`, `${title}: ${translate('create record')}`,
                `${prefix}/model/${model}/add`, `create-${model}-model`,
                translate('Open the create form of {model}.').replace('{model}', title), section,
            );
        }

        for (const catalog of this.adminizer.catalogHandler.getAll()) {
            if (!catalog?.slug) continue;
            builtin(
                `catalog-${catalog.slug}-item`, `${translate(catalog.name || catalog.slug)}: ${translate('open item')}`,
                `${prefix}/catalog/${catalog.slug}/:id`, `catalog-${catalog.slug}`,
                translate('Open a single item of the {catalog} catalog by its id.').replace('{catalog}', translate(catalog.name || catalog.slug)),
                undefined, recordId,
            );
        }

        // Navigation links may carry placeholders themselves (app pages, custom
        // tools). Such a link cannot be opened as-is, so it is a template.
        const fromNavigation = (item: any, section?: string): void => {
            const path = typeof item?.link === 'string' ? item.link : '';
            if (path.startsWith('/') && /:[A-Za-z0-9_]+/.test(path) && item.title) {
                templates.push({
                    id: `link-${this.slug(String(item.id || item.title))}`,
                    title: String(item.title),
                    template: path,
                    section: item.section || section,
                    accessRightsToken: item.accessRightsToken || undefined,
                    owner: 'host',
                    params: this.describeParams(path),
                });
            }
            for (const child of item?.actions ?? item?.subItems ?? []) fromNavigation(child, item?.section || section);
        };
        for (const item of this.adminizer.menuHelper.getMenuItems(user)) fromNavigation(item, item.section);
        for (const link of this.links.values()) fromNavigation(link, link.section);

        return templates;
    }

    private describeParams(path: string, described: AdminLinkTemplateParam[] = []): AdminLinkTemplateParam[] {
        const names = [...path.matchAll(/:([A-Za-z0-9_]+)/g)].map((match) => match[1]);
        return [...new Set(names)].map((name) => ({
            name,
            description: described.find((param) => param.name === name)?.description,
        }));
    }

    private slug(value: string): string {
        return String(value ?? '').trim().toLowerCase().replace(/[\s_-]+/g, '-');
    }
}
