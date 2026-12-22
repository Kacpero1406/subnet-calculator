const BITS = { 4: 32n, 6: 128n };

function parseV4(text) {
  const parts = text.split(".");
  if (parts.length !== 4 || !parts.every((p) => /^(0|[1-9]\d{0,2})$/.test(p) && Number(p) <= 255)) {
    throw new Error("Adres IPv4 musi mieć cztery liczby od 0 do 255, np. 192.168.1.10");
  }
  return parts.reduce((sum, p) => sum * 256n + BigInt(p), 0n);
}

function parseV6(text) {
  let source = text.toLowerCase();
  const embedded = source.match(/:(\d+\.\d+\.\d+\.\d+)$/)?.[1];
  if (embedded) {
    const value = parseV4(embedded);
    source = `${source.slice(0, -embedded.length)}${(value >> 16n).toString(16)}:${(value & 0xffffn).toString(16)}`;
  }
  const halves = source.split("::");
  const groups = halves.map((half) => (half ? half.split(":") : []));
  const count = groups.flat().length;
  const valid = groups.flat().every((g) => /^[0-9a-f]{1,4}$/.test(g)) && (halves.length === 1 ? count === 8 : halves.length === 2 && count <= 7);
  if (!valid) throw new Error("Adres IPv6 jest nieprawidłowy, przykład: 2001:db8::1");
  const full = halves.length === 1 ? groups[0] : [...groups[0], ...Array(8 - count).fill("0"), ...groups[1]];
  return full.reduce((sum, g) => sum * 65536n + BigInt(`0x${g}`), 0n);
}

export function parseIp(text) {
  const source = text.trim();
  return source.includes(":") ? { version: 6, value: parseV6(source) } : { version: 4, value: parseV4(source) };
}

export function formatIp(value, version = 4) {
  if (version === 4) return [24n, 16n, 8n, 0n].map((shift) => (value >> shift) & 255n).join(".");
  const groups = Array.from({ length: 8 }, (_, i) => ((value >> BigInt(112 - i * 16)) & 0xffffn).toString(16));
  let best = { start: -1, length: 1 };
  for (let start = 0; start < 8; start += 1) {
    let length = 0;
    while (groups[start + length] === "0") length += 1;
    if (length > best.length) best = { start, length };
  }
  if (best.start < 0) return groups.join(":");
  return `${groups.slice(0, best.start).join(":")}::${groups.slice(best.start + best.length).join(":")}`;
}

export const maskOf = (prefix, version = 4) => ((1n << BITS[version]) - 1n) ^ ((1n << (BITS[version] - BigInt(prefix))) - 1n);
const sizeOf = (prefix, version) => 1n << (BITS[version] - BigInt(prefix));

export function parseCidr(text) {
  const [ip, suffix, ...rest] = text.trim().split("/");
  if (suffix === undefined || rest.length) throw new Error("Podaj maskę po ukośniku, np. /24");
  const { version, value } = parseIp(ip);
  const max = Number(BITS[version]);
  if (version === 4 && suffix.includes(".")) {
    const mask = parseV4(suffix);
    const prefix = Array.from({ length: 33 }, (_, i) => i).find((i) => maskOf(i) === mask);
    if (prefix === undefined) throw new Error("To nie jest poprawna maska sieci");
    return { version, value, prefix };
  }
  if (!/^\d{1,3}$/.test(suffix) || Number(suffix) > max) throw new Error(`Maska musi być liczbą od 0 do ${max}`);
  return { version, value, prefix: Number(suffix) };
}

export function describe({ version, value, prefix }) {
  const network = value & maskOf(prefix, version);
  const size = sizeOf(prefix, version);
  const last = network + size - 1n;
  const plain = version === 6 || prefix >= 31;
  return {
    version, prefix, network, size, end: last, mask: maskOf(prefix, version), broadcast: plain ? null : last,
    first: plain ? network : network + 1n, last: plain ? last : last - 1n, hosts: plain ? size : size - 2n
  };
}

export const label = (net) => `${formatIp(net.network, net.version)}/${net.prefix}`;

const SPECIAL = [
  ["0.0.0.0/8", "ta sieć"], ["10.0.0.0/8", "prywatny"], ["172.16.0.0/12", "prywatny"], ["192.168.0.0/16", "prywatny"],
  ["127.0.0.0/8", "pętla zwrotna"], ["169.254.0.0/16", "łącze lokalne"], ["100.64.0.0/10", "CGNAT operatora"],
  ["192.0.2.0/24", "dokumentacja"], ["198.51.100.0/24", "dokumentacja"], ["203.0.113.0/24", "dokumentacja"],
  ["224.0.0.0/4", "multicast"], ["240.0.0.0/4", "zarezerwowany"],
  ["::/128", "nieokreślony"], ["::1/128", "pętla zwrotna"], ["::ffff:0:0/96", "IPv4 zapisany jako IPv6"], ["64:ff9b::/96", "NAT64"],
  ["2001:db8::/32", "dokumentacja"], ["fc00::/7", "prywatny (ULA)"], ["fe80::/10", "łącze lokalne"], ["ff00::/8", "multicast"], ["2000::/3", "publiczny"]
].map(([cidr, name]) => ({ ...describe(parseCidr(cidr)), name }));

export const contains = (net, ip) => net.version === ip.version && ip.value >= net.network && ip.value <= net.end;

export function kindOf(ip) {
  return SPECIAL.find((net) => contains(net, ip))?.name ?? (ip.version === 4 ? "publiczny" : "zarezerwowany");
}

export function split(net, target, limit = 64) {
  if (target < net.prefix || target > Number(BITS[net.version])) throw new Error("Podsieć musi być mniejsza niż sieć");
  const total = 1n << BigInt(target - net.prefix);
  const size = sizeOf(target, net.version);
  const count = total < BigInt(limit) ? Number(total) : limit;
  const items = Array.from({ length: count }, (_, i) => describe({ version: net.version, value: net.network + BigInt(i) * size, prefix: target }));
  return { total, items };
}

export function rangeToCidrs(start, end, version) {
  const result = [];
  let cursor = start;
  while (cursor <= end) {
    let prefix = Number(BITS[version]);
    while (prefix > 0) {
      const size = sizeOf(prefix - 1, version);
      if (cursor % size !== 0n || cursor + size - 1n > end) break;
      prefix -= 1;
    }
    result.push(describe({ version, value: cursor, prefix }));
    cursor += sizeOf(prefix, version);
  }
  return result;
}

export function parseRequests(text) {
  return text.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => {
    const match = line.match(/^(.*?)[\s:;,]+(\d{1,9})$/);
    if (!match || !match[1] || Number(match[2]) < 1) throw new Error(`Nie rozumiem wiersza „${line}”. Przykład: Biuro 50`);
    return { name: match[1], hosts: Number(match[2]) };
  });
}

export function plan(net, requests) {
  if (net.version !== 4) throw new Error("Plan działa dla IPv4. W IPv6 każda sieć lokalna dostaje zwykle /64.");
  const items = [];
  let cursor = net.network;
  for (const request of [...requests].sort((a, b) => b.hosts - a.hosts)) {
    let prefix = 30;
    while (prefix > 0 && sizeOf(prefix, 4) - 2n < BigInt(request.hosts)) prefix -= 1;
    const subnet = describe({ version: 4, value: cursor, prefix });
    if (subnet.end > net.end || prefix < net.prefix) throw new Error(`Brakuje miejsca na „${request.name}”. Potrzebna jest większa sieć niż ${label(net)}.`);
    items.push({ ...request, subnet });
    cursor = subnet.end + 1n;
  }
  return { items, free: rangeToCidrs(cursor, net.end, 4), used: cursor - net.network };
}

export function parseList(text) {
  return text.split(/[\s,;]+/).filter(Boolean).map((item) => {
    const source = item.includes("/") ? item : `${item}/${item.includes(":") ? 128 : 32}`;
    try { return describe(parseCidr(source)); } catch (error) { throw new Error(`${item}: ${error.message}`); }
  });
}

export function overlaps(nets) {
  return nets.flatMap((a, i) => nets.slice(i + 1).filter((b) => a.version === b.version && a.network <= b.end && b.network <= a.end).map((b) => [a, b]));
}

export function aggregate(nets) {
  return [4, 6].flatMap((version) => {
    const ranges = [];
    for (const net of nets.filter((n) => n.version === version).sort((a, b) => (a.network < b.network ? -1 : 1))) {
      const previous = ranges.at(-1);
      if (previous && net.network <= previous.end + 1n) previous.end = net.end > previous.end ? net.end : previous.end;
      else ranges.push({ start: net.network, end: net.end });
    }
    return ranges.flatMap((r) => rangeToCidrs(r.start, r.end, version));
  });
}

export const toBits = (value) => value.toString(2).padStart(32, "0");
