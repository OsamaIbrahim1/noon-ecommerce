// Minimal Prometheus-format metrics (counters + a latency histogram), no dependency.
// Exposed on GET /metrics. Labels are kept low-cardinality: method, route pattern, status class.
const BUCKETS = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5];
const counters = new Map(); // name -> Map(labelString -> number)
const histograms = new Map(); // labelString -> { buckets:number[], sum, count }
const startedAt = Date.now();

const labelString = (labels) =>
  Object.entries(labels)
    .map(([k, v]) => `${k}="${String(v).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`)
    .join(",");

export const inc = (name, labels = {}, by = 1) => {
  if (!counters.has(name)) counters.set(name, new Map());
  const series = counters.get(name);
  const key = labelString(labels);
  series.set(key, (series.get(key) || 0) + by);
};

export const observeHttp = ({ method, route, status, seconds }) => {
  const labels = { method, route, status: `${Math.floor(status / 100)}xx` };
  inc("http_requests_total", labels);
  const key = labelString(labels);
  if (!histograms.has(key)) histograms.set(key, { buckets: BUCKETS.map(() => 0), sum: 0, count: 0 });
  const h = histograms.get(key);
  BUCKETS.forEach((b, i) => { if (seconds <= b) h.buckets[i] += 1; });
  h.sum += seconds;
  h.count += 1;
};

export const renderMetrics = () => {
  const out = [];
  out.push("# TYPE process_uptime_seconds gauge", `process_uptime_seconds ${((Date.now() - startedAt) / 1000).toFixed(0)}`);
  out.push("# TYPE process_resident_memory_bytes gauge", `process_resident_memory_bytes ${process.memoryUsage().rss}`);
  for (const [name, series] of counters) {
    out.push(`# TYPE ${name} counter`);
    for (const [labels, value] of series) out.push(`${name}${labels ? `{${labels}}` : ""} ${value}`);
  }
  if (histograms.size) {
    out.push("# TYPE http_request_duration_seconds histogram");
    for (const [labels, h] of histograms) {
      BUCKETS.forEach((b, i) => out.push(`http_request_duration_seconds_bucket{${labels},le="${b}"} ${h.buckets[i]}`));
      out.push(`http_request_duration_seconds_bucket{${labels},le="+Inf"} ${h.count}`);
      out.push(`http_request_duration_seconds_sum{${labels}} ${h.sum}`);
      out.push(`http_request_duration_seconds_count{${labels}} ${h.count}`);
    }
  }
  return out.join("\n") + "\n";
};

export const resetMetrics = () => { counters.clear(); histograms.clear(); };
