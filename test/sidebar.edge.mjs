// Optional browser suite. Run separately with Node >=22.15, Edge, playwright-core,
// esbuild, react and react-dom available to Node (or via NODE_PATH).
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createRequire, registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import { setTimeout as wait } from "node:timers/promises";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");
const { buildSync } = require("esbuild");
const client = fileURLToPath(new URL("../client.js", import.meta.url));
const peers = {
  "@deepseek-ai/dsh-session": "export const SessionId = id => id",
  "@deepseek-ai/dsh-typert-protocol": "export class TypertRemoteService { constructor(ctx){this.ctx=ctx} }; export const Remote=()=>()=>{}",
};
registerHooks({ resolve(id, ctx, next) {
  return peers[id] ? { shortCircuit: true, url: "data:text/javascript," + encodeURIComponent(peers[id]) } : next(id, ctx);
} });
const { default: Remote } = await import("../lib/remote.js");
const ui = buildSync({
  stdin: { contents: "window.React=require(" + JSON.stringify(require.resolve("react")) +
    ");window.createRoot=require(" + JSON.stringify(require.resolve("react-dom/client")) + ").createRoot", resolveDir: process.cwd() },
  bundle: true, write: false, platform: "browser",
}).outputFiles[0].text;
const temp = await fs.mkdtemp(path.join(os.tmpdir(), "free-sidebar-"));
const calls = [], faults = [];
const title = "雾港来信", author = "许舟";
let failBootstrap = false, slow = false;
const sameName = [
  { url:"https://book.qidian.com/info/71", title:"《归港》 作者：舟白", snippet:"主角：叶青" },
  { url:"https://book.qidian.com/info/72", title:"《归港》 作者：江照", snippet:"主角：许晴" },
  { url:"https://harbor.example/book/13", title:"《归港》 作者：舟白", snippet:"主角：叶青" },
];
const remote = new Remote({
  agents: { get: id => id }, workingDirectory: { ensure: id => path.join(temp, id) },
  typert: { register() {} },
  web: {
    async search({query}) {
      if (query.includes("归港")) return { sources: sameName };
      return { sources: [
        "https://book.qidian.com/info/123", "https://books.example/book/2#/story/3",
        "https://archive.example/info/3", "https://archive.example/book/4",
        "https://baike.baidu.com/item/5", "https://pan.baidu.com/s/6",
      ].map(url => ({ url, title: "《" + title + "》 - " + author, snippet: "主角叶青" })) };
    },
    async fetch({ url }, signal) {
      const match = sameName.find(s => s.url === url);
      if (match) return { url, statusCode: 200, body: "<title>" + match.title + "</title>" };
      if (slow) await wait(2000, null, { signal });
      return { url, statusCode: 200, body: { kind: "html", content: "<title>《" + title + "》 - " + author + "</title>" } };
    },
  },
});
let browser;
try {
  browser = await chromium.launch({ headless: true, ...(process.env.EDGE_PATH ? { executablePath: process.env.EDGE_PATH } : { channel: "msedge" }) });
  const page = await browser.newPage({ viewport: { width: 338, height: 720 }, locale: "zh-CN" });
  page.setDefaultTimeout(30000);
  page.on("pageerror", e => faults.push(e.message));
  page.on("console", m => { if (m.type() === "error") faults.push(m.text().slice(0, 300)); });
  await page.route("**/*", r => r.abort());
  await page.exposeFunction("invoke", async (method, ...args) => {
    calls.push([method, ...args]);
    if (method === "bootstrap" && failBootstrap) {
      failBootstrap = false;
      return { ok: false, error: { message: "模拟暂时离线" } };
    }
    if (method === "blocklist") await wait(210);
    try { return { ok: true, value: await remote[method](...args) }; }
    catch (e) { return { ok: false, error: { message: e.message } }; }
  });
  await page.setContent('<style>body{margin:0;font:14px "Microsoft YaHei"}header{height:36px}main{height:calc(100vh - 36px)}</style><header></header><main hidden></main>');
  await page.addScriptTag({ content: ui });
  await page.evaluate(() => {
    window.__ModuleLoader__ = { load: obj => { window.plugin = obj.factory(() => window.React); } };
    window.open = (...args) => { window.opened = args; };
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async text => { window.copied = text; } } });
  });
  await page.addScriptTag({ path: client });
  await page.evaluate(async () => {
    const slots = {}, main = document.querySelector("main");
    const root = window.createRoot(main), header = window.createRoot(document.querySelector("header"));
    const services = {
      "remote.freePanel": {},
      sidebarRightTabs: { register: spec => { window.tab = spec; } },
      sidebarRight: { openTab: kind => {
        if (kind !== window.tab.kind) throw Error("wrong tab");
        main.hidden = false;
        window.show("one");
      } },
    };
    const ctx = {
      effect: fn => fn(), get: key => services[key], inject: (_, fn) => fn(ctx),
      slots: { inject: (_, fn) => fn(), register: (spec, component) => { slots[spec.name] = { spec, component }; } },
      remote: { $mount: async contract => {
        for (const { method } of contract.descriptors) services["remote.freePanel"][method] = (...args) => window.invoke(method, ...args);
      } },
    };
    await window.plugin.apply(ctx);
    window.show = session => {
      const body = slots["sidebar.right.pane.tab"];
      if (body.spec.key !== window.tab.id) throw Error("wrong slot");
      root.render(window.React.createElement(body.component, body.spec.inject(session)));
    };
    const launcher = slots["conversation.session.header.utilities"];
    header.render(window.React.createElement(launcher.component, launcher.spec.inject("one")));
  });
  const panel = page.locator("main");
  const button = name => panel.getByRole("button", { name, exact: typeof name === "string" });
  const click = name => button(name).first().click();
  const field = name => panel.getByRole("textbox", { name, exact: true });
  const visible = text => panel.getByText(text, { exact: typeof text === "string" }).first().waitFor();
  const shot = async name => {
    if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, name + ".png") });
  };
  await page.locator("header button").click();
  try {
    const noOverflow = async () => {
      const sizes = await panel.locator(".nf-panel, .nf-scroll").evaluateAll(nodes => nodes.map(n => [n.clientWidth, n.scrollWidth]));
      for (const [w, scroll] of sizes) assert.ok(scroll <= w + 1, "horizontal overflow: " + scroll + " > " + w);
    };
    const openBook = () => page.locator("header button").click();
    const starts = () => calls.filter(([m]) => m === "startSearch");
    await field("书名").waitFor();
    await shot("start");
    await click("历史");
    await visible(/暂无搜索历史/);
    await click("返回找书");
    await click("按主角找书");
    await field("主角").fill("叶青");
    await field("主角").press("Enter");
    await visible("先确认是哪一本");
    await visible(/标题或摘要提及主角名/);
    assert.equal(starts().length, 1);
    await click("清空");
    await field("书名").fill(title);
    await field("书名").dispatchEvent("keydown", { key: "Enter", isComposing: true, bubbles: true });
    await wait(300);
    assert.equal(starts().length, 1, "IME commits must not start searches");
    await field("书名").clear();
    await field("作者").fill(author);
    await field("作者").press("Enter");
    await visible("先确认是哪一本");
    await click("用这本");
    await button("导出").waitFor();
    assert.equal(starts().length, 3);
    assert.equal(starts().at(-1)[2].author, author);
    await shot("results");
    await click(/^官方 /);
    assert.equal(await panel.locator("article").count(), 1);
    await click("复制线索");
    await visible(/已复制这条线索/);
    const copied = await page.evaluate(() => window.copied);
    assert.ok(copied.includes("https://book.qidian.com/info/123") && copied.includes(author) && copied.includes("可打开"));
    await click(/^第三方 /);
    await click("打开");
    assert.deepEqual(await page.evaluate(() => window.opened), ["https://books.example/book/2#/story/3", "_blank", "noopener,noreferrer"]);
    await click(/查看 1 个镜像/);
    await click("打开镜像");
    assert.match(await page.evaluate(() => window.opened[0]), /^https:\/\/archive\.example\//);
    await click(/^网盘 /);
    assert.equal(await button("更多").count(), 0);
    await click("显示链接");
    await visible("https://pan.baidu.com/s/6");
    await click("收起链接");
    await click(/^已过滤 /);
    await visible("资料/百科");
    await click(/^全部 /);
    await click("更多");
    await click("重查");
    await visible("重查完成");
    await click("设置");
    await shot("settings");
    const check = panel.getByRole("checkbox", { name: "起点中文网" });
    await check.click();
    await check.click();
    await wait(900);
    assert.equal(await check.isChecked(), false);
    assert.deepEqual(calls.filter(([m]) => m === "blocklist").slice(-2).map(c => c[2].action), ["add", "remove"]);
    await check.click();
    await click("返回搜索结果");
    await button(/^官方 /).waitFor({ state: "hidden" });
    await click(/已屏蔽 1 项/);
    await click("恢复 起点中文网");
    await click("返回搜索结果");
    await button(/^官方 /).waitFor();
    await click("导出");
    for (const format of ["Markdown", "JSON"]) {
      await click(format);
      const label = await panel.getByText(format === "JSON" ? /已导出：.*[.]json$/ : /已导出：.*[.]md$/).innerText();
      const filename = label.split("已导出：")[1];
      const file = path.isAbsolute(filename) ? filename : path.join(temp, "one", filename);
      assert.ok(file.startsWith(temp));
      assert.ok((await fs.readFile(file, "utf8")).includes(title));
    }
    await click("历史");
    await click(new RegExp(title));
    assert.equal(await field("作者").inputValue(), author);
    await openBook();
    await field("书名").waitFor();
    assert.equal(await field("书名").inputValue(), title);
    for (const width of [250, 320, 420]) {
      await page.setViewportSize({ width, height: 640 });
      await noOverflow();
      await click("设置");
      await noOverflow();
      await click("返回搜索结果");
    }
    await click("设置");
    await panel.getByPlaceholder("平台名", { exact: true }).fill("书架");
    await panel.getByPlaceholder("域名", { exact: true }).fill("shelf.example");
    await click("添加");
    await panel.getByRole("checkbox", { name: "书架" }).waitFor();
    await panel.getByRole("combobox").selectOption({ label: "书架" });
    await panel.getByPlaceholder("如 m.example.com").fill("alias.example");
    await click("补域名");
    await visible("已补充平台域名");
    await click("删除平台 书架");
    await panel.getByRole("checkbox", { name: "书架" }).waitFor({state: "hidden"});
    assert.equal(await panel.getByRole("combobox").inputValue(), "qidian");
    await click("薄荷");
    await click("雾蓝");
    await panel.locator('input[type=color]').fill("#141e1c");
    await click("返回搜索结果");
    await wait(500);
    await shot("dark");
    await click("粘贴");
    await click("检查链接");
    await visible(/至少一个 URL/);
    slow = true;
    await field("粘贴链接").fill("https://slow.example/1");
    await click("检查链接");
    await click("取消");
    await visible("已取消");
    assert.equal((await remote.history("one")).history.length, 1);
    slow = false;
    await click("粘贴");
    await field("粘贴链接").fill("https://one.example/book/123\nhttps://two.example/book/456");
    await click("检查链接");
    await button("导出").waitFor();
    await visible("粘贴链接");
    assert.equal((await remote.history("one")).history.length, 2);
    failBootstrap = true;
    await page.evaluate(() => window.show("two"));
    await visible("模拟暂时离线");
    await click("重试");
    await field("书名").waitFor();
    assert.equal(await field("书名").inputValue(), "");
    await click("历史");
    await visible(/暂无搜索历史/);
    await page.evaluate(() => window.show("one"));
    await field("书名").waitFor();
    await click("设置");
    assert.equal(await panel.locator('input[type=color]').inputValue(), "#141e1c");
    await click("恢复默认");
    await page.waitForFunction(() => document.querySelector('input[type=color]')?.value === "#f7f6f2");
    // Same title, two authors on one platform. Keep notes and source identity
    // through save, return, workspace switch, preview, copy and remove.
    await click("返回找书");
    await page.setViewportSize({ width: 354, height: 760 });
    await field("书名").fill("归港");
    await click("作者 / 主角");
    await field("作者").fill("舟白");
    await field("主角").fill("叶青");
    await click("搜索");
    await button("导出").waitFor();
    assert.equal(await panel.locator("article").count(), 3);
    await click(/同名核对/);
    await visible(/与检索作者不同/);
    await click("选这组");
    assert.equal(await panel.getByRole("checkbox", {checked:true}).count(),2);
    await shot("compare");
    await noOverflow();
    await click("AI 预览");
    const preview = field("AI 资料预览");
    await preview.waitFor();
    assert.ok(!(await preview.inputValue()).includes("江照"));
    await click("返回选择");
    await click("存书单");
    await click("同类作品");
    await field("写作备注").fill("比较开篇的悬念设置");
    await shot("save");
    await click("保存");
    await visible("创作参考书单");
    assert.equal(await panel.locator("article").count(),2);
    await field("筛选收藏").fill("不存在的记录");
    await visible(/没有匹配的来源/);
    await field("筛选收藏").clear();
    await click("编辑");
    await field("写作备注").fill("分析码头的场景调度");
    await click("保存");
    await visible("分析码头的场景调度");
    await click("重命名");
    await field("书单名").fill("悬疑开篇");
    await click("保存");
    await visible("创作参考书单");
    await click("返回搜索结果");
    await click(/^第三方 /);
    await click("收藏");
    await click("保存");
    await visible(/跳过 1 条重复链接/);
    await visible("分析码头的场景调度");
    await click("返回搜索结果");
    await click(/^官方 /);
    await panel.locator("article").first().getByRole("checkbox").check();
    await click(/^第三方 /);
    await panel.locator("article").first().getByRole("checkbox").check();
    await click("AI 预览");
    await preview.waitFor();
    assert.match(await preview.inputValue(), /\[2\]/);
    await click("返回选择");
    await click("清空选择");
    await click("书单");
    await visible("创作参考书单");
    await click("新建书单");
    await field("书单名").fill("备选资料");
    await click("创建");
    await click("删除空书单");
    await click("取消");
    await click("删除空书单");
    await click("确认删除空书单");
    await visible("创作参考书单");
    await page.evaluate(() => window.show("two"));
    await field("书名").waitFor();
    await click("书单");
    await visible("创作参考书单");
    assert.equal(await panel.locator("article").count(),0);
    await page.evaluate(() => window.show("one"));
    await field("书名").waitFor();
    await click("书单");
    await visible("分析码头的场景调度");
    await click("选这组");
    await shot("library");
    for (const width of [250,320,420]) {
      await page.setViewportSize({ width, height:660 });
      await noOverflow();
      const lastAction = panel.locator("article").last().getByRole("button", { name:"移出" });
      await lastAction.scrollIntoViewIfNeeded();
      await lastAction.click({ trial:true });
      const bounds = await lastAction.boundingBox();
      const dock = await panel.locator(".nf-bar").boundingBox();
      assert.ok(bounds.y + bounds.height <= dock.y, "selection bar covers last action at " + width);
    }
    await page.setViewportSize({width:354,height:760});
    await click("AI 预览");
    await click("同类分析");
    await field("核对问题").fill("区分已知资料与阅读后才能回答的问题");
    await preview.waitFor();
    assert.match(await preview.inputValue(), /比较同类作品/);
    await click(/调整来源/);
    const beforeOrder = await preview.inputValue();
    await click("上移");
    await preview.waitFor();
    assert.notEqual((await preview.inputValue()).split("链接：")[1], beforeOrder.split("链接：")[1]);
    const choiceBoxes = panel.getByRole("checkbox", { name:/纳入/ });
    await choiceBoxes.first().uncheck();
    await preview.waitFor();
    assert.doesNotMatch(await preview.inputValue(), /\[2\]/);
    await choiceBoxes.last().uncheck();
    assert.equal(await button("复制资料").isDisabled(), true);
    await choiceBoxes.first().check();
    await choiceBoxes.last().check();
    await click(/调整来源/);
    await preview.waitFor();
    assert.doesNotMatch(await preview.inputValue(), /分析码头|比较开篇/);
    await panel.getByRole("checkbox", {name:"包含我的写作备注"}).check();
    await preview.waitFor();
    const expected = await preview.inputValue();
    assert.match(expected, /分析码头的场景调度/);
    await click("复制资料");
    await visible(/已复制。请在目标对话/);
    assert.equal(await page.evaluate(() => window.copied), expected);
    await shot("preview");
    await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error("Denied"); }; });
    await click("复制资料");
    await visible(/已选中全文/);
    assert.equal(await preview.evaluate(n => n.selectionEnd - n.selectionStart),expected.length);
    await noOverflow();
    await click("返回选择");
    await click("AI 预览");
    await preview.waitFor();
    await remote.blocklist("one", {action:"add",target:{type:"domain",value:"harbor.example"}});
    await click("复制资料");
    await visible(/来源已变化/);
    assert.equal(await button("复制资料").isDisabled(), true);
    await remote.blocklist("one", {action:"remove",target:{type:"domain",value:"harbor.example"}});
    await click("重新预览");
    await preview.waitFor();
    const shelfNow = await remote.references("one", {action:"list"});
    await remote.references("one", {action:"edit", revision:shelfNow.revision, itemId:shelfNow.items[0].id,
      listId:shelfNow.items[0].listId, note:"已在其他会话修改"});
    await click("复制资料");
    await visible(/书单已在其他会话更新/);
    assert.equal(await button("复制资料").isDisabled(), true);
    await click("返回选择");
    await click("刷新");
    await visible("已在其他会话修改");
    await click("移出");
    await click("取消");
    assert.equal(await panel.locator("article").count(),2);
    await click("移出");
    await click("确认移出书单");
    await visible("创作参考书单");
    assert.equal(await panel.locator("article").count(),1);
    console.log("PASS: distinct authors, cross-filter selection, booklists, notes, session isolation, scope, AI preview, clipboard and removal");
    assert.deepEqual(faults, []);
    console.log("PASS: Edge clicks, IME, work choice, source links, filtering, recheck, rapid clicks, exports, history, narrow layouts, paste, cancel, sessions, retry and theme");
  } catch (e) {
    await shot("error");
    console.error((await panel.innerText()).slice(-780), faults);
    throw e;
  }
  assert.deepEqual(faults, []);
} finally {
  await browser?.close();
  await fs.rm(temp, { recursive: true, force: true, maxRetries: 3 });
}
