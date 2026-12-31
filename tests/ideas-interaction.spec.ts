import { test, expect } from "@playwright/test";

test.beforeEach(async ({page})=>{
  await page.setViewportSize({width:390,height:670});
  await page.addInitScript(()=>{
    const createdAt = new Date().toISOString();
    localStorage.setItem("shared-memory-space:v1", JSON.stringify({
      records:Array.from({length:18},(_,i)=>({id:String(i),author:"me",content:"傍晚沿着河边散步 "+i,memoryCardIds:[],mediaAssetIds:[],createdAt})),
      proposals:Array.from({length:5},(_,i)=>({id:String(i),title:"散步 "+i,note:"",kind:"side",status:"active",createdAt}))
    }));
  });
  await page.goto("/");
  await page.getByRole("button",{name:"想法",exact:true}).click();
});

test("滑动长正文后工具栏停在左侧原位", async ({page})=>{
  const rail=page.locator(".rail-tools");
  await expect(rail).toBeVisible();
  await page.waitForTimeout(550);
  const start=await rail.boundingBox();
  await page.locator(".phone-content").evaluate(el=>el.scrollTop=el.scrollHeight);
  await expect.poll(()=>page.locator(".phone-content").evaluate(el=>el.scrollTop)).toBeGreaterThan(400);
  expect(Math.abs((await rail.boundingBox())!.y - start!.y)).toBeLessThan(1);
  await rail.getByRole("button",{name:/主线/}).click();
  await expect(page.locator(".rail-sheet")).toBeInViewport({ratio:.99});
});

test("手指从任务卡起滑可看完整末项，标题和背景保持静止",async ({page})=>{
  await page.getByRole("button",{name:/主线 \/ 支线/}).click();
  await expect(page.locator(".rail-tools button:first-child small")).toHaveText("5",{timeout:1200});
  await expect(page.locator(".task-scroll")).toHaveCSS("scrollbar-width","none");
  const cards=page.locator(".proposal-card");
  await expect(cards).toHaveCount(5);
  await page.waitForTimeout(450);
  const heading=page.locator(".rail-sheet .section-title");
  const start=await heading.boundingBox();
  const background = await page.locator(".phone-content").evaluate(el => el.scrollTop);
  const client=await page.context().newCDPSession(page);
  for(let pass=0;pass<3;pass++){
    const {x,y,width,height}=(await cards.nth(1+pass).boundingBox())!;
    const point=(i:number)=>[{x:x+width/2,y:y+height/2-i*12}];
    await client.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:point(0)});
    for(let i=1;i<=10;i++){
      await client.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:point(i)});
      await page.waitForTimeout(25);
    }
    await client.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    await page.waitForTimeout(400);
  }
  await expect(cards.last()).toBeInViewport({ratio:.99,timeout:1500});
  expect(await heading.boundingBox()).toEqual(start);
  expect(await page.locator(".phone-content").evaluate(el=>el.scrollTop)).toBe(background);
});

test("发布弹层收起草稿操作，缩短视口后仍可输入和发布",async({page})=>{
  await page.getByRole("button",{name:"发布想法"}).click();
  const editor=page.getByRole("dialog",{name:"发布想法"});
  await expect(editor).toBeVisible({timeout:2000});
  await expect(editor.getByText("保存草稿")).toBeHidden();
  await editor.getByRole("textbox").fill("今天的风很轻");
  await page.evaluate(() => {
    Object.defineProperties(window.visualViewport!, {height:{value:330}, offsetTop:{value:45}});
    window.visualViewport!.dispatchEvent(new Event("resize"));
  });
  await expect.poll(async () => {
    const box = (await editor.boundingBox())!;
    return box.y >= 45 && box.y + box.height <= 375;
  }).toBe(true);
  await expect(editor.getByRole("button",{name:"更多"})).toBeInViewport();
  await editor.getByRole("button",{name:"发布",exact:true}).click();
  await expect(editor).toHaveCount(0);
  await expect(page.locator(".record-card").filter({hasText:"今天的风很轻"})).toBeVisible();
});
