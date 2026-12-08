import {MenuItem} from "../../../helpers/menuHelper"
import {PropsFieldType} from "../../../helpers/inertiaAddHelper.ts"
import {INotification} from "../../../interfaces/types.ts";

export interface Auth {
    user: User;
}

export interface BreadcrumbItem {
    title: string;
    /** Absent on the last crumb: the page itself is not a link. */
    href?: string;
}


export interface Columns {
    [key: string]: {
        data: string
        title: string
        orderable?: boolean
        searchable?: boolean
        direction?: string
        searchColumnValue?: string
    }
}

/**
 * A menu item as the browser receives it. `badge` resolvers run on the server
 * (`listAccessibleMenuItems`), so here it is always a plain value.
 */
export interface NavItem extends Omit<MenuItem, 'badge'> {
    badge?: number | string;
    type: 'blank' | 'self';
    /**
     * Section grouping for navbar items (side navigation)
     */
    section?: string;
}

/**
 * Presentation of a navbar section header, keyed by the translated section name.
 */
export interface NavSection {
    icon?: string;
    order?: number;
}

/** A module of a context layout chain (`ContextHandler.resolveLayout`). */
export interface AdminContextLayer {
    /** URL of the ES module; its named exports are slot overrides. */
    module: string;
    /** `Layout`: the default export is the whole layout. */
    default?: 'Layout';
}

/** A layout context as sent by the server (`ContextHandler.toProps`). */
export interface AdminContextInfo {
    id: string;
    title: string;
    icon: string | null;
    /** Full URL prefix of the context, `routePrefix` included. */
    prefix: string;
    /** Where the switcher leads. */
    link: string;
    /**
     * Override modules applied in order over the root: the stock shell or
     * nothing at all. A module exporting `Layout` replaces the whole layout.
     */
    layout: {
        root: 'stock' | 'none';
        layers: AdminContextLayer[];
        stylesheets: string[];
    };
}

type FlashMessages = 'info' | 'error' | 'success' | string;

export interface UserMenuItem {
    id: string;
    title: string;
    link: string;
    type: 'blank' | 'self';
    icon?: string | null;
}

export interface SharedData {
    name: string;
    menu: NavItem[];
    /**
     * Per-section metadata for `menu`, keyed by the section name carried by
     * each NavItem. Sections missing from the map render with defaults.
     */
    menuSections?: Record<string, NavSection> | null;
    /** The layout context of the page; `menu` and the layout follow it. */
    adminContext?: AdminContextInfo;
    /** Contexts the user may switch to; a single entry means no switcher. */
    adminContexts?: AdminContextInfo[];
    brand: string,
    logout: string
    logoutBtn: string
    /** Extra items of the user menu, above «Log out» (config.userMenu + the context's userMenu). */
    userMenu?: UserMenuItem[];
    flash: Record<FlashMessages, string>;
    auth: Auth;
    notifications: boolean;
    history: boolean;
    i18n?: {
        locale?: string;
        common?: Record<string, string>;
        page?: Record<string, string>;
    };
    i18nPage?: Record<string, string>;
    aiAssistant?: {
        enabled: boolean;
        defaultModel: string | null;
    };
    /**
     * Documentation of the page being rendered: `null` when the subsystem is
     * off or the user may not read documentation, otherwise the table of
     * contents behind the "i" button.
     */
    docs?: {
        count: number;
        items: Array<{id: string; title: string; section?: string}>;
    } | null;
    /**
     * Breadcrumbs of the page. Sent by the page's own controller, or resolved
     * from the navigation registry when `navbar.breadcrumbs` is `'auto'`.
     * Absent/`null` — the header shows none.
     */
    breadcrumbs?: BreadcrumbItem[] | null;
    /** Only the `module` page reads it: `'bare'` drops the content margin. */
    moduleLayout?: 'default' | 'bare';
    [key: string]: unknown;
}

export interface User {
    id: number;
    login: string;
    email: string;
    avatar?: string;
    isAdministrator: boolean;

    [key: string]: unknown;
}

export interface Widget {
    id: string;
    name: string;
    description: string;
    icon?: string;
    backgroundCSS?: string;
    type: WidgetType;
    api?: string;
    link?: string;
    linkType?: 'self' | 'blank'
    state?: boolean;
    scriptUrl?: string;
    constructorOption?: any;
    constructorName?: string;
    hideAdminPanelUI?: boolean;
    group?: string;
    size?: {
        w: number
        h: number
    }
    added?: boolean

    [key: string]: any;
}

export interface WidgetLayoutItem {
    x: number;
    y: number;
    w: number;
    h: number;
    i: string;
    id: string;
}

declare global {
    interface Window {
        routePrefix: string;
        bindPublic: boolean;
        /**
         * Adminizer package version, written into the page by bindInertia. Use
         * this — not a build-time constant — to cache-bust stable-named assets:
         * the release pipeline bumps the version after vite has already built.
         */
        adminizerVersion?: string;
        /** Set by the main bundle; the assistant panel navigates through it. */
        InertiajsReact?: typeof import('@inertiajs/react');
        adminApi: typeof import('@/lib/admin-api').adminApi;
        __adminizerAiAssistantState__?: {
            isOpen: boolean;
            activeModel?: string;
        };
        /** Document handed to the assistant while its panel was still loading. */
        __adminizerAttachDoc__?: {
            id: string;
            title: string;
        };
    }
}

export interface Field {
    label: string;
    type: PropsFieldType;
    name: string;
    tooltip?: string;
    value: FieldValue;
    disabled?: boolean;
    required?: boolean;
    isIn?: string[] | object;
    options?: any;
    relatedModel?: string;
    canCreateRelated?: boolean;
    /** Part of the options came with the page: the rest are searched here */
    optionsUrl?: string;
}

export interface Catalog {
    catalogName: string,
    catalogId: string,
    catalogSlug: string,
    movingGroupsRootOnly: boolean,
    idList: string[],
    nodes: ModeModel[]
}

export interface CatalogTemplateComponentRecord {
    id: string;
    appName: string;
    catalog: string;
    type: string;
    component: string;
    exportName?: string;
    enabled: boolean;
}

export interface CatalogItem {
    actionHandlers: []
    allowedRoot: boolean
    urlPath: string
    type: string
    navigationModel: string
    name: string
    model: string
    isGroup: boolean
    icon: string
}

export interface CustomCatalogData {
    id: string | number;
    name: string;
    parentId: string | number | null;
    visible: undefined | boolean;
    isNavigation: boolean | undefined
    sortOrder: number
    icon: string
    type: string;
    marked?: boolean
    modelId: string | number
}

export interface AddCatalogProps {
    props: {
        actions: {
            link: string;
            id: string;
            title: string;
            icon: string;
        }[];
        notFound?: string
        search?: string,
        btnBack: {
            title: string;
            link: string;
        };
        fields: Field[];
        edit: boolean;
        view: boolean;
        btnSave: {
            title: string;
        },
        postLink: string,
    }
}

export interface DynamicComponent {
    default: FC<{
        parentId?: string | number
        callback: (item: any) => void
        item?: Record<string, any>
        update?: boolean
    }>;
}

export interface CatalogTemplateComponentProps {
    mode: 'create' | 'update';
    type: string;
    template: {
        type: string;
        data: any;
    };
    parentId: string | number;
    itemType: string | null;
    selectedItem?: Record<string, any>;
    messages: Record<string, string>;
    actions: {
        close: () => void;
        reload: (item?: any) => Promise<void>;
        openModelAdd: (model: string) => Promise<void>;
    };
}

export type CatalogTemplateComponentModule = {
    default?: FC<CatalogTemplateComponentProps>;
    [key: string]: FC<CatalogTemplateComponentProps> | undefined;
};

export interface DynamicActionComponent {
    default: FC<{
        items: any,
        callback: () => void
    }>;
}

export interface CatalogActions {
    type: string;
    displayTool: boolean;
    displayContext: boolean;
    selectedItemTypes: string[];
    id: string;
    icon: string;
    name: string
}


export interface Media {
    id: string,
    title: string,
    mimeType: string,
    variants: Media[]
    url: string,
    filename: string
    createdAt: string
    size: number
    tag: string
    meta: MediaMeta[]
}

export interface MediaMeta {
    id: string
    key: string
    value: string | Record<string, any>
    isPublic: boolean,
    createdAt: string
    updatedAt: string
    MediaManagerAPId: string
    parentId: null | string
}

export interface MediaProps {
    mediaList: Media[],
    messages: Record<string, string>,
    openMeta: (media: Media) => void
    crop: (media: Media) => void
    openVariant: (media: Media) => void
    destroy: (media: Media) => void
}

export interface NotificationProps {
    notifications: INotification[];
    onMarkAsRead: (notificationClass: string, id: string) => Promise<void>;
    loadingMore: boolean;
    onLoadMore: () => void;
    hasMore: boolean;
    messages: Record<string, string>
}
