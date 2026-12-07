import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

let input = "";
for await (const chunk of process.stdin) input += chunk;

const file = JSON.parse(input).tool_input?.file_path;
if (!file || !/\.[cm]?[jt]sx?$/.test(file)) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const absolute = path.resolve(root, file);
const part = path.relative(root, absolute).split(path.sep)[0];
if (!["frontend", "backend", "mcp-server"].includes(part)) process.exit(0);

const cwd = path.join(root, part);
const oxlint = path.join(cwd, "node_modules", "oxlint", "bin", "oxlint");
if (!existsSync(oxlint)) process.exit(0);

try {
  execFileSync(process.execPath, [oxlint, "--deny-warnings", path.relative(cwd, absolute)], { cwd, encoding: "utf8" });
} catch (error) {
  process.stderr.write(`oxlint found problems in ${path.relative(root, absolute)}:\n${error.stdout ?? ""}${error.stderr ?? ""}`);
  process.exit(2);
}
