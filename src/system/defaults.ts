'use strict'
import {AdminpanelConfig} from "../interfaces/adminpanelConfig";
import timezones from "../lib/timezones";
import addUser from "../controllers/addUser.js";
import editUser from "../controllers/editUser.js";
import addGroup from "../controllers/addGroup.js";
import editGroup from "../controllers/editGroup.js";

/**
 * Default admin config
 */
let adminpanelConfig: AdminpanelConfig = {
    /** Default route prefix */
    routePrefix: '/adminizer',

    list: {
        defaultPageSize: 50
    },

    /**
     * Name of model identifier field
     */
    identifierField: 'id',

    /**
     * Policies
     */
    middlewares: [],

    /**
     * Base navbar configuration
     */
    navbar: {
        // List of additional actions
        additionalLinks: [
            {
                link: '/adminizer/user-filters',
                title: 'User Filters',
                id: 'user-filters',
                icon: 'filter_list',
                section: 'System',
                type: 'self'
            }
        ],
        // Icons for the two sections the panel ships with. Projects may add
        // their own sections here, or override these.
        sections: {
            Platform: { icon: 'dashboard' },
            System: { icon: 'settings' }
        }
    },

    brand: {
        link: null
    },

    /**
     * List of admin pages
     */
    models: {
        User: {
            title: "Users",
            model: "User",
            icon: "people",
            navbar: {
                section: "System"
            },
            add: {
                controller: addUser
            },
            edit: {
                controller: editUser
            },
            fields: {
                login: {
                    title: 'User login',
                },
                fullName: {
                    title: 'Full Name'
                },
                password: {
                    title: 'Password',
                },
                isAdministrator: {
                    title: 'is administrator'
                },
                isConfirmed: {
                    title: 'Confirmed'
                },
                email: {
                    title: 'Email'
                },
                avatar: {
                    title: 'Avatar'
                },
                expires: {
                    title: 'Expires'
                },
                widgets: {
                    title: 'Widgets'
                }
            },
            list: {
                fields: {
                    createdAt: { visible: false },
                    updatedAt: { visible: false },
                    id: { visible: false },
                    email: { visible: false },
                    passwordHashed: { visible: false },
                    apiKey: { visible: false },
                    timezone: { visible: false },
                    locale: { visible: false },
                    isDeleted: { visible: false },
                    isActive: { visible: false },
                    groups: { visible: false }
                }
            }
        },
        Group: {
            title: "Groups",
            model: "Group",
            icon: "group_add",
            navbar: {
                section: "System"
            },
            add: {
                controller: addGroup
            },
            edit: {
                controller: editGroup
            },
            fields: {
                name: {
                    title: 'Name'
                },
                description: {
                    title: 'Description'
                },
                tokens: {
                    title: 'Rights'
                },
                users: {
                    title: 'Users'
                }
            },
            list: {
                fields: {
                    createdAt: { visible: false },
                    updatedAt: { visible: false },
                    id: { visible: false },
                }
            }
        }
    },

    translation: {
        locales: ['en', 'ru'],
        directory: `config/locales/adminpanel`,
        defaultLocale: 'en'
    },

    /**
     * List of sections in head
     */
    sections: [],
    package: {version: "4.0.0"},
    showVersion: true,
    timezones: timezones,
    styles: [],
    scripts: {
        header: [],
        footer: []
    },

    security: {
        csrf: true
    },

    registration: {
        enable: false,
        defaultUserGroup: "guest",
        confirmationRequired: true
    },

    auth: {
        enable: false,
        captcha: true
    },
    bind: {
        public: true
    },
    
    /** 
     * Experimental feature
     */
    notifications: {
        enabled: false
    },
    /** 
     * Experimental feature
     */
    history: {
        enabled: false
    },

    aiAssistant: {
        enabled: false
    },
    cors: {
        enabled: false,
        origin: 'http://localhost:8080',
        path: 'api/*'
    },
    filters: {
        enabled: false
    }
}


export function setDefaultConfig(config: AdminpanelConfig) {
    adminpanelConfig = config;
}

export function getDefaultConfig() {
    return adminpanelConfig;
}

export function defaults() {
    return {
        adminpanel: adminpanelConfig
    }
}
