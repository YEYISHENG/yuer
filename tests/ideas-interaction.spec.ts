import { test, expect } from "@playwright/test";

test.beforeEach(async ({page})=>{
  await page.setViewportSize({width:390,height:670});
  await page.addInitScript(()=>{
    if (localStorage.getItem("shared-memory-space:v1")) return;
    const createdAt = new Date().toISOString();
    localStorage.setItem("shared-memory-space:v1", JSON.stringify({
      records:Array.from({length:18},(_,i)=>({id:String(i),author:"me",content:"傍晚沿着河边散步 "+i,memoryCardIds:[],mediaAssetIds:[],createdAt})),
      proposals:Array.from({length:5},(_,i)=>({id:String(i),title:"散步 "+i,note:"",kind:"side",status:"active",createdAt}))
    }));
  });
  await page.goto("/");
  await page.getByRole("button",{name:"想法",exact:true}).click();
});

test("上滑仅双图标触顶停留，收起面板后回到页首复位", async ({page})=>{
  const rail=page.locator(".rail-tools");
  await expect(rail).toBeVisible();
  await page.waitForTimeout(550);
  const start=(await rail.boundingBox())!;
  const scroll=page.locator(".phone-content");
  const top=(await scroll.boundingBox())!.y;
  await scroll.evaluate(el=>el.scrollTop=36);
  expect((await rail.boundingBox())!.y).toBeCloseTo(start.y-36,0);
  await page.locator(".phone-content").evaluate(el=>el.scrollTop=el.scrollHeight);
  await expect.poll(()=>page.locator(".phone-content").evaluate(el=>el.scrollTop)).toBeGreaterThan(400);
  expect(Math.abs((await rail.boundingBox())!.y-top)).toBeLessThan(3);
  await expect(page.locator(".diary-heading")).not.toBeInViewport();
  await expect(page.locator(".diary-day time").first()).not.toBeInViewport();
  const position=await scroll.evaluate(el=>el.scrollTop);
  await page.touchscreen.tap(start.x+22,top+24);
  await expect(page.locator(".rail-sheet")).toBeInViewport({ratio:.99});
  await page.touchscreen.tap(start.x+22,top+24);
  await expect(page.locator(".rail-sheet")).toHaveCount(0);
  expect(await scroll.evaluate(el=>el.scrollTop)).toBe(position);
  await scroll.evaluate(el=>el.scrollTop=0);
  expect((await rail.boundingBox())!.y).toBeCloseTo(start.y,0);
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

test("图表点入当天直接展示年月日滚轮并可滚回全月和所有",async({page})=>{
  await page.getByRole("button",{name:"记录",exact:true}).click();
  const day=page.locator(".time-bars button").first();
  await expect(day).toBeVisible({timeout:1500});
  await day.click();
  await expect(page.locator(".record-card").first()).toBeVisible();
  await expect(page.getByRole("button",{name:/清除日期/})).toHaveCount(0);
  const year=page.getByRole("spinbutton",{name:"年份"});
  const month=page.getByRole("spinbutton",{name:"月份"});
  const date=page.getByRole("spinbutton",{name:"日期"});
  await expect(year).toBeVisible();
  await expect(month).toBeVisible();
  await expect(date).toBeVisible();
  await expect(date).toHaveAttribute("aria-valuetext",/\d{2}日/);
  await date.press("Home");
  await expect(date).toHaveAttribute("aria-valuetext","全月");
  await year.press("Home");
  await expect(year).toHaveAttribute("aria-valuetext","所有");
  await expect(page.getByRole("searchbox")).toBeVisible();
});

test("图表横向探读不跳转，空记忆不堆叠分类空提示",async({page})=>{
  await page.getByRole("button",{name:"记录",exact:true}).click();
  const chart=page.locator(".record-week-chart ol");
  await page.waitForTimeout(500);
  const box=(await chart.boundingBox())!;
  await page.mouse.move(box.x+10,box.y+20);
  await page.mouse.down();
  await page.mouse.move(box.x+box.width*.5,box.y+20,{steps:6});
  await expect(page.locator(".chart-scrub output")).toBeVisible();
  await page.mouse.up();
  await expect(page.locator(".record-week-chart")).toBeVisible();
  await page.getByRole("button",{name:"记忆",exact:true}).click();
  await expect(page.getByRole("heading",{name:"记忆",exact:true})).toBeVisible();
  await expect(page.locator(".sheet-filter-empty,.empty-sheet,.memory-group-empty")).toHaveCount(0);
});

test("归档常驻年月滚轮联动跨年、触感和搜索，回到所有月份",async({page})=>{
  await page.evaluate(()=>{
    const key="shared-memory-space:v1";
    const data=JSON.parse(localStorage.getItem(key)!);
    data.records=["2026-12","2026-04","2024-03"].map((month,i)=>({...data.records[i],createdAt:month+"-15T12:00:00Z"}));
    localStorage.setItem(key,JSON.stringify(data));
  });
  await page.reload();
  await page.getByRole("button",{name:"记录",exact:true}).click();
  await page.getByRole("button",{name:/全部记录/}).click();
  const year=page.getByRole("spinbutton",{name:"年份"});
  const month=page.getByRole("spinbutton",{name:"月份"});
  await expect(year).toBeVisible({timeout:2000});
  await expect(month).toBeVisible();
  await page.evaluate(()=>Object.defineProperty(navigator,"vibrate",{value:(p:number)=>{document.body.dataset.tick=String(p);return true}}));
  await month.hover();
  await page.mouse.wheel(0,80);
  await expect(page.locator("body")).toHaveAttribute("data-tick","13");
  const cards=page.locator(".record-card");
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText("散步 0");
  const bounds=(await month.boundingBox())!;
  const client=await page.context().newCDPSession(page);
  const point={x:bounds.x+bounds.width/2,y:bounds.y+bounds.height/2};
  await client.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[point]});
  await client.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{...point,y:point.y-24}]});
  await page.waitForTimeout(270);
  await expect(cards).toContainText("散步 0",{timeout:100});
  await client.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  await expect(cards).toContainText("散步 1");
  await year.press("ArrowDown");
  await expect(cards).toContainText("散步 2");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("searchbox").fill("散步 0");
  await expect(cards).toHaveCount(0);
  await year.press("Home");
  await expect(cards).toContainText("散步 0");
  await page.getByRole("searchbox").clear();
  await expect(cards).toHaveCount(3);
});
