import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
const exe = process.env.BLENDER_BIN || 'blender'
const source = 'artwork/Sporefall.blend'
const edit = process.argv.includes('--edited')
if (edit && !existsSync(source))
  throw new Error('Generate the Blender scene with npm run sculpt first.')
const args = ['-b', '-t', '2', '--factory-startup', '--python-exit-code', '1']
if (edit)
  args.push(
    source,
    '--python-expr',
    `import bpy; bpy.ops.export_scene.gltf(filepath=bpy.path.abspath('//../public/art/lantern.glb'),export_format='GLB',export_materials='NONE',export_texcoords=True,export_yup=True,export_normals=True,export_animations=False)`,
  )
else args.push('--python', 'scripts/mushroom.py')
const result = spawnSync(exe, args, { stdio: 'inherit' })
if (result.error) throw result.error
process.exitCode = result.status ?? 1
