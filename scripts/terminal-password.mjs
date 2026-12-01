export function readSecret(prompt) {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== "function")
    throw new Error("Open the launcher in an interactive terminal.");

  return new Promise((resolve, reject) => {
    let input = "";
    process.stdout.write(prompt);
    process.stdin.setEncoding("utf8");
    process.stdin.resume();
    process.stdin.setRawMode(true);

    function finish(error) {
      process.stdin.off("data", capture);
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdout.write("\n");
      if (error) reject(error);
      else resolve(input);
    }

    function capture(data) {
      for (const char of data) {
        if (char === "\u0003") return finish(new Error("Cancelled."));
        if (char === "\r" || char === "\n") return finish();
        if (char === "\b" || char === "\x7f")
          input = [...input].slice(0, -1).join("");
        else if (char >= " " && input.length < 2048) input += char;
      }
    }
    process.stdin.on("data", capture);
  });
}
