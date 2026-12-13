import test from "node:test";
import assert from "node:assert/strict";
import {
  canonicalize,
  canonicalDigest,
  sha256Hex,
  subjectReference,
} from "../canonical.mjs";

test("канонизация сортирует ключи объекта", () => {
  assert.equal(canonicalize({ b: 1, a: 2 }), '{"a":2,"b":1}');
  assert.equal(
    canonicalize({ z: { y: 1, x: 2 }, a: [3, 2, 1] }),
    '{"a":[3,2,1],"z":{"x":2,"y":1}}'
  );
});

test("одинаковые данные с разным порядком ключей дают один хэш", () => {
  const first = { name: "Иван", program: { title: "Программа", hours: 24 } };
  const second = { program: { hours: 24, title: "Программа" }, name: "Иван" };

  assert.equal(canonicalize(first), canonicalize(second));
  assert.equal(canonicalDigest(first), canonicalDigest(second));
});

test("порядок массива значим: смена порядка работ меняет хэш", () => {
  const a = [{ labId: "one" }, { labId: "two" }];
  const b = [{ labId: "two" }, { labId: "one" }];

  assert.notEqual(canonicalDigest(a), canonicalDigest(b));
});

test("канонизация поддерживает Unicode и экранирование", () => {
  assert.equal(canonicalize("Ёлка «Кузнечик»"), '"Ёлка «Кузнечик»"');
  assert.equal(canonicalize("a\nb"), '"a\\nb"');
});

test("undefined-свойства опускаются, массив сохраняет позицию", () => {
  assert.equal(canonicalize({ a: 1, b: undefined }), '{"a":1}');
  assert.equal(canonicalize([1, undefined, 3]), "[1,null,3]");
});

test("числа: -0 приводится к 0, нечисла отклоняются", () => {
  assert.equal(canonicalize(-0), "0");
  assert.throws(() => canonicalize(Number.NaN), /конечным/);
  assert.throws(() => canonicalize(Number.POSITIVE_INFINITY), /конечным/);
});

test("Date и Map отклоняются: только плоские объекты", () => {
  assert.throws(() => canonicalize(new Date()), /плоские объекты/);
  assert.throws(() => canonicalize(new Map()), /плоские объекты/);
});

test("SHA-256 известный вектор", () => {
  assert.equal(
    sha256Hex(""),
    "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
  );
  assert.equal(
    sha256Hex("abc"),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
  );
});

test("псевдоним субъекта стабилен и не раскрывает внутренний id", () => {
  const ref = subjectReference("u_1234567890abcdef");
  assert.match(ref, /^sub_[A-Za-z0-9_-]{22}$/);
  assert.equal(ref, subjectReference("u_1234567890abcdef"));
  assert.notEqual(ref, subjectReference("u_other"));
  assert.ok(!ref.includes("u_1234567890abcdef"));
});
