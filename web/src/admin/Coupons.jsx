import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { adminApi, errorMessage } from "./adminApi";

const emptyForm = { couponCode: "", couponAmount: "", type: "percent", fromDate: "", toDate: "" };

// <input type="datetime-local"> gives "2026-12-01T10:00" in local time; the API wants ISO.
const toIso = (value) => new Date(value).toISOString();

export default function Coupons() {
  const [coupons, setCoupons] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    adminApi
      .get("/coupon/getAllCouponsWithPagination", { page: 1, size: 50 })
      .then(({ data }) => setCoupons(data.data || []))
      .catch(() => setCoupons([]));
  }, []);

  useEffect(load, [load]);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function create(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await adminApi.post("/coupon/addCoupon", {
        couponCode: form.couponCode.trim(),
        couponAmount: Number(form.couponAmount),
        isPercentage: form.type === "percent",
        isFixed: form.type === "fixed",
        fromDate: toIso(form.fromDate),
        toDate: toIso(form.toDate),
        Users: [], // no assigned users = every customer can use it once
      });
      toast.success("Coupon created");
      setForm(emptyForm);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function toggle(coupon) {
    try {
      await adminApi.patch("/coupon/enableAndDesableCoupon", null, { couponId: coupon._id });
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  const input = "form-control";
  return (
    <>
      <h1 className="h3 fw-bolder mb-4">Coupons</h1>

      <form onSubmit={create} className="card mb-4">
        <div className="card-body">
          <h2 className="h6 fw-bold mb-3">New coupon</h2>
          <div className="row g-3">
            <div className="col-md-3">
              <label className="form-label small">Code (3-10 letters/numbers)</label>
              <input className={input} required minLength={3} maxLength={10} pattern="[A-Za-z0-9]+" value={form.couponCode} onChange={set("couponCode")} placeholder="SAVE10" />
            </div>
            <div className="col-md-2">
              <label className="form-label small">Type</label>
              <select className="form-select" value={form.type} onChange={set("type")}>
                <option value="percent">Percentage %</option>
                <option value="fixed">Fixed EGP</option>
              </select>
            </div>
            <div className="col-md-2">
              <label className="form-label small">Amount</label>
              <input className={input} type="number" min="1" max={form.type === "percent" ? 100 : undefined} required value={form.couponAmount} onChange={set("couponAmount")} />
            </div>
            <div className="col-md-2">
              <label className="form-label small">From</label>
              <input className={input} type="datetime-local" required value={form.fromDate} onChange={set("fromDate")} />
            </div>
            <div className="col-md-3">
              <label className="form-label small">To</label>
              <input className={input} type="datetime-local" required value={form.toDate} onChange={set("toDate")} />
            </div>
          </div>
          <div className="d-flex justify-content-between align-items-center mt-3">
            <span className="small text-muted">Customers enter the code at checkout. Each customer can use it once.</span>
            <button className="btn bg-main px-4" disabled={busy}>
              {busy ? "Saving…" : "Create coupon"}
            </button>
          </div>
        </div>
      </form>

      <div className="table-responsive card">
        <table className="table align-middle m-0">
          <thead>
            <tr><th>Code</th><th>Discount</th><th>Valid</th><th>Status</th><th /></tr>
          </thead>
          <tbody>
            {coupons.map((c) => (
              <tr key={c._id}>
                <td className="fw-bold text-uppercase">{c.couponCode}</td>
                <td>{c.isPercentage ? `${c.couponAmount}%` : `${c.couponAmount} EGP`}</td>
                <td className="small">
                  {new Date(c.fromDate).toLocaleDateString()} → {new Date(c.toDate).toLocaleDateString()}
                </td>
                <td>
                  <span className={`status-badge ${c.couponCondition === "enabled" ? "status-Delivered" : "status-Cancelled"}`}>
                    {c.couponCondition}
                  </span>
                </td>
                <td className="text-end">
                  <button className="btn btn-sm btn-outline-secondary" onClick={() => toggle(c)}>
                    {c.couponCondition === "enabled" ? "Disable" : "Enable"}
                  </button>
                </td>
              </tr>
            ))}
            {coupons.length === 0 && (
              <tr><td colSpan="5" className="text-center text-muted py-4">No coupons yet</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
