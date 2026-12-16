// Match PasswordPolicy.ValidateReplacement. Count bytes on the exact BCrypt input.
export function validNewPassword(value) {
  return typeof value === "string" && value.trim().length >= 8 &&
    new TextEncoder().encode(value).length <= 72;
}
