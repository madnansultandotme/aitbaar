package digital.zeppelinlabs.aitbaar.domain

data class CsvParticipantRow(
    val rowNumber: Int,
    val name: String,
    val email: String,
    val organization: String?,
    val phone: String?,
    val registrationId: String?,
    val error: String? = null
)

data class CsvPreviewResult(
    val validRows: List<CsvParticipantRow>,
    val errorRows: List<CsvParticipantRow>,
    val headerError: String? = null
)

object CsvUtil {
    const val SAMPLE_CSV = """name,email,organization,phone
Amina Tariq,amina.tariq@example.com,Civic Tech Labs,+92 300 1234567
Bilal Hassan,bilal.hassan@example.com,Karachi Dev Guild,+92 321 9876543
Zainab Malik,zainab.malik@example.com,Open Source PK,
bad-row-no-email,not-an-email,Test Org,
Amina Tariq,amina.tariq@example.com,Duplicate Row,"""

    fun parseAndValidate(rawCsv: String, existingEmails: Set<String> = emptySet()): CsvPreviewResult {
        val lines = rawCsv.lines().map { it.trim() }.filter { it.isNotEmpty() }
        if (lines.isEmpty()) return CsvPreviewResult(emptyList(), emptyList(), "CSV is empty.")
        val header = splitCsvLine(lines.first()).map { it.trim().lowercase() }
        val nameIdx = header.indexOfFirst { it == "name" || it == "full name" || it == "fullname" }
        val emailIdx = header.indexOfFirst { it == "email" || it == "email address" }
        if (nameIdx == -1 || emailIdx == -1) {
            return CsvPreviewResult(
                emptyList(), emptyList(),
                "Missing required columns. Include at least 'name' and 'email' headers."
            )
        }
        val orgIdx = header.indexOfFirst { it == "organization" || it == "org" || it == "company" }
        val phoneIdx = header.indexOfFirst { it == "phone" || it == "mobile" }
        val regIdx = header.indexOfFirst { it == "registrationid" || it == "registration_id" || it == "id" }

        val valid = mutableListOf<CsvParticipantRow>()
        val errors = mutableListOf<CsvParticipantRow>()
        val seenInFile = mutableSetOf<String>()

        lines.drop(1).forEachIndexed { idx, line ->
            val cols = splitCsvLine(line)
            val name = cols.getOrNull(nameIdx)?.trim().orEmpty()
            val email = cols.getOrNull(emailIdx)?.trim()?.lowercase().orEmpty()
            val org = if (orgIdx >= 0) cols.getOrNull(orgIdx)?.trim()?.takeIf { it.isNotEmpty() } else null
            val phone = if (phoneIdx >= 0) cols.getOrNull(phoneIdx)?.trim()?.takeIf { it.isNotEmpty() } else null
            val regId = if (regIdx >= 0) cols.getOrNull(regIdx)?.trim()?.takeIf { it.isNotEmpty() } else null

            val err = when {
                name.length < 2 -> "Name is missing or too short"
                !DateUtil.isValidEmail(email) -> "Invalid email address"
                email in seenInFile -> "Duplicate email in file"
                email in existingEmails -> "Already registered for this event"
                else -> null
            }
            val row = CsvParticipantRow(idx + 2, name, email, org, phone, regId, err)
            if (err == null) {
                seenInFile.add(email)
                valid.add(row)
            } else {
                errors.add(row)
            }
        }
        return CsvPreviewResult(valid, errors, null)
    }

    private fun splitCsvLine(line: String): List<String> {
        val result = mutableListOf<String>()
        val sb = StringBuilder()
        var inQuotes = false
        for (c in line) {
            when {
                c == '"' -> inQuotes = !inQuotes
                c == ',' && !inQuotes -> {
                    result.add(sb.toString())
                    sb.clear()
                }
                else -> sb.append(c)
            }
        }
        result.add(sb.toString())
        return result
    }

    fun escape(value: String?): String {
        val v = value.orEmpty()
        return if (v.contains(',') || v.contains('"') || v.contains('\n')) {
            "\"${v.replace("\"", "\"\"")}\""
        } else v
    }
}
