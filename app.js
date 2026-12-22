import { aggregate, contains, describe, formatIp, kindOf, label, overlaps, parseCidr, parseIp, parseList, parseRequests, plan, split, toBits } from "./logic.js";
import { $, download, el, setupTabs } from "./ui.js";

const number = new Intl.NumberFormat("pl-PL");
const count = (n) => (n > 10n ** 15n ? `2^${n.toString(2).length - 1}` : number.format(n));
let shown = "";
let planned = null;

const row = (...cells) => el("tr", {}, ...cells.map((text) => el("td", { textContent: text })));
const pairs = (list) => list.map(([name, value]) => el("div", {}, el("dt", { textContent: name }), el("dd", { textContent: value })));

function guarded(errorId, work) {
  try { $(errorId).textContent = ""; work(); return true; } catch (error) { $(errorId).textContent = error.message; return false; }
}

function fillSplit({ version, prefix }) {
  if (shown === `${version}/${prefix}`) return;
  shown = `${version}/${prefix}`;
  const max = version === 4 ? 32 : 128;
  const options = [];
  for (let p = prefix; p <= Math.min(max, prefix + 16); p += 1) options.push(new Option(`/${p} (${number.format(2 ** (p - prefix))})`, p));
  $("split").replaceChildren(...options);
  $("split").value = Math.min(max, prefix + 2);
}

function renderNetwork() {
  const ok = guarded("error", () => {
    const parsed = parseCidr($("cidr").value);
    const net = describe(parsed);
    const show = (value) => formatIp(value, net.version);
    fillSplit(parsed);
    $("info").replaceChildren(...pairs([
      ["Sieć", label(net)],
      ...(net.version === 4 ? [["Maska", show(net.mask)], ["Adres rozgłoszeniowy", net.broadcast === null ? "brak" : show(net.broadcast)]] : []),
      ["Pierwszy adres", show(net.first)], ["Ostatni adres", show(net.last)], [net.version === 4 ? "Liczba hostów" : "Liczba adresów", count(net.hosts)], ["Rodzaj adresu", kindOf(parsed)]
    ]));
    $("bitsCard").hidden = net.version === 6;
    if (net.version === 4) {
      const bits = toBits(parsed.value);
      $("bits").replaceChildren(...[0, 8, 16, 24].map((start) => {
        const border = Math.max(start, Math.min(start + 8, net.prefix));
        return el("span", {}, el("b", { textContent: bits.slice(start, border) }), el("i", { textContent: bits.slice(border, start + 8) }));
      }));
    }
    const { total, items } = split(net, Number($("split").value));
    $("subnets").replaceChildren(...items.map((s) => row(label(s), show(s.first), show(s.last), s.broadcast === null ? "brak" : show(s.broadcast))));
    $("more").textContent = total > BigInt(items.length) ? `Pokazano ${items.length} z ${count(total)} podsieci.` : "";
  });
  $("networkResult").hidden = !ok;
}

function renderPlan() {
  const ok = guarded("planError", () => {
    const net = describe(parseCidr($("planCidr").value));
    planned = plan(net, parseRequests($("requests").value));
    $("planRows").replaceChildren(...planned.items.map(({ name, hosts, subnet }) => row(name, number.format(hosts), label(subnet), formatIp(subnet.first), formatIp(subnet.last), count(subnet.hosts - BigInt(hosts)))));
    $("usage").value = Number((planned.used * 1000n) / net.size) / 10;
    $("planInfo").textContent = `Zajęte ${number.format($("usage").value)}% sieci. Wolne bloki: ${planned.free.map(label).join(", ") || "brak"}.`;
  });
  $("planResult").hidden = !ok || !planned.items.length;
}

function renderList() {
  guarded("listError", () => {
    const nets = parseList($("networks").value);
    const pairsFound = overlaps(nets);
    $("overlaps").replaceChildren(...(pairsFound.length ? pairsFound.slice(0, 50).map(([a, b]) => el("li", { textContent: `${label(a)} i ${label(b)}` })) : [el("li", { className: "empty", textContent: "Sieci się nie pokrywają." })]));
    $("merged").textContent = aggregate(nets).map(label).join("\n");
    const text = $("address").value.trim();
    if (!text) { $("match").textContent = ""; return; }
    const ip = parseIp(text);
    const hits = nets.filter((net) => contains(net, ip)).map(label);
    $("match").textContent = hits.length ? `Adres należy do: ${hits.join(", ")}` : "Adres nie należy do żadnej sieci z listy.";
  });
}

setupTabs($("tabs"));
$("cidr").addEventListener("input", renderNetwork);
$("split").addEventListener("change", renderNetwork);
for (const id of ["planCidr", "requests"]) $(id).addEventListener("input", renderPlan);
for (const id of ["networks", "address"]) $(id).addEventListener("input", renderList);
$("planCsv").addEventListener("click", () => {
  const rows = planned.items.map(({ name, hosts, subnet }) => [name.replace(/^[=+\-@]/, "'$&"), hosts, label(subnet), formatIp(subnet.mask), formatIp(subnet.first), formatIp(subnet.last)]);
  const cell = (value) => `"${String(value).replaceAll('"', '""')}"`;
  download("plan-podsieci.csv", "text/csv;charset=utf-8", `\ufeff${[["Nazwa", "Hosty", "Podsieć", "Maska", "Pierwszy", "Ostatni"], ...rows].map((r) => r.map(cell).join(";")).join("\r\n")}`);
});
renderNetwork();
renderPlan();
renderList();
