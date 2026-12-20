import { randomBytes, scryptSync } from "node:crypto";
const [name, role = "admin"] = process.argv.slice(2);
const salt = randomBytes(16).toString("hex");
if (
  !name ||
  !["admin", "viewer"].includes(role) ||
  !process.env.PASSWORD ||
  process.env.PASSWORD.length < 12
)
  throw Error(
    "Supply a username, role and PASSWORD of at least 12 characters.",
  );
console.log(
  JSON.stringify({
    [name]: {
      role,
      salt,
      hash: scryptSync(process.env.PASSWORD, salt, 64).toString("hex"),
    },
  }),
);
