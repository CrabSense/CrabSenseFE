export function validPhone(value) {
  const raw = value?.trim() ?? "";
  return !raw || /^(?:0[1-9][0-9]{8,9}|\+84[1-9][0-9]{8,9}|\+(?!84)[1-9][0-9]{7,14})$/.test(raw.replace(/[ .-]/g, ""));
}
