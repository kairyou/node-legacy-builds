// 加载编好的原生模块并实跑; 头文件用错时加载不报错, 一调用才崩溃, 所以各类接口都要走一遍
// 用法: <node | electron> test.cjs <模块目录>...
const assert = require("node:assert")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")

const tests = {
  "better-sqlite3"(Database) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sqlite-"))
    const db = new Database(path.join(dir, "test.db"))
    db.pragma("journal_mode = WAL")
    db.exec("create table t(id integer primary key, name text, data blob)")
    const insert = db.prepare("insert into t(name, data) values(?, ?)")
    const data = Buffer.from([0, 1, 254, 255])
    db.transaction(() => {
      for (let i = 0; i < 1000; i++) insert.run(`名称${i}`, data)
    })()
    assert.throws(() =>
      db.transaction(() => {
        insert.run("回滚", null)
        throw new Error("rollback")
      })(),
    )
    assert.strictEqual(db.prepare("select count(*) n from t").get().n, 1000)
    const row = db.prepare("select * from t where id = 1").get()
    assert.strictEqual(row.name, "名称0")
    assert.ok(row.data.equals(data))
    let count = 0
    for (const _ of db.prepare("select id from t").iterate()) count++
    assert.strictEqual(count, 1000)
    db.function("twice", (n) => n * 2)
    assert.strictEqual(db.prepare("select twice(21) v").get().v, 42)
    assert.strictEqual(db.prepare("select pow(2, 3) v").get().v, 8)
    db.close()
  },
  async "node-pty-prebuilt-multiarch"(pty) {
    const term = pty.spawn("sh", ["-c", "read line; echo got-$line; exit 3"], { cols: 80, rows: 24 })
    let output = ""
    term.onData((text) => (output += text))
    term.resize(100, 30)
    term.write("hello\r")
    const { exitCode } = await new Promise((resolve) => term.onExit(resolve))
    assert.match(output, /got-hello/)
    assert.strictEqual(exitCode, 3)
  },
}

async function main() {
  const { modules, electron, node } = process.versions
  for (const dir of process.argv.slice(2)) {
    const name = path.basename(dir).replace(/^(node|electron)-/, "")
    const [dependency] = Object.keys(JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")).dependencies)
    await tests[name](require(path.join(dir, "node_modules", dependency)))
    console.log(`${name}: 正常 (${electron ? `Electron ${electron}` : `Node ${node}`}, ABI ${modules})`)
  }
}

const timer = setTimeout(() => {
  console.error("超时")
  process.exit(1)
}, 60_000)
main().then(
  () => clearTimeout(timer),
  (error) => {
    console.error(error)
    process.exit(1)
  },
)
