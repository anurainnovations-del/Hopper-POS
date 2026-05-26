export { createProductsAPI } from "./products";
export { createOrdersAPI } from "./orders";
export { createStoresAPI } from "./stores";
export { createProfilesAPI } from "./profiles";
export { createRidersAPI } from "./riders";
export { createInventoryAPI } from "./inventory";
export { createIngredientsAPI } from "./ingredients";
export { createStaffAPI } from "./staff";
export { createAuditLogAPI } from "./audit";
export { createModifiersAPI } from "./modifiers";
export { createHomeAPI } from "./home";
export type {
  HomeDataPayload,
  HomeOrderCountRow,
  HomeOrderItemRow,
} from "./home";
export type {
  ApiResult,
  ApiError,
  PaginationOptions,
  PaginatedResponse,
} from "./utils";

export { handleError, requireAuth, getPaginationRange } from "./utils";
