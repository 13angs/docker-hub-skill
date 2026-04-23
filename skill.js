window.ai_edge_gallery_get_result = async function (args, secrets) {
  const token = secrets?.DOCKER_HUB_TOKEN?.trim();
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const action = args.action || "search";
  const query = args.query || "";

  try {
    if (action === "search") return await doSearch(query);
    if (action === "tags") return await doTags(query, headers);
    if (action === "inspect") return await doInspect(query, headers);
    return { error: `Unknown action: ${action}` };
  } catch (e) {
    return { error: e.message };
  }
};

// ─── Search ───────────────────────────────────────────────────────────────────

async function doSearch(query) {
  const res = await fetch(
    `https://hub.docker.com/v2/search/repositories/?query=${encodeURIComponent(query)}&page_size=10`
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();

  const lines = data.results.map((r) => {
    const pulls = fmtNum(r.pull_count);
    const stars = r.star_count;
    const official = r.is_official ? " [OFFICIAL]" : "";
    return `**${r.repo_name}**${official} ⭐${stars} 📦${pulls}\n${r.short_description || ""}`;
  });

  return { result: lines.join("\n\n") };
}

// ─── Tags (returns webview HTML) ──────────────────────────────────────────────

async function doTags(query, headers) {
  const { ns, repo } = parseImage(query);
  const res = await fetch(
    `https://hub.docker.com/v2/repositories/${ns}/${repo}/tags/?page_size=25&ordering=last_updated`,
    { headers }
  );
  if (!res.ok) throw new Error(`HTTP ${res.status} — check image name or token`);
  const data = await res.json();

  const html = buildTagsHTML(ns, repo, data.results || []);
  return { result: `data:text/html;charset=utf-8,${encodeURIComponent(html)}` };
}

// ─── Inspect ──────────────────────────────────────────────────────────────────

async function doInspect(query, headers) {
  const { ns, repo } = parseImage(query);
  const res = await fetch(
    `https://hub.docker.com/v2/repositories/${ns}/${repo}/`,
    { headers }
  );
  if (!res.ok) throw new Error(`HTTP ${res.status} — check image name or token`);
  const d = await res.json();

  const updated = d.last_updated
    ? new Date(d.last_updated).toLocaleDateString()
    : "unknown";

  const lines = [
    `**${d.namespace}/${d.name}**`,
    `📦 Pulls: ${fmtNum(d.pull_count)}`,
    `⭐ Stars: ${d.star_count}`,
    `🔒 Private: ${d.is_private ? "Yes" : "No"}`,
    `📅 Updated: ${updated}`,
    ``,
    d.description || "No description",
  ];

  return { result: lines.join("\n") };
}

// ─── HTML UI for tags ─────────────────────────────────────────────────────────

function buildTagsHTML(ns, repo, tags) {
  const rows = tags
    .map((t) => {
      const arch = [...new Set((t.images || []).map((i) => i.architecture))].join(", ") || "-";
      const os = [...new Set((t.images || []).map((i) => i.os))].join(", ") || "-";
      const size = fmtSize(t.full_size);
      const date = t.last_updated ? new Date(t.last_updated).toLocaleDateString() : "-";
      return `<tr>
        <td><span class="tag">${esc(t.name)}</span></td>
        <td>${esc(os)}</td>
        <td>${esc(arch)}</td>
        <td>${size}</td>
        <td>${date}</td>
      </tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: -apple-system, sans-serif; background: #0d1117; color: #e6edf3; padding: 16px; font-size: 13px; }
  h2 { color: #58a6ff; margin-bottom: 4px; font-size: 16px; }
  .sub { color: #8b949e; margin-bottom: 12px; font-size: 12px; }
  table { width: 100%; border-collapse: collapse; }
  th { background: #161b22; padding: 8px 10px; text-align: left; color: #8b949e; font-size: 11px; text-transform: uppercase; letter-spacing: .5px; }
  td { padding: 8px 10px; border-bottom: 1px solid #21262d; }
  tr:hover td { background: #161b22; }
  .tag { background: #1f6feb33; color: #58a6ff; padding: 2px 8px; border-radius: 4px; font-family: monospace; font-size: 12px; }
</style>
</head>
<body>
<h2>🐋 ${esc(ns)}/${esc(repo)}</h2>
<p class="sub">Showing ${tags.length} most recent tags</p>
<table>
  <thead>
    <tr>
      <th>Tag</th><th>OS</th><th>Arch</th><th>Size</th><th>Updated</th>
    </tr>
  </thead>
  <tbody>${rows}</tbody>
</table>
</body>
</html>`;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function parseImage(query) {
  const parts = query.includes("/") ? query.split("/") : ["library", query];
  return { ns: parts[0], repo: parts[1] };
}

function fmtNum(n) {
  if (!n) return "0";
  if (n >= 1e9) return (n / 1e9).toFixed(1) + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
  return String(n);
}

function fmtSize(bytes) {
  if (!bytes) return "-";
  const mb = bytes / 1024 / 1024;
  return mb > 1024 ? (mb / 1024).toFixed(1) + " GB" : mb.toFixed(1) + " MB";
}

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
