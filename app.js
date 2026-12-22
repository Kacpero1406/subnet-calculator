import { describe, formatIp, kindOf, parseCidr, split, toBits } from "./logic.js";

const $ = (id) => document.getElementById(id);
const number = new Intl.NumberFormat("pl-PL");
let shownPrefix = null;

function node(tag, text) {
  return Object.assign(document.createElement(tag), { textContent: text });
}

function fillSplit(prefix) {
  if (prefix === shownPrefix) return;
  shownPrefix = prefix;
  const options = [];
  for (let p = prefix; p <= Math.min(32, prefix + 8); p += 1) options.push(new Option(`/${p} (${number.format(2 ** (p - prefix))})`, p));
  $("split").replaceChildren(...options);
  $("split").value = Math.min(32, prefix + 2);
}

function render() {
  let parsed;
  try {
    parsed = parseCidr($("cidr").value);
    $("error").textContent = "";
  } catch (error) {
    $("error").textContent = error.message;
    return;
  }
  const { ip, prefix } = parsed;
  fillSplit(prefix);
  const net = describe(ip, prefix);
  const rows = [
    ["Sieć", `${formatIp(net.network)}/${prefix}`], ["Maska", formatIp(net.mask)], ["Adres rozgłoszeniowy", net.broadcast === null ? "brak" : formatIp(net.broadcast)],
    ["Pierwszy host", formatIp(net.first)], ["Ostatni host", formatIp(net.last)], ["Liczba hostów", number.format(net.hosts)], ["Rodzaj adresu", kindOf(ip)]
  ];
  $("info").replaceChildren(...rows.map(([name, value]) => {
    const group = document.createElement("div");
    group.append(node("dt", name), node("dd", value));
    return group;
  }));
  const bits = toBits(ip);
  $("bits").replaceChildren(...[0, 8, 16, 24].map((start) => {
    const group = document.createElement("span");
    group.append(node("b", bits.slice(start, Math.max(start, Math.min(start + 8, prefix)))), node("i", bits.slice(Math.max(start, Math.min(start + 8, prefix)), start + 8)));
    return group;
  }));
  const { total, items } = split(ip, prefix, Number($("split").value));
  $("subnets").replaceChildren(...items.map((s) => {
    const row = document.createElement("tr");
    row.append(...[`${formatIp(s.network)}/${s.prefix}`, formatIp(s.first), formatIp(s.last), s.broadcast === null ? "brak" : formatIp(s.broadcast)].map((x) => node("td", x)));
    return row;
  }));
  $("more").textContent = total > items.length ? `Pokazano ${items.length} z ${number.format(total)} podsieci.` : "";
}

$("cidr").addEventListener("input", render);
$("split").addEventListener("change", render);
render();
