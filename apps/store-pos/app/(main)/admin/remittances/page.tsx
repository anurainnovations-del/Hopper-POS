"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { AlertTriangle, CheckCircle2, Clock3, Loader2, XCircle } from "lucide-react";
import { usePermission, PagePermissions } from "@/contexts/PermissionContext";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/utils/supabase/client";

type RiderRow = {
  id: string;
  user_id: string;
  is_available: boolean;
  status: string;
  total_cod_collected: number | null;
  pending_remittance_amount: number | null;
  balance_to_remit: number | null;
};

type ProfileRow = {
  id: string;
  full_name: string | null;
};

type RemittanceRow = {
  id: string;
  rider_id: string;
  amount_claimed: number;
  proof_url: string;
  status: "pending" | "verified" | "rejected";
  rejection_reason: string | null;
  verified_by: string | null;
  verified_at: string | null;
  created_at: string;
};

type RiderSummary = {
  riderId: string;
  riderName: string;
  totalCodCollected: number;
  pendingVerification: number;
  availableToRemit: number;
};

type PendingQueueItem = {
  id: string;
  riderId: string;
  riderName: string;
  amountClaimed: number;
  proofUrl: string;
  submittedAt: string;
};

type OfficeForm = {
  riderId: string;
  amount: string;
  notes: string;
};

type Notice = {
  type: "success" | "error";
  message: string;
};

const formatPHP = (value: number) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

function formatDateTime(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function isHttpUrl(value: string) {
  return value.startsWith("http://") || value.startsWith("https://");
}

export default function AdminRemittancesPage() {
  const { hasPermission, loading: permissionLoading } = usePermission();
  const { session } = useAuth();

  const hasViewPermission = hasPermission("view", PagePermissions.MANAGEMENT);
  const hasEditPermission = hasPermission("edit", PagePermissions.MANAGEMENT);

  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const [summaries, setSummaries] = useState<RiderSummary[]>([]);
  const [queue, setQueue] = useState<PendingQueueItem[]>([]);

  const [selected, setSelected] = useState<PendingQueueItem | null>(null);
  const [selectedProofViewUrl, setSelectedProofViewUrl] = useState<string>("");
  const [proofLoading, setProofLoading] = useState(false);

  const [isRejectMode, setIsRejectMode] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [officeForm, setOfficeForm] = useState<OfficeForm>({ riderId: "", amount: "", notes: "" });
  const [isRecordingOffice, setIsRecordingOffice] = useState(false);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const clearModal = () => {
    setSelected(null);
    setSelectedProofViewUrl("");
    setProofLoading(false);
    setIsRejectMode(false);
    setRejectionReason("");
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setNotice(null);

    try {
      const { data: riderRows, error: riderError } = await supabase
        .from("riders")
        .select("id, user_id, is_available, status, total_cod_collected, pending_remittance_amount, balance_to_remit")
        .eq("is_available", true);

      if (riderError) throw riderError;

      const riders = (riderRows || []) as RiderRow[];
      if (riders.length === 0) {
        setSummaries([]);
        setQueue([]);
        setLoading(false);
        return;
      }

      const riderIds = riders.map((r) => r.id);
      const userIds = riders.map((r) => r.user_id);

      const [{ data: profilesData, error: profilesError }, { data: remittanceData, error: remittanceError }] =
        await Promise.all([
          supabase.from("profiles").select("id, full_name").in("id", userIds),
          supabase
            .from("remittances")
            .select("id, rider_id, amount_claimed, proof_url, status, rejection_reason, verified_by, verified_at, created_at")
            .eq("status", "pending")
            .in("rider_id", riderIds),
        ]);

      if (profilesError) throw profilesError;
      if (remittanceError) throw remittanceError;

      const profiles = (profilesData || []) as ProfileRow[];
      const remittances = (remittanceData || []) as RemittanceRow[];

      const profileNameByUserId = new Map<string, string>();
      for (const profile of profiles) {
        profileNameByUserId.set(profile.id, profile.full_name || "Unnamed Rider");
      }

      const nextSummaries: RiderSummary[] = riders
        .map((rider) => {
          const totalCodCollected = Number(rider.total_cod_collected || 0);
          const pending = Number(rider.pending_remittance_amount || 0);
          const availableToRemit = Number(rider.balance_to_remit || 0);
          return {
            riderId: rider.id,
            riderName: profileNameByUserId.get(rider.user_id) || "Unnamed Rider",
            totalCodCollected,
            pendingVerification: pending,
            availableToRemit,
          };
        })
        .sort((a, b) => b.totalCodCollected - a.totalCodCollected);

      const nextQueue: PendingQueueItem[] = remittances
        .map((r) => {
          const rider = riders.find((item) => item.id === r.rider_id);
          const riderName = rider ? profileNameByUserId.get(rider.user_id) || "Unnamed Rider" : "Unknown Rider";
          return {
            id: r.id,
            riderId: r.rider_id,
            riderName,
            amountClaimed: Number(r.amount_claimed || 0),
            proofUrl: r.proof_url,
            submittedAt: r.created_at,
          };
        })
        .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());

      setSummaries(nextSummaries);
      setQueue(nextQueue);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to load remittance data.";
      setNotice({ type: "error", message });
      setSummaries([]);
      setQueue([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!permissionLoading && hasViewPermission) {
      void loadData();
    }
  }, [permissionLoading, hasViewPermission, loadData]);

  const openProofModal = async (item: PendingQueueItem) => {
    setSelected(item);
    setProofLoading(true);
    setSelectedProofViewUrl("");

    try {
      if (isHttpUrl(item.proofUrl)) {
        setSelectedProofViewUrl(item.proofUrl);
      } else {
        const { data, error } = await supabase.storage
          .from("remittance-proofs")
          .createSignedUrl(item.proofUrl, 60 * 60);
        if (error) throw error;
        setSelectedProofViewUrl(data.signedUrl);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to load proof image.";
      setNotice({ type: "error", message });
    } finally {
      setProofLoading(false);
    }
  };

  const handleVerify = async () => {
    if (!selected || !session?.user?.id) {
      setNotice({ type: "error", message: "Session not found. Please sign in again." });
      return;
    }

    setActionLoadingId(selected.id);
    setNotice(null);

    try {
      const { error } = await supabase.rpc("admin_verify_remittance", {
        p_remittance_id: selected.id,
        p_admin_id: session.user.id,
      });
      if (error) throw error;

      setNotice({ type: "success", message: "Remittance verified successfully." });
      clearModal();
      await loadData();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Verification failed.";
      setNotice({ type: "error", message });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReject = async () => {
    if (!selected || !session?.user?.id) {
      setNotice({ type: "error", message: "Session not found. Please sign in again." });
      return;
    }

    if (!rejectionReason.trim()) {
      setNotice({ type: "error", message: "Rejection reason is required." });
      return;
    }

    setActionLoadingId(selected.id);
    setNotice(null);

    try {
      const { error } = await supabase.rpc("admin_reject_remittance", {
        p_remittance_id: selected.id,
        p_admin_id: session.user.id,
        p_rejection_reason: rejectionReason.trim(),
      });
      if (error) throw error;

      setNotice({ type: "success", message: "Remittance rejected." });
      clearModal();
      await loadData();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Rejection failed.";
      setNotice({ type: "error", message });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleRecordOfficeRemittance = async () => {
    if (!session?.user?.id) {
      setNotice({ type: "error", message: "Session not found. Please sign in again." });
      return;
    }

    if (!officeForm.riderId) {
      setNotice({ type: "error", message: "Please select a rider." });
      return;
    }

    const amount = Number(officeForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setNotice({ type: "error", message: "Please enter a valid amount greater than zero." });
      return;
    }

    setIsRecordingOffice(true);
    setNotice(null);

    try {
      const { error } = await supabase.rpc("admin_record_office_remittance", {
        p_rider_id: officeForm.riderId,
        p_amount_claimed: amount,
        p_admin_id: session.user.id,
        p_office_notes: officeForm.notes.trim() || null,
      });

      if (error) throw error;

      setOfficeForm({ riderId: "", amount: "", notes: "" });
      setNotice({ type: "success", message: "Office remittance recorded and verified." });
      await loadData();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to record office remittance.";
      setNotice({ type: "error", message });
    } finally {
      setIsRecordingOffice(false);
    }
  };

  const totals = useMemo(() => {
    return summaries.reduce(
      (acc, rider) => {
        acc.totalCod += rider.totalCodCollected;
        acc.pending += rider.pendingVerification;
        acc.available += rider.availableToRemit;
        return acc;
      },
      { totalCod: 0, pending: 0, available: 0 },
    );
  }, [summaries]);

  if (permissionLoading) return <div className="p-4">Loading permissions...</div>;
  if (!hasViewPermission) return <div className="p-4">You do not have permission to access this page.</div>;

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Remittance Management</h1>
          <p className="text-sm text-gray-500 mt-1">Verify rider-submitted COD remittances before clearing balances.</p>
        </div>
        <button
          onClick={() => void loadData()}
          className="px-4 py-2 rounded-lg border border-gray-200 text-sm font-semibold hover:bg-gray-50"
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {notice && (
        <div className="fixed bottom-5 right-5 z-[60]">
          <div
            className={`rounded-xl border px-4 py-3 text-sm flex items-center gap-2 shadow-lg bg-white min-w-[280px] ${
              notice.type === "success"
                ? "border-green-200 text-green-700"
                : "border-red-200 text-red-700"
            }`}
          >
            {notice.type === "success" ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
            <span>{notice.message}</span>
          </div>
        </div>
      )}

      <section className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <p className="text-xs uppercase tracking-wider text-gray-500">Total COD Collected</p>
            <p className="text-2xl font-bold text-gray-900 mt-2">{formatPHP(totals.totalCod)}</p>
          </div>
          <div className="rounded-2xl border border-amber-100 bg-amber-50 p-5 shadow-sm">
            <p className="text-xs uppercase tracking-wider text-amber-700">Pending Verification</p>
            <p className="text-2xl font-bold text-amber-800 mt-2">{formatPHP(totals.pending)}</p>
          </div>
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-5 shadow-sm">
            <p className="text-xs uppercase tracking-wider text-emerald-700">Available to Remit</p>
            <p className="text-2xl font-bold text-emerald-800 mt-2">{formatPHP(totals.available)}</p>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <h2 className="font-semibold text-gray-900">Rider Earnings Summary</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="text-left px-5 py-3 font-semibold">Rider</th>
                  <th className="text-right px-5 py-3 font-semibold">Total COD Collected</th>
                  <th className="text-right px-5 py-3 font-semibold">Pending Verification</th>
                  <th className="text-right px-5 py-3 font-semibold">Available to Remit</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td className="px-5 py-8 text-gray-500" colSpan={4}>
                      <div className="flex items-center gap-2">
                        <Loader2 size={16} className="animate-spin" />
                        Loading rider summaries...
                      </div>
                    </td>
                  </tr>
                ) : summaries.length === 0 ? (
                  <tr>
                    <td className="px-5 py-8 text-gray-500" colSpan={4}>No active riders found.</td>
                  </tr>
                ) : (
                  summaries.map((rider) => (
                    <tr key={rider.riderId} className="border-t border-gray-100">
                      <td className="px-5 py-3 font-medium text-gray-800">{rider.riderName}</td>
                      <td className="px-5 py-3 text-right">{formatPHP(rider.totalCodCollected)}</td>
                      <td className="px-5 py-3 text-right text-amber-700">{formatPHP(rider.pendingVerification)}</td>
                      <td className="px-5 py-3 text-right text-emerald-700">{formatPHP(rider.availableToRemit)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-semibold text-gray-900">Verification Queue</h2>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2.5 py-1">
            <Clock3 size={12} />
            {queue.length} pending
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="text-left px-5 py-3 font-semibold">Rider Name</th>
                <th className="text-right px-5 py-3 font-semibold">Amount Claimed</th>
                <th className="text-left px-5 py-3 font-semibold">Date Submitted</th>
                <th className="text-right px-5 py-3 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td className="px-5 py-8 text-gray-500" colSpan={4}>
                    <div className="flex items-center gap-2">
                      <Loader2 size={16} className="animate-spin" />
                      Loading queue...
                    </div>
                  </td>
                </tr>
              ) : queue.length === 0 ? (
                <tr>
                  <td className="px-5 py-8 text-gray-500" colSpan={4}>No pending remittances right now.</td>
                </tr>
              ) : (
                queue.map((item) => (
                  <tr key={item.id} className="border-t border-gray-100">
                    <td className="px-5 py-3 font-medium text-gray-800">{item.riderName}</td>
                    <td className="px-5 py-3 text-right font-semibold text-gray-900">{formatPHP(item.amountClaimed)}</td>
                    <td className="px-5 py-3 text-gray-600">{formatDateTime(item.submittedAt)}</td>
                    <td className="px-5 py-3 text-right">
                      <button
                        className="px-3 py-2 rounded-lg border border-gray-200 text-xs font-semibold hover:bg-gray-50"
                        onClick={() => void openProofModal(item)}
                      >
                        View Proof
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-gray-100 bg-white shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-900">Office Remittance (Walk-in)</h2>
          <p className="text-xs text-gray-500 mt-1">Use this when a rider remits directly at the office. It records as verified immediately.</p>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-3">
          <select
            value={officeForm.riderId}
            onChange={(e) => setOfficeForm((prev) => ({ ...prev, riderId: e.target.value }))}
            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm"
            disabled={!hasEditPermission || isRecordingOffice}
          >
            <option value="">Select rider</option>
            {summaries.map((item) => (
              <option key={item.riderId} value={item.riderId}>
                {item.riderName}
              </option>
            ))}
          </select>

          <input
            type="number"
            min="0"
            step="0.01"
            value={officeForm.amount}
            onChange={(e) => setOfficeForm((prev) => ({ ...prev, amount: e.target.value }))}
            placeholder="Amount remitted"
            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm"
            disabled={!hasEditPermission || isRecordingOffice}
          />

          <button
            onClick={() => void handleRecordOfficeRemittance()}
            className="px-4 py-2.5 rounded-xl bg-[var(--accent)] text-white text-sm font-semibold hover:bg-black disabled:opacity-50"
            disabled={!hasEditPermission || isRecordingOffice}
          >
            {isRecordingOffice ? "Recording..." : "Record Office Remittance"}
          </button>

          <textarea
            value={officeForm.notes}
            onChange={(e) => setOfficeForm((prev) => ({ ...prev, notes: e.target.value }))}
            placeholder="Optional notes (cash count, OR no., etc.)"
            className="md:col-span-3 w-full min-h-[96px] border border-gray-200 rounded-xl px-3 py-2.5 text-sm"
            disabled={!hasEditPermission || isRecordingOffice}
          />
        </div>
      </section>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={clearModal} />
          <div className="relative w-full max-w-5xl bg-white rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-gray-900">Remittance Proof Review</h3>
                <p className="text-xs text-gray-500 mt-0.5">{selected.riderName} • Submitted {formatDateTime(selected.submittedAt)}</p>
              </div>
              <button
                onClick={clearModal}
                className="w-8 h-8 rounded-lg border border-gray-200 hover:bg-gray-50 flex items-center justify-center"
              >
                <XCircle size={16} className="text-gray-500" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-0">
              <div className="min-h-[340px] bg-gray-50 border-r border-gray-100 relative">
                {proofLoading ? (
                  <div className="absolute inset-0 flex items-center justify-center text-gray-500 gap-2">
                    <Loader2 size={16} className="animate-spin" />
                    Loading proof image...
                  </div>
                ) : selectedProofViewUrl ? (
                  <Image
                    src={selectedProofViewUrl}
                    alt="Proof of remittance"
                    fill
                    className="object-contain"
                    sizes="(max-width: 768px) 100vw, 50vw"
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-gray-500 px-6 text-center">
                    Unable to render proof image.
                  </div>
                )}
              </div>

              <div className="p-5 space-y-4">
                <div className="rounded-xl border border-gray-100 p-4">
                  <p className="text-xs uppercase tracking-wider text-gray-500">Amount Claimed</p>
                  <p className="text-2xl font-bold text-gray-900 mt-1">{formatPHP(selected.amountClaimed)}</p>
                </div>

                {isRejectMode && (
                  <div className="space-y-2">
                    <label className="text-xs font-semibold uppercase tracking-wider text-gray-600">Rejection Reason</label>
                    <textarea
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="Add a clear reason (e.g. blurry image, amount mismatch)."
                      className="w-full min-h-[120px] border border-gray-200 rounded-xl p-3 text-sm outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
                    />
                  </div>
                )}

                <div className="pt-1 flex items-center justify-end gap-2">
                  {!isRejectMode && (
                    <button
                      onClick={() => setIsRejectMode(true)}
                      className="px-4 py-2 rounded-lg border border-red-200 text-red-700 text-sm font-semibold hover:bg-red-50"
                      disabled={!hasEditPermission || actionLoadingId === selected.id}
                    >
                      Reject
                    </button>
                  )}

                  {isRejectMode && (
                    <button
                      onClick={() => {
                        setIsRejectMode(false);
                        setRejectionReason("");
                      }}
                      className="px-4 py-2 rounded-lg border border-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-50"
                      disabled={actionLoadingId === selected.id}
                    >
                      Cancel
                    </button>
                  )}

                  {isRejectMode ? (
                    <button
                      onClick={() => void handleReject()}
                      className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-50"
                      disabled={!hasEditPermission || actionLoadingId === selected.id}
                    >
                      {actionLoadingId === selected.id ? "Rejecting..." : "Submit Rejection"}
                    </button>
                  ) : (
                    <button
                      onClick={() => void handleVerify()}
                      className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50"
                      disabled={!hasEditPermission || actionLoadingId === selected.id}
                    >
                      {actionLoadingId === selected.id ? "Verifying..." : "Verify & Clear Balance"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
