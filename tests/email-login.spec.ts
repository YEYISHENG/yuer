import { createTwoPersonSpace, openSettingsDialog } from "./helpers/settings";
import { respondConfirm } from "./helpers/uiPickers";
import { createServer } from "node:http";
import { once } from "node:events";
import { expect, test } from "@playwright/test";

test("邮箱模式下注册、登录、创建空间、刷新和退出", async ({page}) => {
  test.skip(process.env.TEST_EMAIL_AUTH !== "1", "需要启用邮箱模式的测试配置");
  const user = { id: crypto.randomUUID(), email: "test@example.test", email_confirmed_at: new Date().toISOString() };
  let account = user;
  const session = { user, access_token: "test-access", refresh_token: "test-refresh", expires_in: 3600, token_type: "bearer" };
  const authServer = createServer((req, res) => {
    if (req.url !== "/auth/v1/user" || req.headers.authorization !== "Bearer test-access") {
      res.writeHead(401).end();
      return;
    }
    res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(account));
  }).listen(8794, "127.0.0.1");
  await once(authServer, "listening");
  page.on("close", () => authServer.close());
  await page.route("**/auth/v1/**", async route => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/signup")) {
      await route.fulfill({json:user});
    } else if (url.pathname.endsWith("/token")) {
      await route.fulfill({json:{...session,user:account}});
    } else if (url.pathname.endsWith("/logout")) {
      await route.fulfill({status:204});
    } else {
      await route.fulfill({json:user});
    }
  });
  let notify: (() => void) | undefined;
  await page.routeWebSocket(/\/realtime\/v1\/websocket/, socket => {
    socket.onMessage(message=>{
      const [join,ref,topic,event,data]=JSON.parse(message.toString());
      if(event==="phx_join"){
        expect(topic).toBe("realtime:yuer:"+user.id);
        expect(data.config.private).toBe(true);
        notify=()=>socket.send(JSON.stringify([null,null,topic,"broadcast",{type:"broadcast",event:"records",payload:{}}]));
      }
      if(event==="phx_join"||event==="heartbeat"||event==="phx_leave"){
        socket.send(JSON.stringify([join,ref,topic,"phx_reply",{status:"ok",response:{}}]));
      }
    });
  });
  let cloudRequests = 0;
  let amapEnabled = false;
  let amapConfigured = false;
  const profiles: {id:string;name:string;model:string;protocol:string;baseUrl:string}[] = [];
  let revision = 0;
  let routes = {};
  let defaultId: string | null = null;
  await page.route("http://127.0.0.1:8794/functions/v1/yuer/api/**", async route => {
    cloudRequests++;
    const request = route.request();
    const path = new URL(request.url()).pathname.replace("/functions/v1/yuer", "");
    if (path === "/api/amap") {
      const data = request.postDataJSON();
      if (data?.action === "save") amapEnabled = amapConfigured = true;
      if (data?.action === "toggle") amapEnabled = data.enabled;
      if (data?.action === "delete") amapEnabled = amapConfigured = false;
      if (data?.action === "search") {
        expect(data.near).toMatchObject({lat:39.97,lng:116.32});
        expect(data.all).toBeUndefined();
        expect(data.keyword).toBe("友仁居");
        return route.fulfill({json:{city:"北京市",places:[{id:"amap:1",name:"友仁居(知春路店)",city:"北京市",
          address:"海淀区 知春路",coordinateSystem:"wgs84",lat:39.97,lng:116.32}]}});
      }
      return route.fulfill({json:{configured:amapConfigured,enabled:amapEnabled}});
    }
    if (path === "/api/ai-settings") {
      const data = request.postDataJSON();
      if (data?.action === "models") return route.fulfill({ json: { models: ["model-a","model-b"] } });
      if (data?.action === "test") return route.fulfill({ json: { ok: true } });
      if (data?.action === "save") {
        const { name, protocol, model, baseUrl } = data.profile;
        profiles.push({ id: crypto.randomUUID(), name, protocol, model, baseUrl });
        defaultId ??= profiles[0].id;
      }
      if (data?.action === "route") { routes = data.routes; defaultId = data.defaultId; }
      if (data) revision++;
      return route.fulfill({ json: { profiles, revision, routes, defaultId } });
    }
    await route.continue({ url: "http://127.0.0.1:8788" + path });
  });
  await page.goto("/");
  await expect(page.getByText("两个人的生活，慢慢记下来。")).toBeVisible();
  await page.getByRole("button", { name: "忘记密码" }).click();
  await page.getByLabel("邮箱", { exact: true }).fill(user.email);
  const reset = page.waitForRequest(request => request.url().includes("/auth/v1/recover"));
  await page.getByRole("button", { name: "发送重置邮件" }).click();
  expect(new URL((await reset).url()).searchParams.get("redirect_to")).toBe(new URL("/", page.url()).href);
  await expect(page.getByRole("status")).toContainText("重置密码邮件");
  await page.getByRole("button",{name:"注册新账号"}).click({ timeout:3000 });
  await page.getByLabel("邮箱", {exact:true}).fill(user.email);
  await page.getByLabel("密码", {exact:true}).fill("example-password");
  const password = page.getByLabel("密码", { exact: true });
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "显示密码" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await expect(password).toHaveValue("example-password");
  await page.getByRole("button", { name: "隐藏密码" }).click();
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button",{name:"注册并验证邮箱"}).click();
  await expect(page.getByRole("status")).toContainText("邮箱");
  await page.getByLabel("密码", {exact:true}).fill("example-password");
  await page.getByRole("button",{name:"登录",exact:true}).click();
  await expect(page.getByRole("button", { name: "创建空间", exact: true })).toBeVisible();
  await expect.poll(() => cloudRequests).toBeGreaterThan(0);
  await createTwoPersonSpace(page, "试用空间", "试用甲");
  await expect(page.getByRole("navigation",{name:"空间视图"})).toBeVisible();
  notify=undefined;
  await page.reload();
  await page.getByRole("button",{name:"设置",exact:true}).click();
  await expect.poll(()=>Boolean(notify)).toBeTruthy();
  const sync=page.waitForRequest("**/records/sync",{timeout:5000});
  notify!();
  await sync;
  await expect(page.getByLabel("双人空间")).toContainText("试用空间");
  await expect(page.getByLabel("当前恢复码")).toHaveCount(0);
  const map = await openSettingsDialog(page, "地图服务");
  const amap = map.getByRole("button",{name:/^高德地点搜索/});
  await amap.click({timeout:4000});
  const mapDialog = page.getByRole("dialog",{name:"高德地点搜索"});
  await mapDialog.getByLabel("Web 服务 Key").fill("personal-fixture-key");
  await mapDialog.getByRole("button",{name:"验证并启用"}).click();
  await expect(mapDialog).toHaveCount(0);
  await expect(amap).toContainText("已启用");
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("personal-fixture-key");
  await map.getByRole("button", { name: "关闭地图服务" }).click();
  await expect(map).toHaveCount(0);
  await page.getByRole("button",{name:"足迹",exact:true}).click();
  await page.context().grantPermissions(["geolocation"]);
  await page.context().setGeolocation({latitude:39.97,longitude:116.32});
  await expect(page.getByLabel("切换搜索城市")).toHaveCount(0);
  const placeSearch = page.getByLabel("搜索地图位置");
  await placeSearch.dispatchEvent("compositionstart");
  await placeSearch.fill("you");
  await page.waitForTimeout(700);
  await expect(page.getByLabel("地图位置搜索结果")).toHaveCount(0);
  await placeSearch.fill("友仁居");
  await placeSearch.dispatchEvent("compositionend", { data: "友仁居" });
  // 等待输入联想自动出现，不触发提交。
  await expect(page.getByLabel("地图位置搜索结果")).toContainText("友仁居(知春路店)");
  await page.getByLabel("地图位置搜索结果").getByRole("button",{name:/友仁居/}).click();
  await expect(page.getByRole("dialog",{name:"友仁居(知春路店)"})).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button",{name:"设置",exact:true}).click();
  await openSettingsDialog(page, "地图服务");
  await amap.click();
  await expect(mapDialog.getByLabel("Web 服务 Key")).toHaveValue("");
  await mapDialog.getByRole("button",{name:"停用高德"}).click();
  await expect(mapDialog).toHaveCount(0);
  await expect(amap).toContainText("已停用");
  await amap.click();
  await mapDialog.getByRole("button",{name:"删除密钥"}).click();
  await respondConfirm(page);
  await expect(mapDialog).toHaveCount(0);
  await expect(amap).toContainText("未配置");
  await map.getByRole("button", { name: "关闭地图服务" }).click();
  await expect(map).toHaveCount(0);
  const ai = await openSettingsDialog(page, "AI 服务");
  await ai.getByRole("button", { name: "新增配置" }).click({ timeout: 3000 });
  const editorDialog = page.getByRole("dialog", { name: "新增 AI 配置" });
  await editorDialog.getByRole("button", { name: "Claude", exact: true }).click();
  await editorDialog.getByLabel("API Key", { exact: true }).fill("fixture-private-key");
  await editorDialog.getByRole("button", { name: "获取模型" }).click();
  await editorDialog.getByRole("button", { name: "model-b", exact: true }).click();
  await editorDialog.getByRole("button", { name: "测试连接" }).click();
  await expect(editorDialog).toContainText("连接成功");
  await editorDialog.getByRole("button", { name: "保存配置" }).click();
  await expect(ai).toContainText("model-b");
  await ai.getByRole("button", { name: /按功能指定模型/ }).click();
  const routesDialog = page.getByRole("dialog", { name: "按功能指定模型" });
  await routesDialog.getByLabel("记忆问答配置").click();
  await page.getByRole("dialog", { name: "记忆问答使用的配置" }).getByRole("option", { name: /^Claude/ }).click();
  await routesDialog.getByLabel("记忆问答模型").fill("qa-model");
  await routesDialog.getByRole("button", { name: "保存分配" }).click();
  await expect.poll(() => JSON.stringify(routes)).toContain("qa-model");
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("fixture-private-key");
  await expect(routesDialog).toHaveCount(0);
  await ai.getByRole("button", { name: "关闭AI 服务" }).click();
  await expect(ai).toHaveCount(0);
  const accountDialog = await openSettingsDialog(page, "账号与设备");
  await expect(accountDialog.getByRole("button", { name: "查看恢复码" })).toHaveCount(0);
  await accountDialog.getByRole("button", { name: "退出本设备" }).click();
  await respondConfirm(page);
  await expect(page.getByRole("button",{name:"登录",exact:true})).toBeVisible();
  account = { ...user, id: crypto.randomUUID(), email: "other@example.test" };
  await page.getByLabel("邮箱", { exact: true }).fill(account.email);
  await page.getByLabel("密码", { exact: true }).fill("another-password");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await expect(page.getByRole("button", { name: "创建空间", exact: true })).toBeVisible();
  await expect(page.getByLabel("双人空间")).not.toContainText("试用空间");
  await expect(page.getByRole("navigation", { name: "空间视图" })).toHaveCount(0);
});
