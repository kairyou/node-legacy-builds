// 检查 exe 的导入表里有没有 Windows 7 缺的函数或 DLL; 只覆盖下面列出的, 通过不等于一定能在 Win7 上运行
// 用法: node scripts/check-imports.mjs <exe>
import fs from "node:fs"

const FUNCTIONS = new Set(
  `EventSetInformation GetSystemTimePreciseAsFileTime GetHostNameW GetAddrInfoExCancel
  WaitOnAddress WakeByAddressAll WakeByAddressSingle ProcessPrng GetOverlappedResultEx
  SetThreadDescription GetThreadDescription GetThreadInformation SetThreadInformation
  GetProcessInformation SetProcessInformation GetProcessMitigationPolicy SetProcessMitigationPolicy
  GetSystemCpuSetInformation SetProcessDefaultCpuSets SetThreadSelectedCpuSets GetCurrentThreadStackLimits
  CreateFile2 CopyFile2 CreateFileMapping2 MapViewOfFile3 MapViewOfFileFromApp UnmapViewOfFile2
  VirtualAlloc2 VirtualAllocFromApp VirtualProtectFromApp PrefetchVirtualMemory DiscardVirtualMemory
  OfferVirtualMemory ReclaimVirtualMemory GetTempPath2A GetTempPath2W GetFileInformationByName
  CreatePseudoConsole ResizePseudoConsole ClosePseudoConsole IsWow64Process2 GetMachineTypeAttributes
  GetPackageFamilyName GetCurrentPackageFullName GetCurrentPackageFamilyName
  RtlAddGrowableFunctionTable RtlGrowFunctionTable RtlDeleteGrowableFunctionTable
  QueryInterruptTime QueryInterruptTimePrecise QueryUnbiasedInterruptTimePrecise GetSystemTimeAdjustmentPrecise
  AddDllDirectory RemoveDllDirectory SetDefaultDllDirectories GetDpiForWindow GetDpiForSystem`.split(/\s+/),
)
const DLLS = /^(api-ms-win-|ext-ms-|bcryptprimitives\.dll|shcore\.dll|combase\.dll|ucrtbase\.dll)/i

const image = fs.readFileSync(process.argv[2])
const pe = image.readUInt32LE(0x3c)
if (image.toString("latin1", pe, pe + 4) !== "PE\0\0" || image.readUInt16LE(pe + 4) !== 0x8664) throw new Error("不是 64 位 exe")
const optional = pe + 24
const firstSection = optional + image.readUInt16LE(pe + 20)
const sections = Array.from({ length: image.readUInt16LE(pe + 6) }, (_, i) => {
  const at = firstSection + i * 40
  const size = Math.max(image.readUInt32LE(at + 8), image.readUInt32LE(at + 16))
  return { start: image.readUInt32LE(at + 12), size, file: image.readUInt32LE(at + 20) }
})
const offset = (rva) => {
  const section = sections.find((s) => rva >= s.start && rva < s.start + s.size)
  if (!section) throw new Error(`地址 0x${rva.toString(16)} 不在任何段里`)
  return rva - section.start + section.file
}
const text = (rva) => image.toString("latin1", offset(rva), image.indexOf(0, offset(rva)))

function* names(table) {
  for (let at = offset(table); ; at += 8) {
    const value = image.readBigUInt64LE(at)
    if (!value) return
    if (!(value >> 63n)) yield text(Number(value) + 2)
  }
}

const imports = []
const importTable = image.readUInt32LE(optional + 112 + 8)
for (let at = offset(importTable); image.readUInt32LE(at + 12); at += 20) {
  const table = image.readUInt32LE(at) || image.readUInt32LE(at + 16)
  imports.push([text(image.readUInt32LE(at + 12)), [...names(table)]])
}
const delayTable = image.readUInt32LE(optional + 112 + 13 * 8)
for (let at = delayTable && offset(delayTable); at && image.readUInt32LE(at + 4); at += 32)
  imports.push([text(image.readUInt32LE(at + 4)), [...names(image.readUInt32LE(at + 16))]])

const problems = imports.flatMap(([dll, functions]) =>
  DLLS.test(dll) ? [dll] : functions.filter((name) => FUNCTIONS.has(name)).map((name) => `${dll} ${name}`),
)
const subsystem = image.readUInt16LE(optional + 48) * 100 + image.readUInt16LE(optional + 50)
if (subsystem > 601) problems.push(`最低系统版本写的是 ${subsystem / 100}, Win7 是 6.1`)
if (problems.length) {
  console.error(`Win7 上起不来:\n${problems.map((line) => `- ${line}`).join("\n")}`)
  process.exit(1)
}
console.log(`导入检查通过: ${imports.length} 个 DLL, ${imports.reduce((n, [, f]) => n + f.length, 0)} 个函数`)
