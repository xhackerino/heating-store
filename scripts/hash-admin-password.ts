import bcrypt from "bcryptjs";

function readSecret(prompt: string): Promise<string> {
  if (!process.stdin.isTTY || !process.stdin.setRawMode) throw new Error("Run npm run admin:hash in an interactive terminal.");
  return new Promise((resolve) => {
    let value = "";
    process.stdout.write(prompt);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    const onData = (chunk: Buffer) => {
      for (const character of chunk.toString("utf8")) {
        if (character === "\u0003") { process.stdout.write("\nCancelled.\n"); process.exit(130); }
        if (character === "\r" || character === "\n") {
          process.stdin.off("data", onData);
          process.stdin.setRawMode(false);
          process.stdout.write("\n");
          resolve(value);
          return;
        }
        if (character === "\u007f" || character === "\b") value = value.slice(0, -1);
        else if (character >= " ") value += character;
      }
    };
    process.stdin.on("data", onData);
  });
}

async function main() {
  const first = await readSecret("Admin password (input hidden): ");
  if (first.length < 12) throw new Error("Use a password of at least 12 characters.");
  const second = await readSecret("Repeat password: ");
  if (first !== second) throw new Error("Passwords do not match.");
  const hash = await bcrypt.hash(first, 12);
  console.log(`ADMIN_PASSWORD_HASH=base64:${Buffer.from(hash, "utf8").toString("base64")}`);
}

main().then(() => process.exit(0), (error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
