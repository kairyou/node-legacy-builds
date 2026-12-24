// 用编好的 node 自己跑: 覆盖补丁改过的地方 (时钟, 主机名, 定时器) 和常用能力, 目标机器上也可以单独跑
// 用法: node.exe scripts/smoke.mjs
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import crypto from "node:crypto"
import http from "node:http"
import os from "node:os"
import { setTimeout as sleep } from "node:timers/promises"
import { Worker } from "node:worker_threads"
import zlib from "node:zlib"

const cases = {
  时钟: () => {
    const before = Date.now()
    assert.ok(before > Date.UTC(2026, 0, 1), `系统时间不对: ${before}`)
    assert.ok(process.hrtime.bigint() > 0n)
  },
  定时器: async () => {
    const start = performance.now()
    await sleep(50)
    const used = performance.now() - start
    assert.ok(used >= 45 && used < 1000, `等 50 毫秒实际用了 ${used}`)
  },
  主机名: () => assert.equal(os.hostname().toLowerCase(), execFileSync("hostname", { encoding: "utf8" }).trim().toLowerCase()),
  进程标题: () => assert.equal(typeof process.title, "string"),
  子进程: () => assert.equal(execFileSync(process.execPath, ["-p", "1+1"], { encoding: "utf8" }).trim(), "2"),
  加密和压缩: () => {
    const data = crypto.randomBytes(1000)
    assert.deepEqual(zlib.gunzipSync(zlib.gzipSync(data)), data)
    crypto.generateKeyPairSync("ec", { namedCurve: "P-256" })
  },
  网络: async () => {
    const server = http.createServer((_, response) => response.end("ok"))
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
    assert.equal(await (await fetch(`http://127.0.0.1:${server.address().port}`)).text(), "ok")
    server.closeAllConnections()
    server.close()
  },
  线程: async () => {
    const worker = new Worker("require('worker_threads').parentPort.postMessage(42)", { eval: true })
    assert.equal(await new Promise((resolve, reject) => worker.once("message", resolve).once("error", reject)), 42)
  },
  国际化: () => assert.equal(new Intl.DateTimeFormat("zh-CN", { month: "long", timeZone: "UTC" }).format(0), "一月"),
}

console.log(`Node ${process.version}, Windows ${os.release()}`)
for (const [name, run] of Object.entries(cases)) {
  await run()
  console.log(`- ${name}: 正常`)
}
