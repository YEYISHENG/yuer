import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

test("私有变更提示仅本人可订阅，私密内容不触发提示", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role authenticated; create role anon; create role service_role;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql as $$select '11111111-1111-4111-8111-111111111111'::uuid$$;
      create schema realtime;
      create table realtime.messages(extension text);
      alter table realtime.messages enable row level security;
      grant usage on schema auth,realtime to authenticated;
      grant select on realtime.messages to authenticated;
      insert into realtime.messages values ('broadcast'),('presence');
      create function realtime.topic() returns text language sql as $$select current_setting('test.topic')$$;
    `);
    for (const name of ["20261214000100_spaces", "20261230000100_space_signals"]) {
      await db.exec(readFileSync(`supabase/migrations/${name}.sql`, "utf8"));
    }
    await db.exec(readFileSync("server/test-fixtures/space_signals.sql", "utf8"));
    await db.exec("set role authenticated; set test.topic='yuer:11111111-1111-4111-8111-111111111111';");
    assert.deepEqual((await db.query("select * from realtime.messages")).rows, [{ extension: "broadcast" }]);
    await db.exec("set test.topic='yuer:22222222-2222-4222-8222-222222222222';");
    assert.deepEqual((await db.query("select * from realtime.messages")).rows, []);
  } finally {
    await db.close();
  }
});
