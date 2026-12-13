import assert from "node:assert/strict";
import { CLOUD_PAGE_SIZE, fetchAllForUser } from "./cloud";

function mockSupabase(pages: Record<string, unknown>[][]) {
  let calls = 0;
  return {
    calls: () => calls,
    from() {
      return this;
    },
    select() {
      return this;
    },
    eq() {
      return this;
    },
    order() {
      return this;
    },
    async range(from: number, to: number) {
      calls += 1;
      const pageIndex = from / CLOUD_PAGE_SIZE;
      assert.equal(to, from + CLOUD_PAGE_SIZE - 1);
      return { data: pages[pageIndex] ?? [], error: null };
    },
  };
}

async function run() {
  {
    const page1 = Array.from({ length: CLOUD_PAGE_SIZE }, (_, i) => ({ id: i }));
    const page2 = [{ id: CLOUD_PAGE_SIZE }];
    const supabase = mockSupabase([page1, page2]);
    const { data, error } = await fetchAllForUser(
      supabase as never,
      "account_balances",
      "user-1",
    );
    assert.equal(error, null);
    assert.equal(data.length, CLOUD_PAGE_SIZE + 1);
    assert.equal(supabase.calls(), 2);
  }

  {
    const supabase = mockSupabase([[{ id: "a" }, { id: "b" }]]);
    const { data, error } = await fetchAllForUser(
      supabase as never,
      "accounts",
      "user-1",
    );
    assert.equal(error, null);
    assert.equal(data.length, 2);
    assert.equal(supabase.calls(), 1);
  }

  console.log("cloud.test.ts passed");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
