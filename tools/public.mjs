#!/usr/bin/env node
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { publicVoyage, repoName } from '../sources/github.ts'
import { MAX_INPUT } from '../atlas/voyage.ts'

// One-shot local bridge. No listener, browser credentials or configurable destination.
export async function viaCLI(input, history, read = api) {
  const name = repoName(input)
  const repo = await read('repos/'+name)
  if (repo.private !== false || repo.visibility !== 'public' ||
      repo.full_name?.toLowerCase() !== name.toLowerCase()) throw new Error('Expected a public GitHub repository')
  return publicVoyage(name,history,read)
}

function api(endpoint) {
  try {
    return JSON.parse(execFileSync('gh',['api','--hostname','github.com',endpoint],{
      encoding:'utf8',windowsHide:true,maxBuffer:MAX_INPUT,timeout:45_000,stdio:['ignore','pipe','pipe'],
    }))
  } catch {
    throw new Error('GitHub CLI request failed. Check the public repository name and gh auth status.')
  }
}

if (import.meta.main) {
  const [input,output,flag] = process.argv.slice(2)
  try {
    if (!input || !output || flag && flag !== '--recent')
      throw new Error('Usage: node tools/public.mjs owner/repo out.isles.json [--recent]')
    const data = await viaCLI(input,flag === '--recent')
    const json = JSON.stringify(data)
    if (Buffer.byteLength(json)>MAX_INPUT) throw new Error('Snapshot too large. Omit --recent.')
    writeFileSync(output,json,{flag:'wx'})
    console.log('Saved',data.frames.length,'snapshots with',data.frames.at(-1).files.length,'files at HEAD.')
  } catch (error) {
    console.error(error.code === 'EEXIST' ? 'Choose a new output file.' : error.message)
    process.exitCode = 1
  }
}
