import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Result wrapper for API responses
 */
export type ApiResult<T> = 
  | { success: true; data: T }
  | { success: false; error: string };

/**
 * Error response from Supabase
 */
export interface ApiError {
  message: string;
  code?: string;
  details?: string;
  hint?: string;
}

/**
 * Handle Supabase errors and return formatted error
 */
export function handleError(error: unknown): ApiError {
  if (error && typeof error === 'object' && 'message' in error) {
    return {
      message: (error as any).message || 'An error occurred',
      code: (error as any).code,
      details: (error as any).details,
      hint: (error as any).hint,
    };
  }
  return {
    message: error instanceof Error ? error.message : 'Unknown error',
  };
}

/**
 * Wrap async operations with error handling
 */
export async function withErrorHandling<T>(
  operation: () => Promise<T>
): Promise<ApiResult<T>> {
  try {
    const data = await operation();
    return { success: true, data };
  } catch (error) {
    const apiError = handleError(error);
    return { success: false, error: apiError.message };
  }
}

/**
 * Check if user is authenticated
 */
export async function requireAuth(supabase: SupabaseClient): Promise<string> {
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    throw new Error('Authentication required');
  }
  
  return user.id;
}

/**
 * Pagination options
 */
export interface PaginationOptions {
  page?: number;
  pageSize?: number;
}

/**
 * Calculate pagination range
 */
export function getPaginationRange(options: PaginationOptions = {}) {
  const page = options.page || 1;
  const pageSize = options.pageSize || 20;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  
  return { from, to };
}

/**
 * Paginated response
 */
export interface PaginatedResponse<T> {
  data: T[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
}
