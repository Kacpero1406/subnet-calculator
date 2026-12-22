export function parseIp(text) {
  const parts = text.split(".");
  if (parts.length !== 4 || !parts.every((p) => /^(0|[1-9]\d{0,2})$/.test(p) && Number(p) <= 255)) {
    throw new Error("Adres musi mieć cztery liczby od 0 do 255, np. 192.168.1.10");
  }
  return parts.reduce((sum, p) => sum * 256 + Number(p), 0);
}

export const formatIp = (n) => [24, 16, 8, 0].map((shift) => Math.floor(n / 2 ** shift) % 256).join(".");
export const maskOf = (prefix) => 2 ** 32 - 2 ** (32 - prefix);

export function parseCidr(text) {
  const [ip, suffix, ...rest] = text.trim().split("/");
  if (suffix === undefined || rest.length) throw new Error("Podaj maskę po ukośniku, np. /24");
  let prefix;
  if (suffix.includes(".")) {
    const mask = parseIp(suffix);
    prefix = Array.from({ length: 33 }, (_, i) => i).find((i) => maskOf(i) === mask);
    if (prefix === undefined) throw new Error("To nie jest poprawna maska sieci");
  } else {
    if (!/^\d{1,2}$/.test(suffix) || Number(suffix) > 32) throw new Error("Maska musi być liczbą od 0 do 32");
    prefix = Number(suffix);
  }
  return { ip: parseIp(ip), prefix };
}

export function describe(ip, prefix) {
  const size = 2 ** (32 - prefix);
  const network = Math.floor(ip / size) * size;
  const last = network + size - 1;
  const small = prefix >= 31;
  return {
    network, prefix, mask: maskOf(prefix), broadcast: small ? null : last,
    first: small ? network : network + 1, last: small ? last : last - 1, hosts: small ? size : size - 2
  };
}

const SPECIAL = [
  ["10.0.0.0/8", "prywatny"], ["172.16.0.0/12", "prywatny"], ["192.168.0.0/16", "prywatny"], ["127.0.0.0/8", "pętla zwrotna"],
  ["169.254.0.0/16", "łącze lokalne"], ["100.64.0.0/10", "CGNAT operatora"], ["224.0.0.0/4", "multicast"], ["240.0.0.0/4", "zarezerwowany"]
].map(([cidr, name]) => ({ ...parseCidr(cidr), name }));

export function kindOf(ip) {
  return SPECIAL.find((s) => describe(ip, s.prefix).network === s.ip)?.name ?? "publiczny";
}

export function split(ip, prefix, target, limit = 64) {
  if (target < prefix || target > 32) throw new Error("Podsieć musi być mniejsza niż sieć");
  const total = 2 ** (target - prefix);
  const { network } = describe(ip, prefix);
  const items = Array.from({ length: Math.min(total, limit) }, (_, i) => describe(network + i * 2 ** (32 - target), target));
  return { total, items };
}

export const toBits = (n) => n.toString(2).padStart(32, "0");
