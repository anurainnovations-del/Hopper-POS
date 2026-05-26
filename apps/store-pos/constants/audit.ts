export const AUDIT_TABLES = {
    ORDERS: 'orders',
    INVENTORY_ITEMS: 'inventory_items',
    INGREDIENT_INVENTORY: 'ingredient_inventory',
    PRODUCTS: 'products',
    RAW_INGREDIENTS: 'raw_ingredients',
    MODIFIER_GROUPS: 'modifier_groups',
    MODIFIERS: 'modifiers',
    PRODUCT_MODIFIER_GROUPS: 'product_modifier_groups',
    STORES: 'stores',
    PROFILES: 'profiles',
    STORE_CATEGORIES: 'store_categories',
} as const;

export const AUDIT_ACTIONS = {
    CREATE: 'CREATE',
    UPDATE: 'UPDATE',
    DELETE: 'DELETE',
    LOGIN: 'LOGIN',
    LOGOUT: 'LOGOUT',
} as const;

export const AUDIT_TABLE_OPTIONS = [
    { value: '', label: 'All Tables' },
    { value: AUDIT_TABLES.ORDERS, label: 'Orders' },
    { value: AUDIT_TABLES.INVENTORY_ITEMS, label: 'Store Inventory' },
    { value: AUDIT_TABLES.INGREDIENT_INVENTORY, label: 'Store Ingredients' },
    { value: AUDIT_TABLES.PRODUCTS, label: 'Product Catalog' },
    { value: AUDIT_TABLES.RAW_INGREDIENTS, label: 'Ingredient Catalog' },
    { value: AUDIT_TABLES.MODIFIER_GROUPS, label: 'Modifier Groups' },
    { value: AUDIT_TABLES.MODIFIERS, label: 'Modifiers' },
    { value: AUDIT_TABLES.PRODUCT_MODIFIER_GROUPS, label: 'Product Modifiers' },
    { value: AUDIT_TABLES.STORES, label: 'Store Settings' },
    { value: AUDIT_TABLES.PROFILES, label: 'Authentication & Profiles' },
    { value: AUDIT_TABLES.STORE_CATEGORIES, label: 'Store Categories' },
];

export const AUDIT_ACTION_OPTIONS = [
    { value: '', label: 'All Actions' },
    { value: AUDIT_ACTIONS.CREATE, label: 'Create' },
    { value: AUDIT_ACTIONS.UPDATE, label: 'Update' },
    { value: AUDIT_ACTIONS.DELETE, label: 'Delete' },
    { value: AUDIT_ACTIONS.LOGIN, label: 'Login' },
    { value: AUDIT_ACTIONS.LOGOUT, label: 'Logout' },
];
