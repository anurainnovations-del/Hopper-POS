import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

type DenoRuntime = {
  env: {
    get: (key: string) => string | undefined;
  };
  serve: (handler: (request: Request) => Response | Promise<Response>) => void;
};

type OrderRow = {
  id: string;
  order_number: string | null;
  status: string | null;
  customer_id: string | null;
  store_id: string | null;
  rider_id: string | null;
  store: { name?: string | null } | Array<{ name?: string | null }> | null;
};

type RequestPayload = {
  orderId?: unknown;
  status?: unknown;
};

type ExpoPushTicket = {
  status?: string;
  id?: string;
  message?: string;
  details?: {
    error?: string;
  } & Record<string, unknown>;
};

type ExpoPushApiResponse = {
  data?: ExpoPushTicket | ExpoPushTicket[];
  errors?: unknown[];
};

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const JSON_HEADERS = {
  ...CORS_HEADERS,
  "Content-Type": "application/json",
};

const TARGET_STATUSES = new Set([
  "CONFIRMED",
  "READY",
  "PICKED_UP",
  "DELIVERED",
  "COMPLETED",
]);

function jsonResponse(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: JSON_HEADERS,
  });
}

function toNormalizedStatus(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toUpperCase();
}

function extractStoreName(order: OrderRow): string {
  if (!order.store) {
    return "the store";
  }

  if (Array.isArray(order.store)) {
    return order.store[0]?.name?.trim() || "the store";
  }

  return order.store.name?.trim() || "the store";
}

function createOrderNotificationMessage(order: OrderRow): {
  title: string;
  body: string;
} {
  const normalizedStatus = toNormalizedStatus(order.status);
  const orderLabel = order.order_number || order.id;
  const storeName = extractStoreName(order);

  if (normalizedStatus === "CONFIRMED") {
    return {
      title: "Order Confirmed",
      body: `Your order #${orderLabel} has been confirmed by ${storeName}.`,
    };
  }

  if (normalizedStatus === "READY") {
    return {
      title: "Order Ready",
      body: `Your order #${orderLabel} is ready and will be delivered soon.`,
    };
  }

  if (normalizedStatus === "PICKED_UP") {
    return {
      title: "Order On The Way",
      body: `Your order #${orderLabel} has been picked up and is on the way.`,
    };
  }

  return {
    title: "Order Delivered",
    body: `Your order #${orderLabel} has been delivered. Enjoy your meal!`,
  };
}

function getDenoRuntime(): DenoRuntime {
  const runtime = (globalThis as typeof globalThis & { Deno?: DenoRuntime })
    .Deno;
  if (!runtime) {
    throw new Error("Deno runtime is required for this function.");
  }

  return runtime;
}

function getRequiredEnv(deno: DenoRuntime, key: string): string {
  const value = deno.env.get(key);
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }

  return value;
}

function isValidExpoPushToken(token: string): boolean {
  return /^(Expo|Exponent)PushToken\[[^\]]+\]$/.test(token);
}

function extractExpoTicket(result: unknown): ExpoPushTicket | null {
  if (!result || typeof result !== "object") {
    return null;
  }

  const payload = result as ExpoPushApiResponse;
  const rawData = payload.data;

  if (!rawData) {
    return null;
  }

  if (Array.isArray(rawData)) {
    return rawData[0] ?? null;
  }

  return rawData;
}

async function isCallerAuthorized(
  adminClient: ReturnType<typeof createClient>,
  callerUserId: string,
  order: OrderRow,
): Promise<{ ok: true } | { ok: false; error: Response }> {
  const { data: callerProfile, error: callerProfileError } = await adminClient
    .from("profiles")
    .select("role")
    .eq("id", callerUserId)
    .maybeSingle();

  if (callerProfileError) {
    return {
      ok: false,
      error: jsonResponse(500, {
        error: `Failed to verify caller profile: ${callerProfileError.message}`,
      }),
    };
  }

  const callerRole = String(callerProfile?.role || "")
    .trim()
    .toUpperCase();

  let authorized = callerUserId === order.customer_id;

  if (callerRole === "ADMIN" || callerRole === "SUPER_ADMIN") {
    authorized = true;
  }

  if (!authorized && order.store_id) {
    const [{ data: ownedStore }, { data: staffLink }] = await Promise.all([
      adminClient
        .from("stores")
        .select("id")
        .eq("id", order.store_id)
        .eq("owner_id", callerUserId)
        .maybeSingle(),
      adminClient
        .from("staffs")
        .select("staff_id")
        .eq("staff_id", callerUserId)
        .eq("store_id", order.store_id)
        .maybeSingle(),
    ]);

    if (ownedStore || staffLink) {
      authorized = true;
    }
  }

  if (!authorized && order.rider_id) {
    const { data: riderLink } = await adminClient
      .from("riders")
      .select("id")
      .eq("id", order.rider_id)
      .eq("user_id", callerUserId)
      .maybeSingle();

    if (riderLink) {
      authorized = true;
    }
  }

  if (!authorized) {
    return {
      ok: false,
      error: jsonResponse(403, {
        error: "Caller is not allowed to notify this order.",
      }),
    };
  }

  return { ok: true };
}

const deno = getDenoRuntime();

deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  if (request.method !== "POST") {
    return jsonResponse(405, { error: "Method not allowed" });
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization) {
    return jsonResponse(401, { error: "Missing auth header." });
  }

  let payload: RequestPayload;
  try {
    payload = (await request.json()) as RequestPayload;
  } catch {
    return jsonResponse(400, { error: "Invalid request body." });
  }

  const orderId = String(payload.orderId ?? "").trim();
  if (!orderId) {
    return jsonResponse(400, { error: "orderId is required." });
  }

  let supabaseUrl: string;
  let supabaseServiceRoleKey: string;

  try {
    supabaseUrl = getRequiredEnv(deno, "SUPABASE_URL");
    supabaseServiceRoleKey = getRequiredEnv(deno, "SUPABASE_SERVICE_ROLE_KEY");
  } catch {
    return jsonResponse(500, {
      error: "Supabase function environment is incomplete.",
    });
  }

  const bearerToken = authorization.replace(/^Bearer\s+/i, "").trim();
  if (!bearerToken) {
    return jsonResponse(401, { error: "Missing bearer token." });
  }

  const adminClient = createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const {
    data: { user },
    error: authError,
  } = await adminClient.auth.getUser(bearerToken);

  if (authError || !user) {
    return jsonResponse(401, { error: "Unauthorized." });
  }

  const { data: orderData, error: orderError } = await adminClient
    .from("orders")
    .select(
      "id, order_number, status, customer_id, store_id, rider_id, store:stores(name)",
    )
    .eq("id", orderId)
    .maybeSingle();

  if (orderError) {
    return jsonResponse(500, {
      error: `Failed to read order: ${orderError.message}`,
    });
  }

  const order = (orderData || null) as OrderRow | null;
  if (!order) {
    return jsonResponse(404, { error: "Order not found." });
  }

  const normalizedStatus = toNormalizedStatus(order.status);
  if (!TARGET_STATUSES.has(normalizedStatus)) {
    return jsonResponse(200, {
      sent: false,
      reason: "status_not_targeted",
      status: normalizedStatus,
    });
  }

  const requestedStatus = toNormalizedStatus(payload.status);
  if (requestedStatus && requestedStatus !== normalizedStatus) {
    return jsonResponse(200, {
      sent: false,
      reason: "status_mismatch",
      requestedStatus,
      actualStatus: normalizedStatus,
    });
  }

  const authorizationResult = await isCallerAuthorized(
    adminClient,
    user.id,
    order,
  );
  if ("error" in authorizationResult) {
    return authorizationResult.error;
  }

  if (!order.customer_id) {
    return jsonResponse(200, {
      sent: false,
      reason: "order_has_no_customer",
    });
  }

  const { data: customerProfile, error: customerProfileError } =
    await adminClient
      .from("profiles")
      .select("expo_push_token")
      .eq("id", order.customer_id)
      .maybeSingle();

  if (customerProfileError) {
    return jsonResponse(500, {
      error: `Failed to read customer push token: ${customerProfileError.message}`,
    });
  }

  const pushToken = String(customerProfile?.expo_push_token || "").trim();
  if (!pushToken) {
    return jsonResponse(200, {
      sent: false,
      reason: "missing_push_token",
    });
  }

  if (!isValidExpoPushToken(pushToken)) {
    return jsonResponse(200, {
      sent: false,
      reason: "invalid_push_token_format",
      tokenPreview: `${pushToken.slice(0, 20)}...`,
    });
  }

  const notification = createOrderNotificationMessage(order);

  const expoHeaders: Record<string, string> = {
    "Content-Type": "application/json",
  };

  const expoAccessToken = deno.env.get("EXPO_ACCESS_TOKEN");
  if (expoAccessToken) {
    expoHeaders.Authorization = `Bearer ${expoAccessToken}`;
  }

  const expoResponse = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: expoHeaders,
    body: JSON.stringify({
      to: pushToken,
      title: notification.title,
      body: notification.body,
      sound: "default",
      channelId: "order-updates",
      priority: "high",
      data: {
        type: "order_status",
        orderId: order.id,
        orderNumber: order.order_number,
        status: normalizedStatus,
      },
    }),
  });

  const expoResult = await expoResponse.json().catch(() => null);
  if (!expoResponse.ok) {
    return jsonResponse(502, {
      error: "Expo push API request failed.",
      status: expoResponse.status,
      details: expoResult,
    });
  }

  const expoTicket = extractExpoTicket(expoResult);
  if (!expoTicket) {
    return jsonResponse(200, {
      sent: false,
      reason: "invalid_expo_ticket_response",
      status: normalizedStatus,
      expoResult,
    });
  }

  if (expoTicket.status !== "ok") {
    if (
      expoTicket.details?.error === "DeviceNotRegistered" &&
      order.customer_id
    ) {
      await adminClient
        .from("profiles")
        .update({
          expo_push_token: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", order.customer_id);
    }

    return jsonResponse(200, {
      sent: false,
      reason: "expo_ticket_error",
      status: normalizedStatus,
      expoTicket,
    });
  }

  return jsonResponse(200, {
    sent: true,
    status: normalizedStatus,
    expoTicket,
  });
});
