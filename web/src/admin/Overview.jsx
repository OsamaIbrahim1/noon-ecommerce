import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { adminApi, errorMessage } from "./adminApi";

const Card = ({ title, value, hint, icon }) => (
  <div className="col-6 col-xl-3">
    <div className="card stat-card h-100">
      <div className="card-body d-flex justify-content-between align-items-start">
        <div>
          <div className="text-muted small">{title}</div>
          <div className="fs-3 fw-bolder">{value}</div>
          {hint && <div className="small text-muted">{hint}</div>}
        </div>
        <div className="icon">
          <i className={`fa-solid ${icon}`}></i>
        </div>
      </div>
    </div>
  </div>
);

const money = (n) => Number(n).toLocaleString(undefined, { maximumFractionDigits: 0 });
const shortDate = (iso) => new Date(iso + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });

// "Nice" top value for the y axis: 1, 2, 5 times a power of ten.
function niceMax(value) {
  if (value <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(value));
  const n = value / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}

// Plain SVG bar chart (no chart library): one bar per day, hover for the exact numbers.
function DailyChart({ daily, metric }) {
  const [hover, setHover] = useState(null);
  const W = 720, H = 240, left = 48, right = 8, top = 12, bottom = 28;
  const values = daily.map((d) => d[metric]);
  const max = niceMax(Math.max(...values, 0));
  const inner = { w: W - left - right, h: H - top - bottom };
  const slot = inner.w / daily.length;
  const barW = Math.max(2, Math.min(24, slot * 0.7));
  const y = (v) => top + inner.h - (v / max) * inner.h;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const labelEvery = Math.ceil(daily.length / 8);
  const active = hover != null ? daily[hover] : null;

  return (
    <div className="position-relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-100" role="img" aria-label={`Daily ${metric} for the last ${daily.length} days`} onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={left} x2={W - right} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeWidth="1" />
            <text x={left - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="currentColor" opacity="0.6">
              {metric === "revenue" ? money(t) : Math.round(t)}
            </text>
          </g>
        ))}
        {daily.map((d, i) => {
          const x = left + i * slot + (slot - barW) / 2;
          const h = Math.max(d[metric] > 0 ? 2 : 0, inner.h - (y(d[metric]) - top));
          return (
            <g key={d.date} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0}>
              <rect x={left + i * slot} y={top} width={slot} height={inner.h} fill="transparent" />
              <rect x={x} y={top + inner.h - h} width={barW} height={h} rx="3" fill="var(--main-color)" opacity={hover == null || hover === i ? 1 : 0.45} />
              {i % labelEvery === 0 && (
                <text x={x + barW / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="currentColor" opacity="0.6">{shortDate(d.date)}</text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="small text-muted" style={{ minHeight: 22 }} aria-live="polite">
        {active
          ? <><strong>{shortDate(active.date)}</strong>: {money(active.revenue)} EGP from {active.orders} order{active.orders === 1 ? "" : "s"}</>
          : "Hover a bar for the day's numbers"}
      </div>
    </div>
  );
}

export default function Overview() {
  const [days, setDays] = useState(30);
  const [metric, setMetric] = useState("revenue");
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    adminApi
      .get("/order/admin/stats", { days })
      .then(({ data }) => !cancelled && (setStats(data.data), setError("")))
      .catch((err) => !cancelled && setError(errorMessage(err)));
    return () => { cancelled = true; };
  }, [days]);

  const best = useMemo(() => (stats ? Math.max(...stats.topProducts.map((p) => p.units), 1) : 1), [stats]);

  if (error) return <div className="alert alert-danger">{error}</div>;
  if (!stats) return <div className="text-center py-5"><i className="fas fa-spin fa-2x fa-spinner"></i></div>;

  return (
    <>
      <h1 className="h3 fw-bolder mb-4">Overview</h1>
      <div className="row g-3">
        <Card title="Revenue" value={`${money(stats.revenue)} EGP`} hint="all time: paid, placed and delivered" icon="fa-sack-dollar" />
        <Card title="Orders" value={stats.totalOrders} icon="fa-bag-shopping" />
        <Card title="Customers" value={stats.customers} icon="fa-users" />
        <Card title="Low stock products" value={stats.lowStockProducts} hint={`${stats.lowStockThreshold} or fewer left`} icon="fa-triangle-exclamation" />
      </div>

      <div className="card mt-4">
        <div className="card-body">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
            <div>
              <h2 className="h6 fw-bold mb-0">Sales, last {stats.days} days</h2>
              <div className="small text-muted">{money(stats.periodRevenue)} EGP from {stats.periodOrders} orders</div>
            </div>
            <div className="d-flex gap-2">
              <div className="btn-group btn-group-sm" role="group" aria-label="Metric">
                {["revenue", "orders"].map((m) => (
                  <button key={m} type="button" className={`btn ${metric === m ? "btn-dark" : "btn-outline-secondary"}`} onClick={() => setMetric(m)}>
                    {m === "revenue" ? "Revenue" : "Orders"}
                  </button>
                ))}
              </div>
              <div className="btn-group btn-group-sm" role="group" aria-label="Period">
                {[7, 30, 90].map((d) => (
                  <button key={d} type="button" className={`btn ${days === d ? "btn-dark" : "btn-outline-secondary"}`} onClick={() => setDays(d)}>
                    {d}d
                  </button>
                ))}
              </div>
            </div>
          </div>
          {stats.periodOrders === 0
            ? <div className="text-muted py-5 text-center">No sales in this period yet</div>
            : <DailyChart daily={stats.daily} metric={metric} />}
        </div>
      </div>

      <div className="row g-3 mt-1">
        <div className="col-lg-6">
          <div className="card h-100"><div className="card-body">
            <h2 className="h6 fw-bold mb-3">Top products, last {stats.days} days</h2>
            {stats.topProducts.length === 0 ? <div className="text-muted">Nothing sold yet</div> : stats.topProducts.map((p) => (
              <div key={p._id} className="mb-3">
                <div className="d-flex justify-content-between small">
                  <span className="text-truncate me-2">{p.title}</span>
                  <span className="text-muted flex-shrink-0">{p.units} sold, {money(p.revenue)} EGP</span>
                </div>
                <div className="progress" style={{ height: 6 }} role="progressbar" aria-valuenow={p.units} aria-valuemin="0" aria-valuemax={best}>
                  <div className="progress-bar" style={{ width: `${(p.units / best) * 100}%`, background: "var(--main-color)" }}></div>
                </div>
              </div>
            ))}
          </div></div>
        </div>

        <div className="col-lg-6">
          <div className="card h-100"><div className="card-body">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 className="h6 fw-bold m-0">Needs restocking</h2>
              <Link to="/admin/products" className="small">Manage products</Link>
            </div>
            {stats.lowStock.length === 0 ? <div className="text-muted">Every product has more than {stats.lowStockThreshold} in stock</div> : stats.lowStock.map((p) => (
              <div key={p._id} className="d-flex align-items-center gap-2 mb-2">
                {p.image && <img src={p.image} alt="" width="36" height="36" style={{ objectFit: "cover", borderRadius: 6 }} />}
                <span className="flex-grow-1 text-truncate">{p.title}</span>
                <span className={`badge ${p.stock === 0 ? "bg-danger" : "bg-warning text-dark"}`}>{p.stock === 0 ? "Sold out" : `${p.stock} left`}</span>
              </div>
            ))}
          </div></div>
        </div>
      </div>

      <h2 className="h6 fw-bold mt-4 mb-3">Orders by status</h2>
      <div className="d-flex flex-wrap gap-2">
        {Object.entries(stats.orders).map(([status, count]) => (
          <span key={status} className={`status-badge status-${status}`}>
            {status}: {count}
          </span>
        ))}
        {stats.totalOrders === 0 && <span className="text-muted">No orders yet</span>}
      </div>
    </>
  );
}
