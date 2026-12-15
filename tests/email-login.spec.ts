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
  let cloudRequests = 0;
  await page.route("http://127.0.0.1:8794/functions/v1/yuer/api/**", async route => {
    cloudRequests++;
    const request = route.request();
    const path = new URL(request.url()).pathname.replace("/functions/v1/yuer", "");
    await route.continue({ url: "http://127.0.0.1:8788" + path });
  });
  await page.goto("/");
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
  await expect(page.getByLabel("V2 我的称呼")).toBeVisible();
  await expect.poll(() => cloudRequests).toBeGreaterThan(0);
  await page.getByLabel("V2 我的称呼").fill("试用甲");
  await page.getByLabel("V2 空间名称").fill("试用空间");
  await page.getByRole("button",{name:"创建真实双人空间"}).click();
  await expect(page.getByRole("navigation",{name:"空间视图"})).toBeVisible();
  await page.reload();
  await page.getByRole("button",{name:"设置",exact:true}).click();
  await expect(page.getByLabel("V2 真实双人入口")).toContainText("试用空间");
  await expect(page.getByLabel("V2 当前恢复码")).toHaveCount(0);
  page.once("dialog",dialog=>dialog.accept());
  await page.getByRole("button",{name:"退出本设备"}).click();
  await expect(page.getByRole("button",{name:"登录",exact:true})).toBeVisible();
  account = { ...user, id: crypto.randomUUID(), email: "other@example.test" };
  await page.getByLabel("邮箱", { exact: true }).fill(account.email);
  await page.getByLabel("密码", { exact: true }).fill("another-password");
  await page.getByRole("button", { name: "登录", exact: true }).click();
  await expect(page.getByLabel("V2 我的称呼")).toBeVisible();
  await expect(page.getByLabel("V2 真实双人入口")).not.toContainText("试用空间");
  await expect(page.getByRole("navigation", { name: "空间视图" })).toHaveCount(0);
});
