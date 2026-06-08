import API_CONFIG from "../utils/apiConstant";

const LS_URL_KEY = "voucher_api_url";
const LS_KEY_KEY = "voucher_api_key";

function getApiUrl(): string {
  return (
    localStorage.getItem(LS_URL_KEY) ||
    import.meta.env.VITE_VOUCHER_API_URL ||
    `${API_CONFIG.API_ENDPOINT}/admin/special-deals/requests`
  );
}

function getApiKey(): string {
  return (
    localStorage.getItem(LS_KEY_KEY) ||
    import.meta.env.VITE_VOUCHER_API_KEY ||
    ""
  );
}

export function setVoucherApiUrl(url: string): void {
  localStorage.setItem(LS_URL_KEY, url);
}

export function setVoucherApiKey(key: string): void {
  localStorage.setItem(LS_KEY_KEY, key);
}

export interface VoucherPayload {
  buyer: Record<string, unknown>;
  plan: Record<string, unknown>;
  pricing: Record<string, unknown>;
  promo: Record<string, unknown>;
  payment: Record<string, unknown>;
  source: string;
  metadata: Record<string, unknown>;
}

export interface VoucherResponse {
  success: boolean;
  voucher: {
    code: string;
    deal_code: string | null;
    plan_codes: number;
    redeem_url: string;
    expires_at: string | null;
  };
  order_id: string;
  message: string;
}

function normalizeResponse(data: Record<string, unknown>): VoucherResponse {
  if (!data) {
    return {
      success: true,
      voucher: {
        code: "",
        deal_code: null,
        plan_codes: 1,
        redeem_url: `${window.location.origin}/redeem`,
        expires_at: null,
      },
      order_id: "",
      message: "Voucher generated",
    };
  }

  const voucher = data.voucher;

  if (voucher && typeof voucher === "object") {
    const v = voucher as Record<string, unknown>;
    return {
      success: data.success === true,
      voucher: {
        code: String(v.code || v.voucherCode || data.code || ""),
        deal_code: (v.deal_code as string | null) ?? null,
        plan_codes: Number(v.plan_codes) || Number(data.plan_codes) || 1,
        redeem_url: String(v.redeem_url || data.redeem_url || `${window.location.origin}/redeem?code=${v.code || data.code}`),
        expires_at: (v.expires_at as string | null) ?? null,
      },
      order_id: String(data.order_id || ""),
      message: String(data.message || "Voucher generated"),
    };
  }

  const rootCode = String(data.code || data.voucherCode || "");
  return {
    success: true,
    voucher: {
      code: rootCode,
      deal_code: (data.deal_code as string | null) ?? null,
      plan_codes: Number(data.plan_codes) || 1,
      redeem_url: String(data.redeem_url || `${window.location.origin}/redeem?code=${rootCode}`),
      expires_at: (data.expires_at as string | null) ?? null,
    },
    order_id: String(data.order_id || ""),
    message: String(data.message || "Voucher generated"),
  };
}

export async function submitVoucherRequest(
  payload: VoucherPayload
): Promise<VoucherResponse> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  const apiKey = getApiKey();
  if (apiKey) {
    headers["X-Api-Key"] = apiKey;
  }

  const response = await fetch(getApiUrl(), {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      body?.message || body?.error?.message || `Voucher request failed (${response.status})`
    );
  }

  return normalizeResponse(body);
}
