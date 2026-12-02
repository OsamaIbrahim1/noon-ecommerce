import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { adminApi, errorMessage } from "./adminApi";

const STATUSES = ["Pending", "Placed", "Paid", "Delivered", "Cancelled", "Refunded"];

export default function Orders() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ data: [], pagination: { pages: 1, total: 0 } });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await adminApi.get("/order/admin/all", { status: status || undefined, page, size: 10 });
      setResult(data);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [status, page]);

  useEffect(() => {
    load();
  }, [load]);

  async function act(label, request) {
    try {
      await request();
      toast.success(label);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  const deliver = (order) => act("Marked as delivered", () => adminApi.put(`/order/orderDelivery/${order._id}`));
  const refund = (order) => {
    if (window.confirm("Refund this order?"))
      act("Refunded", () => adminApi.post(`/order/refund/${order._id}`));
  };

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h1 className="h3 fw-bolder m-0">Orders ({result.pagination.total})</h1>
        <select
          className="form-select w-auto"
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value);
          }}
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="table-responsive card">
        <table className="table align-middle m-0">
          <thead>
            <tr>
              <th>Date</th>
              <th>Customer</th>
              <th>Items</th>
              <th>Total</th>
              <th>Payment</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {result.data.map((order) => (
              <tr key={order._id}>
                <td>{new Date(order.createdAt).toLocaleDateString()}</td>
                <td>{order.user?.email ?? "deleted user"}</td>
                <td>{order.orderItems.map((i) => `${i.title} ×${i.quantity}`).join(", ")}</td>
                <td>{order.totalPrice} EGP</td>
                <td>{order.paymentMethod}</td>
                <td>
                  <span className={`status-badge status-${order.orderStatus}`}>{order.orderStatus}</span>
                </td>
                <td className="text-end">
                  {["Paid", "Placed"].includes(order.orderStatus) && (
                    <button className="btn btn-sm btn-success me-2" onClick={() => deliver(order)}>
                      Deliver
                    </button>
                  )}
                  {order.orderStatus === "Paid" && order.paymentMethod === "Stripe" && (
                    <button className="btn btn-sm btn-outline-danger" onClick={() => refund(order)}>
                      Refund
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {!loading && result.data.length === 0 && (
              <tr>
                <td colSpan="7" className="text-center text-muted py-4">
                  No orders
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="d-flex justify-content-center gap-2 mt-3">
        <button className="btn btn-outline-secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
          Previous
        </button>
        <span className="align-self-center">
          Page {page} of {Math.max(result.pagination.pages, 1)}
        </span>
        <button
          className="btn btn-outline-secondary"
          disabled={page >= result.pagination.pages}
          onClick={() => setPage(page + 1)}
        >
          Next
        </button>
      </div>
    </>
  );
}
