#!/usr/bin/env node
/**
 * 发布前自检：版本/文档/许可证/包内容。
 * 只读，不发布、不修改文件。
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (relative) => fs.readFileSync(path.join(root, relative), "utf8");
const failures = [];
const checks = [];

function check(name, condition, detail = "") {
  checks.push({ name, ok: Boolean(condition), detail });
  if (!condition) failures.push(`${name}${detail ? `：${detail}` : ""}`);
}

const pkg = JSON.parse(read("package.json"));
const readme = read("README.md");
const changelog = read("CHANGELOG.md");
const license = read("LICENSE");

check("package.name", pkg.name === "dsh-novel-free", pkg.name);
check("package.version", /^\d+\.\d+\.\d+$/.test(pkg.version), pkg.version);
check("README 当前版本", readme.includes(`当前版本：**${pkg.version}`), pkg.version);
check("README 发布状态", /已发布|尚未发布|未发布/.test(readme), "README 应说明发布状态");
check("CHANGELOG 版本节点", changelog.includes(`## ${pkg.version}`), pkg.version);
check("LICENSE", /MIT License|MIT/.test(license), "LICENSE");
check("DETAIL 存在", fs.existsSync(path.join(root, "docs/DETAIL.md")));
check("MARKET 存在", fs.existsSync(path.join(root, "docs/MARKET.md")));
check("DETAIL 版本", read("docs/DETAIL.md").includes(pkg.version), pkg.version);
check("MARKET 版本", read("docs/MARKET.md").includes(pkg.version), pkg.version);
check("main 入口", fs.existsSync(path.join(root, pkg.main || "index.js")), pkg.main);
check("bundle patch", fs.existsSync(path.join(root, pkg.dsh?.bundle?.patch || "cordis.patch.yml")), pkg.dsh?.bundle?.patch);
for (const [key, target] of Object.entries(pkg.exports || {})) {
  if (typeof target !== "string" || target.includes("*")) continue;
  check(`exports ${key}`, fs.existsSync(path.join(root, target)), target);
}

let pack = null;
try {
  const npmCli = process.env.npm_execpath;
  const useCli = Boolean(npmCli && fs.existsSync(npmCli));
  const command = useCli ? process.execPath : (process.platform === "win32" ? "npm.cmd" : "npm");
  const args = useCli ? [npmCli, "pack", "--dry-run", "--json"] : ["pack", "--dry-run", "--json"];
  const raw = execFileSync(command, args, {
    cwd: root,
    encoding: "utf8",
    shell: !useCli && process.platform === "win32",
    stdio: ["ignore", "pipe", "pipe"],
  });
  const parsed = JSON.parse(raw);
  pack = Array.isArray(parsed) ? parsed[0] : parsed;
} catch (error) {
  check("npm pack --dry-run", false, error instanceof Error ? error.message : String(error));
}

if (pack) {
  check("pack 包名", pack.name === pkg.name, pack.name);
  check("pack 版本", pack.version === pkg.version, pack.version);
  check("pack 文件数", Array.isArray(pack.files) && pack.files.length > 0, String(pack.files?.length ?? 0));
  const files = (pack.files || []).map((item) => item.path);
  for (const required of ["index.js", "client.js", "cordis.patch.yml", "README.md", "CHANGELOG.md", "LICENSE", "docs/DETAIL.md", "docs/MARKET.md"]) {
    check(`pack 包含 ${required}`, files.includes(required), required);
  }
  for (const forbidden of [".dsh-novel-free/", "node_modules/", ".env"]) {
    check(`pack 不包含 ${forbidden}`, !files.some((file) => file.includes(forbidden)), forbidden);
  }
  check("pack 大小", Number(pack.size) > 0, `${pack.size} bytes`);
}

for (const item of checks) {
  console.log(`${item.ok ? "✔" : "✘"} ${item.name}${item.detail ? ` (${item.detail})` : ""}`);
}
console.log("");
console.log(`结果：${checks.length - failures.length}/${checks.length} 通过`);
if (pack) console.log(`包：${pack.name}@${pack.version}，${pack.files?.length ?? 0} 文件，${pack.size} bytes`);
if (failures.length) {
  console.error(`发布自检失败：\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
console.log("发布自检通过（未执行发布）。");
