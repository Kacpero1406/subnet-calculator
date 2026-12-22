import test from "node:test";
import assert from "node:assert/strict";
import { describe, formatIp, kindOf, parseCidr, parseIp, split, toBits } from "../logic.js";

const net = (text) => {
  const { ip, prefix } = parseCidr(text);
  const d = describe(ip, prefix);
  return [d.network, d.first, d.last, d.broadcast].map((x) => (x === null ? null : formatIp(x))).concat(d.hosts);
};

test("typowe sieci", () => {
  assert.deepEqual(net("192.168.10.77/26"), ["192.168.10.64", "192.168.10.65", "192.168.10.126", "192.168.10.127", 62]);
  assert.deepEqual(net("10.1.2.3/255.255.0.0"), ["10.1.0.0", "10.1.0.1", "10.1.255.254", "10.1.255.255", 65534]);
});

test("przypadki skrajne /0, /31 i /32", () => {
  assert.deepEqual(net("255.255.255.255/0"), ["0.0.0.0", "0.0.0.1", "255.255.255.254", "255.255.255.255", 4294967294]);
  assert.deepEqual(net("10.0.0.1/31"), ["10.0.0.0", "10.0.0.0", "10.0.0.1", null, 2]);
  assert.deepEqual(net("10.0.0.1/32"), ["10.0.0.1", "10.0.0.1", "10.0.0.1", null, 1]);
});

test("błędne dane", () => {
  for (const text of ["", "10.0.0.1", "256.1.1.1/8", "10.0.0/8", "10.0.0.1/33", "10.0.0.1/255.0.255.0", "010.0.0.1/8", "1.1.1.1/8/9"]) {
    assert.throws(() => parseCidr(text), undefined, text);
  }
});

test("podział na podsieci", () => {
  const { total, items } = split(parseIp("10.0.0.0"), 24, 26);
  assert.equal(total, 4);
  assert.deepEqual(items.map((i) => formatIp(i.network)), ["10.0.0.0", "10.0.0.64", "10.0.0.128", "10.0.0.192"]);
  assert.equal(split(0, 8, 32).items.length, 64);
});

test("rodzaj adresu", () => {
  assert.deepEqual(["172.31.0.1", "172.32.0.1", "127.0.0.1", "8.8.8.8"].map((x) => kindOf(parseIp(x))), ["prywatny", "publiczny", "pętla zwrotna", "publiczny"]);
});

test("zapis dwójkowy ma 32 bity", () => {
  assert.equal(toBits(parseIp("1.0.0.1")), "00000001000000000000000000000001");
});
