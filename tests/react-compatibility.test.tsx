import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { zodResolver } from "@hookform/resolvers/zod";
import { Calendar } from "../src/components/ui/calendar";
import { Field } from "../src/components/ui/field";
import { Input } from "../src/components/ui/input";
import GlobalError from "../src/app/global-error";
import { studentRegistrationSchema } from "../src/schema/student.schema";

test("Day Picker v8 renders the existing calendar with React 19", () => {
  const html = renderToStaticMarkup(
    createElement(Calendar, {
      mode: "single",
      month: new Date(2026, 9, 1),
      selected: new Date(2026, 9, 27),
    }),
  );
  assert.match(html, /October 2026/);
  assert.match(html, /aria-selected="true"/);
  assert.match(html, /Go to previous month/);
  assert.match(html, /Go to next month/);
});

test("Radix Slot preserves field accessibility and input props with React 19", () => {
  const html = renderToStaticMarkup(
    <Field label="Email" error="Enter a valid email">
      <Input name="email" type="email" />
    </Field>,
  );
  const id = html.match(/<label[^>]*for="([^"]+)"/)?.[1];
  assert.ok(id);
  assert.match(html, /type="email"/);
  assert.match(html, /aria-invalid="true"/);
  assert.ok(html.includes(`id="${id}"`));
  assert.ok(html.includes(`aria-describedby="${id}-error"`));
  assert.match(html, /role="alert"/);
});

test("global error recovery renders without Redux or a router provider", () => {
  const html = renderToStaticMarkup(
    createElement(GlobalError, { error: new Error("Root layout failed"), reset: () => {} }),
  );
  assert.match(html, /Something went wrong/);
  assert.match(html, /<a href="\/"/);
});

test("the existing resolver validates Zod 3 registration input", async () => {
  const resolve = zodResolver(studentRegistrationSchema);
  const options = { fields: {}, shouldUseNativeValidation: false };
  const valid = {
    firstName: " Test ",
    lastName: " Student ",
    email: "STUDENT@example.com",
    password: "ValidPassword123",
    confirmPassword: "ValidPassword123",
    phone: "",
    gender: "",
  };
  const accepted = await resolve(valid, undefined, options);
  assert.deepEqual(accepted.errors, {});
  assert.equal(accepted.values.email, "student@example.com");
  assert.equal(accepted.values.firstName, "Test");
  const rejected = await resolve({ ...valid, confirmPassword: "Different123" }, undefined, options);
  assert.equal(rejected.errors.confirmPassword?.message, "Passwords do not match");
});
