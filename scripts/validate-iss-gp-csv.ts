import { readFileSync, statSync } from 'node:fs'
import { ISS_GP_CSV_MAX_BYTES, validateIssGpCsvForCommit } from '../src/services/issGpCsvGuard.ts'

const csvPath = process.argv[2]
if (!csvPath) {
  console.error('Usage: node --experimental-strip-types scripts/validate-iss-gp-csv.ts <csv-path>')
  process.exit(1)
}

const bytes = statSync(csvPath).size
if (bytes >= ISS_GP_CSV_MAX_BYTES) {
  console.error(`ISS GP CSV exceeds ${ISS_GP_CSV_MAX_BYTES} byte cap (${bytes} bytes)`)
  process.exit(1)
}

try {
  validateIssGpCsvForCommit(readFileSync(csvPath, 'utf8'))
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
}
