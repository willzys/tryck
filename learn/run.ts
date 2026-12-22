// Checks the exercises in order and stops at the first one left to solve.
// With --verify, checks instead that every solution passes and that every
// exercise still needs solving.

import { readdir } from 'node:fs/promises'
import path from 'node:path'

const root = path.resolve(import.meta.dir, '..')
const verify = process.argv.includes('--verify')

type Folder = 'exercises' | 'solutions'

const run = async (command: string[], folder: Folder) => {
  const child = Bun.spawn(command, {
    cwd: root,
    env: { ...process.env, LEARN_FOLDER: folder },
    stderr: 'pipe',
    stdout: 'pipe'
  })

  const [output, errors, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited
  ])

  return { output: `${output}${errors}`.trim(), passed: code === 0 }
}

const typecheck = async (lesson: string, folder: Folder) => {
  const config = path.join(root, `learn/.${folder}-${lesson}.json`)

  await Bun.write(
    config,
    JSON.stringify({
      extends: './tsconfig.json',
      include: [`${folder}/${lesson}.ts`]
    })
  )

  try {
    return await run(['bunx', 'tsc', '--noEmit', '-p', config], folder)
  } finally {
    await Bun.file(config).delete()
  }
}

const check = async (lesson: string, folder: Folder) => {
  const types = await typecheck(lesson, folder)

  if (!types.passed) return types

  return run(['bun', 'test', `./learn/checks/${lesson}.test.ts`], folder)
}

const files = await readdir(path.join(root, 'learn/exercises'))
const lessons = files.map(file => path.basename(file, '.ts')).toSorted()

const verifyLesson = async (lesson: string) => {
  const [solution, exercise] = await Promise.all([
    check(lesson, 'solutions'),
    check(lesson, 'exercises')
  ])

  if (!solution.passed) {
    throw new Error(`tryck: solution ${lesson} fails\n${solution.output}`)
  }

  if (exercise.passed) {
    throw new Error(`tryck: exercise ${lesson} passes before it is solved`)
  }
}

const learn = async () => {
  for (const lesson of lessons) {
    // oxlint-disable-next-line no-await-in-loop -- one lesson at a time
    const { output, passed } = await check(lesson, 'exercises')

    if (!passed) {
      console.log(`${output}\n\nNext: learn/exercises/${lesson}.ts`)
      console.log(`Stuck? Compare with learn/solutions/${lesson}.ts`)

      return
    }

    console.log(`✓ ${lesson}`)
  }

  console.log(
    '\nAll done. Next: https://github.com/willzys/tryck/tree/main/examples'
  )
}

await (verify ? Promise.all(lessons.map(verifyLesson)) : learn())
