import test from "node:test";
import assert from "node:assert/strict";
import { aggregate, contains, describe, formatIp, kindOf, label, overlaps, parseCidr, parseIp, parseList, parseRequests, plan, split, toBits } from "../logic.js";

const net = (text) => {
  const d = describe(parseCidr(text));
  return [d.network, d.first, d.last, d.broadcast].map((x) => (x === null ? null : formatIp(x, d.version))).concat(d.hosts);
};
const labels = (list) => list.map(label);

test("typowe sieci IPv4", () => {
  assert.deepEqual(net("192.168.10.77/26"), ["192.168.10.64", "192.168.10.65", "192.168.10.126", "192.168.10.127", 62n]);
  assert.deepEqual(net("10.1.2.3/255.255.0.0"), ["10.1.0.0", "10.1.0.1", "10.1.255.254", "10.1.255.255", 65534n]);
});

test("przypadki skrajne /0, /31 i /32", () => {
  assert.deepEqual(net("255.255.255.255/0"), ["0.0.0.0", "0.0.0.1", "255.255.255.254", "255.255.255.255", 4294967294n]);
  assert.deepEqual(net("10.0.0.1/31"), ["10.0.0.0", "10.0.0.0", "10.0.0.1", null, 2n]);
  assert.deepEqual(net("10.0.0.1/32"), ["10.0.0.1", "10.0.0.1", "10.0.0.1", null, 1n]);
});

test("sieci IPv6", () => {
  assert.deepEqual(net("2001:db8:0:1::5/64"), ["2001:db8:0:1::", "2001:db8:0:1::", "2001:db8:0:1:ffff:ffff:ffff:ffff", null, 2n ** 64n]);
});

test("zapis IPv6 jest skracany zgodnie z RFC 5952", () => {
  for (const [input, expected] of [
    ["2001:0DB8:0000:0000:0000:0000:0000:0001", "2001:db8::1"], ["::", "::"], ["::1", "::1"], ["1::", "1::"],
    ["2001:db8:0:0:1:0:0:1", "2001:db8::1:0:0:1"], ["2001:db8:0:1:1:1:1:1", "2001:db8:0:1:1:1:1:1"], ["::ffff:192.0.2.1", "::ffff:c000:201"]
  ]) assert.equal(formatIp(parseIp(input).value, 6), expected);
});

test("błędne dane", () => {
  for (const text of ["", "10.0.0.1", "256.1.1.1/8", "10.0.0/8", "10.0.0.1/33", "10.0.0.1/255.0.255.0", "010.0.0.1/8", "1.1.1.1/8/9", "1::2::3/64", "1:2:3/64", "::1/129", ":::/8", "g::/8"]) {
    assert.throws(() => parseCidr(text), undefined, text);
  }
});

test("podział na podsieci", () => {
  const { total, items } = split(describe(parseCidr("10.0.0.0/24")), 26);
  assert.equal(total, 4n);
  assert.deepEqual(labels(items), ["10.0.0.0/26", "10.0.0.64/26", "10.0.0.128/26", "10.0.0.192/26"]);
  assert.equal(split(describe(parseCidr("::/0")), 128).items.length, 64);
});

test("rodzaj adresu", () => {
  const kinds = ["172.31.0.1", "172.32.0.1", "127.0.0.1", "8.8.8.8", "203.0.113.9", "fd00::1", "fe80::1", "2a00:1450::1", "::1"].map((x) => kindOf(parseIp(x)));
  assert.deepEqual(kinds, ["prywatny", "publiczny", "pętla zwrotna", "publiczny", "dokumentacja", "prywatny (ULA)", "łącze lokalne", "publiczny", "pętla zwrotna"]);
});

test("plan VLSM układa największe podsieci na początku", () => {
  const network = describe(parseCidr("192.168.0.0/24"));
  const { items, free, used } = plan(network, parseRequests("Serwery 12\nBiuro 60\nŁącze: 2"));
  assert.deepEqual(items.map((i) => [i.name, label(i.subnet)]), [["Biuro", "192.168.0.0/26"], ["Serwery", "192.168.0.64/28"], ["Łącze", "192.168.0.80/30"]]);
  assert.equal(used, 84n);
  assert.deepEqual(labels(free), ["192.168.0.84/30", "192.168.0.88/29", "192.168.0.96/27", "192.168.0.128/25"]);
  assert.equal(free.reduce((sum, f) => sum + f.size, used), network.size);
});

test("plan zgłasza brak miejsca i błędny wiersz", () => {
  assert.throws(() => plan(describe(parseCidr("10.0.0.0/28")), [{ name: "A", hosts: 10 }, { name: "B", hosts: 2 }]), /B/);
  assert.throws(() => parseRequests("Biuro"), /Biuro/);
});

test("sieć /25 mieści dokładnie 126 hostów", () => {
  const prefix = (hosts) => plan(describe(parseCidr("10.0.0.0/8")), [{ name: "x", hosts }]).items[0].subnet.prefix;
  assert.deepEqual([126, 127].map(prefix), [25, 24]);
});

test("łączenie, pokrywanie i przynależność", () => {
  const list = parseList("10.0.0.0/25, 10.0.0.128/25\n10.0.1.0/24 10.0.1.40/29 10.0.4.1 2001:db8::/33 2001:db8:8000::/33");
  assert.deepEqual(labels(aggregate(list)), ["10.0.0.0/23", "10.0.4.1/32", "2001:db8::/32"]);
  assert.deepEqual(overlaps(list).map(labels), [["10.0.1.0/24", "10.0.1.40/29"]]);
  assert.deepEqual(labels(list.filter((n) => contains(n, parseIp("10.0.1.42")))), ["10.0.1.0/24", "10.0.1.40/29"]);
});

test("zapis dwójkowy ma 32 bity", () => {
  assert.equal(toBits(parseIp("1.0.0.1").value), "00000001000000000000000000000001");
});
